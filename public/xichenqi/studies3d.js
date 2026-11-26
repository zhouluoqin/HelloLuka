import * as T from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { scheme } from './viewer3d.js';
import { upgradeSolids, withoutOriginalMark } from './upgrade-geometry.js';
import { assemblyAngle, assemblyPosition, cadProjection, detached } from './assembly-layout.js';

function viewport(mount, label) {
  const renderer = new T.WebGLRenderer({alpha:true, antialias:true});
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  const canvas = renderer.domElement;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',label);
  mount.append(canvas);

  const scene = new T.Scene();
  scene.add(new T.AmbientLight(0xffffff,1.74));
  const key = new T.DirectionalLight(0xffffff,1.83);
  key.position.set(-200,350,580);
  scene.add(key);
  const camera = new T.OrthographicCamera(-1,1,1,-1,.05,5000);
  const orbit = new OrbitControls(camera,canvas);
  orbit.minZoom = .66;
  orbit.maxZoom = 4.6;
  orbit.enablePan = false;

  const style = scheme();
  const size = new T.Vector2(1,1);
  let nominal = new T.Vector2(160,120);
  let queued = false;

  function invalidate() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      renderer.render(scene,camera);
    });
  }

  function resize() {
    size.set(mount.clientWidth || 1,mount.clientHeight || 1);
    const aspect = size.x/size.y;
    const height = Math.max(nominal.y,nominal.x/aspect);
    camera.left = -height*aspect/2;
    camera.right = height*aspect/2;
    camera.top = height/2;
    camera.bottom = -height/2;
    camera.updateProjectionMatrix();
    style.outline.uniforms.resolution.value.copy(size);
    renderer.setSize(size.x,size.y,false);
    invalidate();
  }

  function frame(target, width, height, approach = [0,0,1]) {
    nominal.set(width,height);
    camera.zoom = 1;
    orbit.target.copy(target);
    camera.position.copy(target).add(new T.Vector3(...approach).normalize().multiplyScalar(1800));
    orbit.update();
    resize();
  }

  new ResizeObserver(resize).observe(mount);
  orbit.addEventListener('change',invalidate);
  return { scene, style, canvas, frame, invalidate };
}

function drawingPart(piece, style) {
  const group = new T.Group();
  for (const {palette,geometry} of piece.shapes) {
    group.add(new T.Mesh(geometry,style.fill[palette]));
    if (palette!==1) group.add(new T.Mesh(geometry,style.outline));
  }
  const edges = new T.LineSegments(piece.edges,style.ink);
  edges.renderOrder = 3;
  group.add(edges);
  return group;
}

export function createPartPreview(mount, meshes, upgrade) {
  const view = viewport(mount,'独立零件模型，可拖动旋转与缩放');
  let active;
  function reset() {
    if (!active) return;
    const bounds = new T.Box3().setFromObject(active);
    const dimensions = bounds.getSize(new T.Vector3());
    const maximum = Math.max(dimensions.x,dimensions.y,dimensions.z);
    view.frame(bounds.getCenter(new T.Vector3()),maximum*1.29,maximum*1.16,[.12,.1,1]);
  }
  return {
    show(id,title,revised=false) {
      if (active) view.scene.remove(active);
      active = drawingPart((revised && upgrade.get(id)) || meshes.get(id),view.style);
      view.scene.add(active);
      view.canvas.setAttribute('aria-label',title+'三维模型，可拖动旋转与缩放');
      mount.dataset.part = id;
      mount.dataset.upgraded = String(revised && upgrade.has(id));
      reset();
    },
    reset,
  };
}

const axis = new T.Vector3(1,0,0);
const length = 180;
const projection = new T.Matrix4().makeRotationZ(assemblyAngle).multiply(cadProjection);
const cadPoint = (x,y,z) => new T.Vector3(x,y,z).applyMatrix4(projection);
function outlined(geometry, style, color = 2) {
  const group = new T.Group();
  const solid = new T.Mesh(geometry,style.fill[color]);
  const edge = new T.LineSegments(new T.EdgesGeometry(geometry,26),style.hotInk);
  const profile = new T.Mesh(geometry,style.outline);
  group.add(solid,edge,profile);
  return group;
}

export function createConcept(mount, meshes) {
  const view = viewport(mount,'重构后的吸尘器设计模型，可旋转与缩放');
  const model = new T.Group();
  model.rotation.z = assemblyAngle;
  view.scene.add(model);
  const fixed = new T.Group();
  const head = new T.Group();
  const removed = new Set(['button','button-ring','wand-upper','wand-lower']);
  for (const [id,piece] of meshes) {
    if (detached.has(id) || removed.has(id)) continue;
    const copy = drawingPart(id==='shell-right'?withoutOriginalMark(piece):piece,view.style);
    copy.position.copy(assemblyPosition(id));
    const inHead = /^(head-|pivot|bush-|wheel-|roller-|floor-screw-|felt)/.test(id);
    (inHead ? head : fixed).add(copy);
  }
  model.add(fixed,head);
  const mechanics = new T.Group();
  mechanics.quaternion.setFromRotationMatrix(projection);
  view.scene.add(mechanics);

  const fixedParts = new T.Group();
  const telescoping = new T.Group();
  mechanics.add(fixedParts,telescoping);
  const add = (parent,geometry,color) => {
    const detail = outlined(geometry,view.style,color);
    parent.add(detail);
    return detail;
  };
  const positionX = axis.clone().applyMatrix4(cadProjection);

  const bases = upgradeSolids();
  for (const id of ['wand-upper','wand-lower']) {
    const group = id==='wand-upper' ? fixedParts : telescoping;
    for (const item of bases.get(id)) add(group,item.geometry,item.palette);
  }
  const trigger = new T.Group();
  trigger.position.set(104,0,53);
  for (const item of bases.get('button')) {
    const geometry = item.motion ? item.geometry.translate(-104,0,-53) : item.geometry;
    add(item.motion ? trigger : fixedParts,geometry,item.palette);
  }
  mechanics.add(trigger);
  const power = new T.Group();
  mechanics.add(power);
  for (const item of bases.get('button-ring')) {
    const geometry = item.motion ? item.geometry.translate(-90,0,-89.2) : item.geometry;
    add(item.motion ? power : fixedParts,geometry,item.palette);
  }
  const marker = new T.Mesh(new T.SphereGeometry(1.45,16,10),new T.MeshBasicMaterial({color:0x62718f}));
  marker.position.set(106,0,87.5);
  mechanics.add(marker);

  return {
    setExtension(value) {
      const shift = value-length;
      telescoping.position.x = shift;
      head.position.copy(positionX).multiplyScalar(shift);
      mount.dataset.extension = String(value);
      view.invalidate();
    },
    setPower(enabled, running, pressed) {
      power.position.set(enabled?98:90,0,89.2);
      trigger.rotation.y = pressed ? .28 : 0;
      marker.material.color.set(running ? 0x2075e5 : enabled ? 0x8db4ef : 0x62718f);
      mount.dataset.motor = running ? 'running' : 'stopped';
      view.invalidate();
    },
    show(target) {
      if (target==='grip') view.frame(cadPoint(85,0,36),207,159,[.15,-.13,1]);
      else if (target==='tube') view.frame(cadPoint(725,0,38),225,146,[.12,.11,1]);
      else view.frame(cadPoint(530,0,38),1100,720);
      mount.dataset.view = target;
    },
  };
}
