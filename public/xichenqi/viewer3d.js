import * as T from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { loadGeometry } from './geometry.js';
import { modules, parts } from './parts.js';
import { replacements, upgradeMeshes, withoutOriginalMark } from './upgrade-geometry.js';
import { dimensions } from './assets/parts/dimensions.js';
import { assemblyAngle, assemblyPosition, detached } from './assembly-layout.js';

const W = 1160;
const H = 700;
const ns = 'http://www.w3.org/2000/svg';
const origin = new T.Vector3(0,0,0);
const partNames = {
  'cup-mount': '尘杯座', 'wand-upper': '双段延长管', 'head-base': '地刷底板',
  'main-screw-01': '主机螺钉 ×9', 'floor-screw-01': '地刷螺钉 ×6',
};
const atDepth = { housing: 34, air: -23, drive: 5, wand: -95, head: -78, brush: 75, hardware: 20 };
const partDepth = { 'shell-left': -65, 'shell-right': 116, 'head-cover': -115, 'head-base': 20, 'felt': 76, 'pivot': -151, 'button': 57, 'button-ring': 40, 'motor': -12, 'fan': -15 };
const diagramPoint = (x,y,z = 0) => new T.Vector3(x - W/2, H/2-y, z);
const svg = (name, attributes = {}) => {
  const node = document.createElementNS(ns,name);
  for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
  return node;
};

export function scheme() {
  const ramp = new T.DataTexture(new Uint8Array([108,153,194,225,255]),5,1,T.RedFormat);
  ramp.magFilter = T.NearestFilter;
  ramp.minFilter = T.NearestFilter;
  ramp.needsUpdate = true;
  const colors = [0xe0e9fd,0xc0d8fb,0x839ad9,0xacc3f1,0xe3eefc,0xc9ddf6,0xf49a51];
  const fill = colors.map((color,i) => new T.MeshToonMaterial({
    color, gradientMap: ramp, transparent: i === 1, opacity: i === 1 ? .74 : 1,
    depthWrite: true, side: T.FrontSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  }));
  const ink = new T.LineBasicMaterial({ color: 0x45649e, transparent: true, opacity: .66 });
  const hotInk = new T.LineBasicMaterial({ color: 0x254f9e, transparent: true, opacity: .86 });
  const outline = new T.ShaderMaterial({
    uniforms: { resolution: { value: new T.Vector2(1,1) }, thickness: { value: .93 }, ink: { value: new T.Color(0x2a478b) } },
    side: T.BackSide, depthWrite: false,
    vertexShader: 'uniform vec2 resolution; uniform float thickness; void main(){ vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.); vec2 n=(normalMatrix*normal).xy; float d=length(n); if(d>.001) clip.xy+=(n/d)*(2.*thickness/resolution)*clip.w; gl_Position=clip; }',
    fragmentShader: 'uniform vec3 ink; void main(){ gl_FragColor=vec4(ink,1.); #include <colorspace_fragment> }'.replace('#include','\n#include').replace('> }','>\n}'),
  });
  return { fill, ink, hotInk, outline };
}

function modelPiece(id, piece, style, pickMeshes) {
  const group = new T.Group();
  const lines = new T.LineSegments(piece.edges,style.ink);
  lines.renderOrder = 3;
  const positions = new T.Box3();
  for (const {palette,geometry} of piece.shapes) {
    const art = new T.Mesh(geometry,style.fill[palette]);
    art.userData.partId = id;
    art.renderOrder = 2;
    group.add(art);
    pickMeshes.push(art);
    if (palette !== 1) {
      const outline = new T.Mesh(geometry,style.outline);
      outline.renderOrder = 1;
      group.add(outline);
    }
    geometry.computeBoundingBox();
    positions.union(geometry.boundingBox);
  }
  group.add(lines);
  return {group,lines,size:positions.getSize(new T.Vector3())};
}

