import { modules, parts } from './parts.js';
import { replacements } from './upgrade-geometry.js';
import { createViewer } from './viewer3d.js';
import { createPartPreview, createConcept } from './studies3d.js';
import '../image-viewer.js';

const $ = id => document.getElementById(id);
const partById = new Map(parts.map(part => [part.id,part]));
const moduleById = new Map(modules.map(item => [item.id,item]));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const labels = {exploded:'三维爆炸视图',flat:'三维分类平铺',assembled:'原机装配视图'};
const controls = ['mode-exploded','mode-flat','mode-assembled','labels-toggle','reset','zoom-in','zoom-out'];
let viewer, preview, concept;
let selected = 'dust-cup';
let mode = 'assembled';
let upgraded = false;
let busy = false;
let showLabels = true;

function node(tag,text,style='') {
  const out = document.createElement(tag);
  out.textContent = text;
  out.className = style;
  return out;
}

function partInfo(id) {
  const original = partById.get(id);
  return upgraded && replacements[id] ? {...original,...replacements[id]} : original;
}

function choose(id,reveal=false,refresh=false) {
  const part = partInfo(id);
  if (refresh || id !== selected || !$('inspector-content').firstChild) {
    selected = id;
    $('scene-host').dataset.selected = id;
    const detail = node('dl','','part-detail');
    detail.append(node('dt','用途'),node('dd',part.purpose),
      node('dt','装配位置'),node('dd',part.location));
    const list = node('div','','related-list');
    for (const neighbor of part.related) {
      const button = node('button',partInfo(neighbor).title);
      button.type = 'button';
      button.dataset.related = neighbor;
      list.append(button);
    }
    const related = node('div','','related');
    related.append(node('p','相邻零件','related-title'),list);
    $('inspector-content').replaceChildren(node('p',moduleById.get(part.module).title,'part-module'),
      node('h3',part.title),detail,related);
    const index = parts.indexOf(partById.get(id));
    $('inspector-count').textContent = String(index+1).padStart(2,'0')+' / '+parts.length;
    $('previous-part').disabled = index === 0;
    $('next-part').disabled = index === parts.length-1;
    preview?.show(id,part.title,upgraded);
  }
  viewer?.select(id,reveal);
}

function switchMode(next) {
  if (!viewer || mode === next) return;
  mode = next;
  for (const key of Object.keys(labels)) $('mode-'+key).setAttribute('aria-pressed',String(mode===key));
  $('drawing-caption').textContent=upgraded ? (mode==='assembled' ? '改装整机' : '改装件 · '+labels[mode]) : labels[mode];
  $('paper-key').hidden=mode!=='exploded'||!showLabels;
  $('board-tip').textContent = mode==='assembled' ? '拖动旋转，点选外露零件' : '拖动零件，点选查看';
  $('labels-toggle').disabled = busy || mode==='assembled';
  return viewer.changeMode(mode);
}

const sequence = [...document.querySelectorAll('[data-upgrade-step]')];
const actions = [$('upgrade-run'),$('upgrade-original'),...sequence];
const activeStep = (step,text) => {
  for (const button of sequence) {
    if (button.dataset.upgradeStep === step) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  }
  $('upgrade-state').textContent = text;
};

function upgradeVisibility(next, animate = true) {
  upgraded = next;
  $('upgrade-parts').hidden = !next;
  $('drawing-caption').textContent = next ? (mode==='assembled' ? '改装整机' : '改装件 · '+labels[mode]) : labels[mode];
  choose(selected,false,true);
  return viewer.changeUpgrade(next,animate);
}

const pause = time => new Promise(resolve => setTimeout(resolve,reducedMotion.matches ? 0 : time));

async function perform(request) {
  if (!viewer || busy) return;
  busy = true;
  for (const item of [...actions,...controls.map($)]) item.disabled = true;
  try {
    if (request==='original') {
      await upgradeVisibility(false,false);
      await switchMode('assembled');
      activeStep('', '已切回原机。点「解体」查看内部。');
      return;
    }
    if (request==='auto') {
      await upgradeVisibility(false,false);
      viewer.reset();
    }
    if (!upgraded || request==='explode') {
      activeStep('explode', '解体 · 选择零件，在右侧查看名称、位置和用途。');
      await switchMode('exploded');
    }
    if (request==='explode') return;
    if (request==='auto') await pause(420);
    if (request==='replace' || !upgraded) {
      await switchMode('exploded');
      activeStep('replace','升级 · 橙色标出新管件、扳机与独立电源开关。');
      await upgradeVisibility(true);
      choose('wand-upper');
    }
    if (request==='replace') return;
    if (request==='auto') await pause(560);
    activeStep('merge','合并 · 改装件装入原机，形成升级后的整机。');
    await switchMode('assembled');
  } finally {
    busy = false;
    for (const item of [...actions,...controls.map($)]) item.disabled = false;
    $('labels-toggle').disabled = mode==='assembled';
  }
}

for (const key of Object.keys(labels)) $('mode-'+key).addEventListener('click',()=>{
  if (busy) return;
  switchMode(key);
  if (key==='assembled') activeStep(upgraded?'merge':'',upgraded?'已装回改装整机。':'已装回原机。');
  if (key==='exploded') activeStep(upgraded?'replace':'explode',upgraded?'橙色为改装件。':'解体 · 选择零件，在右侧查看说明。');
  if (key==='flat') activeStep('','平铺 · 按装配模块查看零件。');
});
for (const button of sequence) button.addEventListener('click',()=>perform(button.dataset.upgradeStep));
$('upgrade-run').addEventListener('click',()=>perform('auto'));
$('upgrade-original').addEventListener('click',()=>perform('original'));
$('upgrade-parts').addEventListener('click',event=>{
  const button = event.target.closest('[data-upgrade-part]');
  if (button && !busy) choose(button.dataset.upgradePart,true);
});
$('labels-toggle').addEventListener('click',()=>{
  showLabels = !showLabels;
  $('labels-toggle').setAttribute('aria-pressed',String(showLabels));
  $('paper-key').hidden=mode!=='exploded'||!showLabels;
  viewer.showLabels(showLabels);
});
$('reset').addEventListener('click',()=>viewer.reset());
$('reset-part').addEventListener('click',()=>preview.reset());
$('zoom-in').addEventListener('click',()=>viewer.zoom(1.22));
$('zoom-out').addEventListener('click',()=>viewer.zoom(1/1.22));

