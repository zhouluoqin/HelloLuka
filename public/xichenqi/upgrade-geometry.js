import * as T from 'three';
import { assemblyPosition, cadProjection } from './assembly-layout.js';

const geometryBox = (width,depth,height,x,y,z) => new T.BoxGeometry(width,depth,height).translate(x,y,z);
const socketAxis = 38;

function tube(x0,x1,outer,inner,grooves=[]) {
  const points = [
    [inner,x0],[outer-.45,x0],[outer,x0+.6],
    ...grooves.flatMap(x=>[[outer,x-1.2],[outer-.48,x-.7],[outer-.48,x+.7],[outer,x+1.2]]),
    [outer,x1-.6],
    [outer-.45,x1],[inner,x1],[inner,x0],
  ].reverse().map(([r,x])=>new T.Vector2(r,-x));
  return new T.LatheGeometry(points,56).rotateZ(Math.PI/2).translate(0,0,socketAxis);
}

function triggerPlate() {
  const shape = new T.Shape();
  shape.moveTo(-5,4);
  shape.quadraticCurveTo(4,5,7,2);
  shape.quadraticCurveTo(8,-2,6,-6);
  shape.quadraticCurveTo(1,-12,-4,-19);
  shape.quadraticCurveTo(-8,-22,-12,-20);
  shape.quadraticCurveTo(-15,-17,-12,-14);
  shape.quadraticCurveTo(-5,-5,-5,4);
  return new T.ExtrudeGeometry(shape,{depth:11,bevelEnabled:true,bevelSize:1,bevelThickness:1,bevelSegments:3,curveSegments:16})
    .translate(0,0,-5.5).rotateX(Math.PI/2);
}

export function withoutOriginalMark(piece) {
  const inkBounds = new T.Box3();
  for (const shape of piece.shapes.filter(item => item.palette === 2)) {
    shape.geometry.computeBoundingBox();
    inkBounds.union(shape.geometry.boundingBox);
  }
  if (inkBounds.isEmpty()) return piece;
  inkBounds.expandByScalar(.16);
  const points = piece.edges.getAttribute('position').array;
  const cleaned = [];
  const a = new T.Vector3();
  const b = new T.Vector3();
  for (let i=0; i<points.length; i+=6) {
    a.fromArray(points,i);
    b.fromArray(points,i+3);
    if (inkBounds.containsPoint(a) && inkBounds.containsPoint(b)) continue;
    cleaned.push(...points.subarray(i,i+6));
  }
  const edges = new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(cleaned,3));
  return {shapes:piece.shapes.filter(item=>item.palette!==2),edges};
}


export const replacements = {
  'wand-upper': {title:'伸缩外管与锁止套',purpose:'导向内管并以卡销锁住当前档位。',location:'尘杯前端到伸缩接头，包住滑动内管。'},
  'wand-lower': {title:'四档伸缩内管',purpose:'通过四个定位槽分档调整长度，保留套接行程。',location:'穿入伸缩外管，末端连接地刷转接头。'},
  'button': {title:'握把内侧扳机',purpose:'使能后按住运行，松手由弹簧回位并停机。',location:'握把环内侧上缘，与食指相对。'},
  'button-ring': {title:'独立电源滑键与护边',purpose:'关断驱动使能。打开后须在松开状态重新扣动扳机。',location:'主机顶部原圆形启动键的位置。'},
};

export function upgradeSolids() {
  const wrap = (geometry,palette,motion=false) => ({geometry,palette,motion});
  const triggerPivot = (geometry) => geometry.translate(104,0,53);
  const slide = (geometry) => geometry.translate(90,0,89.2);
  return new Map([
    ['wand-upper',[
      wrap(tube(375,733,18.6,15.9),0),
      wrap(tube(702,736,22,17),2),
      wrap(tube(730,738,20.5,15.4),5),
      wrap(geometryBox(24,12,4,719,0,60),3),
      ...[710,715,720,725].map(x=>wrap(geometryBox(1.6,11,1.9,x,0,62.7),2)),
      wrap(new T.CylinderGeometry(1.5,1.15,8,20).rotateX(Math.PI/2).translate(719,0,57),5),
    ]],
    ['wand-lower',[
      wrap(tube(677,986,15.25,13,[719,779,839,899]),3),
      wrap(tube(977,1004.2,16.25,14.7),0),
    ]],
    ['button',[
      wrap(geometryBox(14,17,8,105,0,55),0),
      wrap(triggerPivot(new T.CylinderGeometry(2.65,2.65,15,24)),5,true),
      wrap(triggerPivot(triggerPlate()),2,true),
    ]],
    ['button-ring',[
      wrap(new T.CylinderGeometry(12.3,12.3,3.1,40).rotateX(Math.PI/2).translate(94,0,85.3),0),
      wrap(geometryBox(20,12,1.6,94,0,87.4),2),
      ...[-6.5,6.5].map(y=>wrap(geometryBox(20,2.5,3,94,y,87.9),0)),
      wrap(slide(geometryBox(8.4,9,2.8,0,0,0)),3,true),
      ...[-2,0,2].map(x=>wrap(slide(geometryBox(.9,8,1,x,0,1.7)),5,true)),
    ]],
  ]);
}

export function upgradeMeshes() {
  const pieces = new Map();
  for (const [id,solids] of upgradeSolids()) {
    const center = assemblyPosition(id);
    const points = [];
    const shapes = solids.map(({geometry})=>{
      geometry.applyMatrix4(cadProjection).translate(-center.x,-center.y,-center.z);
      const edges = new T.EdgesGeometry(geometry,30);
      for (const n of edges.getAttribute('position').array) points.push(n);
      edges.dispose();
      return {geometry,palette:6};
    });
    pieces.set(id,{shapes,edges:new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3))});
  }
  return pieces;
}