function sceneGeometry(meshes, scene, style) {
  const items = new Map();
  const pickMeshes = [];
  for (const part of parts) {
    const piece = meshes.get(part.id);
    if (!piece) throw new Error('Missing model: ' + part.id);
    const root = new T.Group();
    root.name = part.id;
    const original = modelPiece(part.id,piece,style,pickMeshes);
    root.add(original.group);
    scene.add(root);
    items.set(part.id,{...original,group:root,original});
  }
  return { items, pickMeshes };
}

function exposed(hit) {
  const node = hit.object.parent;
  return node.visible && node.parent.visible;
}

function assemblyGuides(scene) {
  const material = new T.LineDashedMaterial({color: 0x426db5, transparent: true, opacity: .45, dashSize: 6, gapSize: 8, depthWrite: false});
  const group = new T.Group();
  for (const [x,y,z,a,b,c] of [
    [315,449,-17,1093,109,-137],
    [171,326,-57,122,516,105],
    [290,340,-57,246,519,105],
    [975,268,-116,924,442,18],
    [1065,295,-116,1016,463,18],
    [995,460,7,990,538,64],
  ]) {
    const g = new T.BufferGeometry().setFromPoints([diagramPoint(x,y,z),diagramPoint(a,b,c)]);
    const line = new T.Line(g,material);
    line.computeLineDistances();
    group.add(line);
  }
  scene.add(group);
  return group;
}

function overlay(paper) {
  const stage = svg('svg',{ class:'scene-labels', 'aria-hidden':'true' });
  const persistent = svg('g');
  const selection = svg('g');
  stage.append(persistent,selection);
  paper.append(stage);
  const labelMap = new Map();
  for (const part of parts.filter(p => p.label)) {
    const path = svg('path',{class:'label-line'});
    const pin = svg('circle',{class:'label-dot',r:1.55});
    const text = svg('text',{class:'scene-label-text'});
    text.textContent = partNames[part.id] || part.title;
    const group = svg('g',{class:'label-group'});
    group.append(path,pin,text);
    persistent.append(group);
    labelMap.set(part.id,{group,path,pin,text});
  }
  const corner = svg('path',{class:'scene-selection-corners'});
  selection.append(corner);
  const trayMap = [];
  for (const mod of modules) {
    const border = svg('path',{class:'tray'});
    const title = svg('text',{class:'scene-label-text'});
    title.textContent = mod.title;
    stage.prepend(border);
    persistent.append(title);
    trayMap.push({mod,border,title});
  }
  return { stage, labelMap, corner, trayMap };
}