function navigate(delta) {
  const index = parts.indexOf(partById.get(selected));
  if (parts[index+delta]) choose(parts[index+delta].id,true);
}
$('previous-part').addEventListener('click',()=>navigate(-1));
$('next-part').addEventListener('click',()=>navigate(1));
$('inspector-content').addEventListener('click',event=>{
  const button = event.target.closest('[data-related]');
  if (button) choose(button.dataset.related,true);
});
for (const button of document.querySelectorAll('[data-locate]')) button.addEventListener('click',()=>{
  if (viewer && !busy) { upgradeVisibility(false,false); switchMode('exploded'); activeStep('explode','正在查看原机零件。'); }
  choose(button.dataset.locate,true);
  $('explore').scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth'});
  viewer?.focus();
});

const viewButtons = [...document.querySelectorAll('[data-concept-view]')];
const slider = $('tube-travel');
const power = $('power-switch');
const trigger = $('trigger-switch');
let on = false, held = false, armed = false;

function changeExtension() {
  $('tube-output').textContent = '+'+slider.value+' mm';
  concept.setExtension(slider.valueAsNumber);
}
slider.addEventListener('input',changeExtension);

function syncSwitches() {
  const running = on && armed && held;
  power.setAttribute('aria-checked',String(on));
  power.textContent = on ? '电源开' : '电源关';
  trigger.classList.toggle('held',held);
  const state = !on ? '电源关闭 · 扳机禁用'
    : !armed ? '先松开扳机再启动'
    : running ? '电机运行 · 吸尘中' : '电源开启 · 等待扳机';
  $('motor-status').textContent = state;
  concept.setPower(on,running,held);
}
power.addEventListener('click',()=>{
  on = !on;
  armed = on && !held;
  syncSwitches();
});

function setHeld(value) {
  if (held===value) return;
  held = value;
  if (!held && on) armed = true;
  syncSwitches();
}
trigger.addEventListener('pointerdown',event=>{
  if (event.button!==0) return;
  trigger.focus();
  trigger.setPointerCapture(event.pointerId);
  setHeld(true);
});
for (const event of ['pointerup','pointercancel','lostpointercapture','blur']) {
  trigger.addEventListener(event,()=>setHeld(false));
}
for (const event of ['keydown','keyup']) trigger.addEventListener(event,e=>{
  if (e.key!==' ' && e.key!=='Enter') return;
  e.preventDefault();
  setHeld(event==='keydown');
});
trigger.addEventListener('click',event=>{
  if (event.detail!==0 || on || held) return;
  $('motor-status').textContent = '电源关闭 · 请先打开电源';
});
window.addEventListener('blur',()=>setHeld(false));

for (const button of viewButtons) button.addEventListener('click',()=>{
  for (const item of viewButtons) item.setAttribute('aria-pressed',String(item===button));
  concept.show(button.dataset.conceptView);
});

function setupStudies(meshes,upgrade) {
  try {
    preview = createPartPreview($('part-host'),meshes,upgrade);
    preview.show(selected,partById.get(selected).title);
    $('part-message').hidden = true;
    $('reset-part').disabled = false;
  } catch {
    $('part-message').textContent = '独立零件模型无法载入';
  }
  const observer = new IntersectionObserver(entries=>{
    if (!entries.some(entry=>entry.isIntersecting)) return;
    observer.disconnect();
    try {
      concept = createConcept($('concept-host'),meshes);
      concept.show('full');
      changeExtension();
      syncSwitches();
      $('concept-message').hidden = true;
      for (const button of [...viewButtons,slider,power,trigger]) button.disabled = false;
    } catch (error) {
      $('concept-message').textContent = '重构三维模型无法载入';
      console.warn(error);
    }
  },{rootMargin:'280px'});
  observer.observe($('concept-host'));
}

function showSceneMessage(text,status) {
  const message = $('scene-message');
  message.textContent = text;
  message.hidden = false;
  $('paper').dataset.scene = status;
}
$('paper').addEventListener('modelcontextlost',()=>{
  showSceneMessage('三维画布暂时失去连接。刷新页面可重新加载。','unavailable');
});
$('part-count').textContent = parts.length;
choose(selected);
for (const id of controls) $(id).disabled = true;
try {
  viewer = await createViewer({paper:$('paper'),mount:$('scene-host'),onSelect:choose,onReady:setupStudies,initialMode:mode,
    onZoom(value) {
      $('zoom-value').textContent = Math.round(value*100)+'%';
      $('zoom-out').disabled = value<=.64;
      $('zoom-in').disabled = value>=3.1;
    },
  });
  $('scene-message').hidden = true;
  $('paper').dataset.scene = 'ready';
  for (const item of [...actions,...controls.map($)]) item.disabled = false;
  $('labels-toggle').disabled = true;
  viewer.select(selected);
} catch (error) {
  console.warn(error);
  showSceneMessage('三维画布无法载入。可继续查看下方的实拍与爆炸图。','unavailable');
  $('part-message').textContent = '独立零件模型无法载入';
  $('concept-message').textContent = '重构三维模型无法载入';
}