export async function createViewer({ paper, mount, onSelect, onZoom, onReady, initialMode = 'exploded' }) {
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label','可旋转的三维结构图。拖动空白处旋转视角，拖动零件移动。方向键可移动已选零件。');
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setClearColor(0xffffff,0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));

  let meshes;
  try {
    meshes = await loadGeometry();
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  const scene = new T.Scene();
  scene.add(new T.AmbientLight(0xffffff,1.72));
  const key = new T.DirectionalLight(0xffffff,1.7);
  key.position.set(-600,900,700);
  const fill = new T.DirectionalLight(0x96b2fd,.55);
  fill.position.set(300,-310,520);
  scene.add(key,fill);

  const camera = new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,.1,12000);
  const controls = new OrbitControls(camera,canvas);
  controls.enableDamping = true;
  controls.dampingFactor = .08;
  controls.rotateSpeed = .61;
  controls.zoomSpeed = .68;
  controls.panSpeed = .84;
  controls.minZoom = .64;
  controls.maxZoom = 3.1;
  controls.zoomToCursor = true;
  controls.touches.ONE = T.TOUCH.ROTATE;
  controls.touches.TWO = T.TOUCH.DOLLY_PAN;

  const style = scheme();
  const {items,pickMeshes} = sceneGeometry(meshes,scene,style);
  const upgrade = upgradeMeshes();
  const updatedShell = withoutOriginalMark(meshes.get('shell-right'));
  for (const [id,piece] of [...upgrade,['shell-right',updatedShell]]) {
    const entry = items.get(id);
    entry.next = modelPiece(id,piece,style,pickMeshes);
    entry.next.group.visible = false;
    entry.group.add(entry.next.group);
  }
  let upgraded = false;
  let replacing = null;
  const guides = assemblyGuides(scene);
  const markup = overlay(paper);
  const lattice = { exploded: new Map(), flat: new Map() };
  const assembled = new Map();
  const assemblyBounds = new T.Box3();
  const zAxis = new T.Vector3(0,0,1);
  const rotation = new T.Quaternion().setFromAxisAngle(zAxis,assemblyAngle);
  for (const [id, entry] of items) {
    const position = assemblyPosition(id);
    assembled.set(id,position);
    if (detached.has(id)) continue;
    const box = new T.Box3().setFromObject(entry.group);
    box.translate(position);
    box.applyMatrix4(new T.Matrix4().makeRotationZ(assemblyAngle));
    assemblyBounds.union(box);
  }
  const assemblyCenter = assemblyBounds.getCenter(new T.Vector3());
  const assemblySize = assemblyBounds.getSize(new T.Vector3());
  const assemblyScale = Math.min(W*.84/assemblySize.x,H*.73/assemblySize.y);
  for (const position of assembled.values()) position.applyQuaternion(rotation).sub(assemblyCenter).multiplyScalar(assemblyScale);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let assemblyTap = null;
  let animation = null;
  const ray = new T.Raycaster();
  const coords = new T.Vector2();
  const viewNormal = new T.Vector3();
  const axes = new T.Vector3();
  const corners = new T.Box3();
  let mode = initialMode;
  let labels = true;
  let selected = null;
  let drag = null;
  let scheduled = false;
  let renderedZoom = 0;
  let renderDirty = true;
  let width = 1;
  let height = 1;
  let viewportScaleX = 1;

  function pointProjection(point) {
    const transformed = point.clone().project(camera);
    return [(transformed.x+1)*width/2, (1-transformed.y)*height/2];
  }

  function toggle(node, visible) {
    node.style.display = visible ? '' : 'none';
  }

  function steps(n=1) {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(draw);
    }
    renderDirty ||= n > 0;
  }

  function draw(now) {
    scheduled = false;
    if (replacing) {
      const t = Math.min((now-replacing.start)/560,1);
      for (const [id] of upgrade) {
        const item = items.get(id);
        item.original.group.scale.setScalar(upgraded ? Math.max(.001,1-t*2) : Math.max(.001,t*2-1));
        item.next.group.scale.setScalar(upgraded ? Math.max(.001,t*2-1) : Math.max(.001,1-t*2));
        item.original.group.visible = upgraded ? t < .5 : t >= .5;
        item.next.group.visible = !item.original.group.visible;
      }
      if (t === 1) { replacing.resolve(); replacing = null; }
      else steps();
      renderDirty = true;
    }
    if (animation) {
      const t = Math.min((now-animation.start)/620,1);
      const ease = t*t*(3-2*t);
      for (const pose of animation.poses) {
        pose.model.position.lerpVectors(pose.position,pose.target,ease);
        pose.model.quaternion.slerpQuaternions(pose.rotation,pose.orientation,ease);
        pose.model.scale.setScalar(T.MathUtils.lerp(pose.scale,pose.targetScale,ease));
        if (t === 1) pose.model.visible = pose.visible;
      }
      if (t === 1) { animation.resolve(); animation = null; }
      steps(t < 1 ? 1 : 0);
      renderDirty = true;
    }
    const moved = controls.update();
    if (!renderDirty && !moved) return;
    renderer.render(scene,camera);
    updateOverlay();
    renderDirty = false;
    if (camera.zoom !== renderedZoom) {
      renderedZoom = camera.zoom;
      onZoom(renderedZoom);
    }
    if (moved) steps(0);
  }

  function updateOverlay() {
    const showLabels = labels && mode === 'exploded';
    const fontSize = width < 470 ? 9.7 : (width < 650 ? 11 : 13);
    for (const { mod,border,title } of markup.trayMap) {
      const visible = mode === 'flat';
      toggle(border,visible);
      toggle(title,visible && labels);
      if (!visible) continue;
      const [x,y,w,h] = mod.tray;
      const outline = [[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([a,b]) => pointProjection(diagramPoint(a,b,-60)));
      border.setAttribute('d','M' + outline.map(p => p.join(' ')).join('L') + 'Z');
      const [left,top] = pointProjection(diagramPoint(x+13,y+27,-54));
      title.setAttribute('x',left);
      title.setAttribute('y',top);
      title.setAttribute('font-size',fontSize);
    }

    for (const part of parts.filter(item => item.label)) {
      const record = markup.labelMap.get(part.id);
      toggle(record.group,showLabels);
      if (!showLabels) continue;
      const model = items.get(part.id).group;
      const pos = pointProjection(model.position);
      const anchor = diagramPoint(part.label[0],part.label[1],(partDepth[part.id] ?? atDepth[part.module])+3);
      const [labelX,labelY] = pointProjection(anchor);
      const title = (upgraded && replacements[part.id]?.title) || partNames[part.id] || part.title;
      record.text.textContent = title;
      const labelW = title.length * fontSize * .93;
      const outside = labelX < 4 || labelY < 18 || labelX + labelW > width+3 || labelY > height-27;
      if (outside) { toggle(record.group,false); continue; }
      const sourceX = T.MathUtils.clamp(pos[0],labelX+5,labelX+Math.max(9,labelW-4));
      const labelDirection = pos[1] > labelY ? 1 : -1;
      const leaderY = labelY + (labelDirection > 0 ? 4 : -fontSize-1);
      const stepY = leaderY + (pos[1]-leaderY)*.53;
      const touch = part.id === 'wand-upper' ? .91 : .84;
      const toX = sourceX+(pos[0]-sourceX)*touch;
      const toY = leaderY+(pos[1]-leaderY)*touch;
      record.path.setAttribute('d','M'+sourceX+' '+leaderY+'L'+sourceX+' '+stepY+'L'+toX+' '+toY);
      record.pin.setAttribute('cx',toX);
      record.pin.setAttribute('cy',toY);
      record.text.setAttribute('x',labelX);
      record.text.setAttribute('y',labelY);
      record.text.setAttribute('font-size',fontSize);
      record.group.classList.toggle('active',part.id===selected);
    }

    if (!selected) return;
    const chosen = items.get(selected).group;
    if (mode === 'assembled') {
      markup.corner.setAttribute('d','');
      return;
    }
    corners.setFromObject(chosen);
    const a = corners.min, b = corners.max;
    const projected = [];
    for (const x of [a.x,b.x]) for (const y of [a.y,b.y]) for (const z of [a.z,b.z]) {
      projected.push(pointProjection(new T.Vector3(x,y,z)));
    }
    const left = Math.min(...projected.map(p=>p[0]))-3;
    const right = Math.max(...projected.map(p=>p[0]))+3;
    const top = Math.min(...projected.map(p=>p[1]))-3;
    const bottom = Math.max(...projected.map(p=>p[1]))+3;
    const r = Math.min(9,(right-left)/3,(bottom-top)/3);
    markup.corner.setAttribute('d',[
      'M',left,top+r,'V',top,'H',left+r,
      'M',right-r,top,'H',right,'V',top+r,
      'M',right,bottom-r,'V',bottom,'H',right-r,
      'M',left+r,bottom,'H',left,'V',bottom-r,
    ].join(' '));
  }

  function resize() {
    const box = mount.getBoundingClientRect();
    width = Math.max(1,box.width);
    height = Math.max(1,box.height);
    const aspect = width/height;
    const visualH = Math.max(H,W/aspect);
    const visualW = visualH*aspect;
    camera.left = -visualW/2;
    camera.right = visualW/2;
    camera.top = visualH/2;
    camera.bottom = -visualH/2;
    camera.updateProjectionMatrix();
    viewportScaleX = width / visualW;
    style.outline.uniforms.resolution.value.set(width,height);
    renderer.setSize(width,height,false);
    markup.stage.setAttribute('viewBox','0 0 '+width+' '+height);
    steps();
  }

  function baseCamera() {
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.target.copy(origin);
    camera.position.set(0,0,2200);
    camera.up.set(0,1,0);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
    controls.enableDamping = damping;
    steps();
  }

  function layOut(animate = false) {
    const poses = [];
    for (const p of parts) {
      const model = items.get(p.id).group;
      const image = dimensions[p.id];
      const [x,y,w,h] = p.flat;
      const result = mode === 'flat'
        ? [x,y,Math.min(w/image.width,h/image.height,3)]
        : p.at;
      const scale = result[2];
      const z = mode === 'flat' ? -20 + items.get(p.id).size.z * scale / 2 : (partDepth[p.id] ?? atDepth[p.module]);
      const full = mode === 'assembled';
      const target = full ? assembled.get(p.id) : (lattice[mode].get(p.id) ?? diagramPoint(result[0],result[1],z));
      const orientation = full ? rotation : new T.Quaternion();
      const targetScale = full ? (detached.has(p.id) ? .001 : assemblyScale) : scale;
      const visible = !full || !detached.has(p.id);
      if (animate && !reducedMotion.matches) {
        if (!model.visible) {
          model.position.copy(assembled.get(p.id));
          model.scale.setScalar(.001);
          model.visible = true;
        }
        poses.push({model,position:model.position.clone(),rotation:model.quaternion.clone(),scale:model.scale.x,target,orientation,targetScale,visible});
      } else {
        model.position.copy(target);
        model.quaternion.copy(orientation);
        model.scale.setScalar(targetScale);
        model.visible = visible;
      }
    }
    animation?.resolve();
    const finished = poses.length
      ? new Promise(resolve=>{ animation = {start:performance.now(),poses,resolve}; })
      : Promise.resolve();
    if (!poses.length) animation = null;
    mount.dataset.mode = mode;
    guides.visible = labels && mode === 'exploded';
    steps();
    return finished;
  }

  function changeUpgrade(next, animate = true) {
    if (upgraded === next) return Promise.resolve();
    replacing?.resolve();
    replacing = null;
    upgraded = next;
    mount.dataset.upgraded = String(next);
    for (const [id, item] of items) {
      if (!item.next) continue;
      const active = next ? item.next : item.original;
      item.lines = active.lines;
      item.lines.material = id===selected ? style.hotInk : style.ink;
      item.original.group.scale.setScalar(1);
      item.next.group.scale.setScalar(1);
      item.original.group.visible = !next;
      item.next.group.visible = next;
    }
    const finished = animate && !reducedMotion.matches
      ? new Promise(resolve=>{ replacing = {start:performance.now(),resolve}; })
      : Promise.resolve();
    steps();
    return finished;
  }

  function select(id, reveal = false) {
    if (selected) items.get(selected).lines.material = style.ink;
    selected = id;
    items.get(id).lines.material = style.hotInk;
    if (reveal && mode !== 'assembled') {
      const position = items.get(id).group.position;
      const [x,y] = pointProjection(position);
      if (x < 22 || x > width-22 || y < 22 || y > height-22) {
        const shift = position.clone().sub(controls.target);
        controls.target.add(shift);
        camera.position.add(shift);
        controls.update();
      }
    }
    steps();
  }

  function getRay(event) {
    const r = canvas.getBoundingClientRect();
    coords.set(2*(event.clientX-r.left)/r.width-1,1-2*(event.clientY-r.top)/r.height);
    ray.setFromCamera(coords,camera);
  }

  function nearestSmall(event) {
    const r = canvas.getBoundingClientRect();
    const x = event.clientX-r.left, y=event.clientY-r.top;
    let min = 11;
    let id = null;
    for (const [name,entry] of items) {
      const [cx,cy] = pointProjection(entry.group.position);
      if (entry.size.length() * entry.group.scale.x * viewportScaleX * camera.zoom > 33) continue;
      const gap = Math.hypot(cx - x,cy - y);
      if (gap >= min) continue;
      min = gap;
      id = name;
    }
    return id;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || drag) return;
    if (animation || replacing) return;
    if (mode === 'assembled') {
      assemblyTap = {x:event.clientX,y:event.clientY,id:event.pointerId};
      return;
    }
    getRay(event);
    const hit = ray.intersectObjects(pickMeshes,false).find(exposed);
    const id = hit?.object.userData.partId || nearestSmall(event);
    if (!id) return;
    const group = items.get(id).group;
    const plane = new T.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(viewNormal),group.position);
    const point = ray.ray.intersectPlane(plane,new T.Vector3());
    if (!point) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    drag = { id, group, plane, start:point, origin:group.position.clone(), pointer:event.pointerId };
    controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('part-drag');
    if (event.pointerType !== 'touch') canvas.focus({preventScroll:true});
    onSelect(id);
  }, { capture:true });

  canvas.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    getRay(event);
    const point = ray.ray.intersectPlane(drag.plane,new T.Vector3());
    if (!point) return;
    drag.group.position.copy(drag.origin).add(point.sub(drag.start)).clampScalar(-1850,1850);
    lattice[mode].set(drag.id,drag.group.position.clone());
    steps();
  });

  canvas.addEventListener('pointerup',event => {
    const tap = assemblyTap;
    assemblyTap = null;
    if (!tap || mode !== 'assembled' || animation || tap.id !== event.pointerId ||
      Math.hypot(tap.x-event.clientX,tap.y-event.clientY) > 5) return;
    getRay(event);
    const hit = ray.intersectObjects(pickMeshes,false).find(exposed);
    if (hit) onSelect(hit.object.userData.partId);
  });
  canvas.addEventListener('pointercancel',() => { assemblyTap = null; });
  for (const action of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(action, (event) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      drag = null;
      controls.enabled = true;
      canvas.classList.remove('part-drag');
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    });
  }

  canvas.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1] }[event.key];
    if (!direction || !selected || mode === 'assembled' || animation) return;
    event.preventDefault();
    const size = event.shiftKey ? 24 : 8;
    const object = items.get(selected).group;
    axes.set(direction[0]*size,direction[1]*size,0).applyQuaternion(camera.quaternion);
    object.position.add(axes);
    lattice[mode].set(selected,object.position.clone());
    select(selected,true);
  });

  const observer = new ResizeObserver(resize);
  mount.append(canvas);
  observer.observe(mount);
  controls.addEventListener('change',() => steps(0));
  canvas.addEventListener('webglcontextlost',(event) => {
    event.preventDefault();
    paper.dispatchEvent(new CustomEvent('modelcontextlost'));
  });
  baseCamera();
  layOut();
  resize();
  mount.dataset.parts = String(items.size);
  mount.dataset.upgraded = 'false';
  onReady?.(meshes,upgrade);

  return {
    select,
    changeUpgrade,
    focus: () => canvas.focus({preventScroll:true}),
    reset() { lattice[mode]?.clear(); baseCamera(); layOut(); },
    changeMode(next) {
      if (drag && canvas.hasPointerCapture(drag.pointer)) canvas.releasePointerCapture(drag.pointer);
      drag = null;
      controls.enabled = true;
      canvas.classList.remove('part-drag');
      mode = next;
      baseCamera();
      return layOut(true);
    },
    showLabels(show) { labels = show; guides.visible = labels && mode === 'exploded'; steps(); },
    zoom(factor) { camera.zoom = T.MathUtils.clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom); camera.updateProjectionMatrix(); steps(); },
  };
}


