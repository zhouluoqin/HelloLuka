import * as T from 'three';
import { assemblyCenters } from './assembly-pose.js';

const view = new T.Vector3(-.46,-.79,.60).normalize();
const right = view.clone().negate().cross(new T.Vector3(0,0,1)).normalize();
const up = right.clone().cross(view.clone().negate());
const roll = T.MathUtils.degToRad(1.8);
const horizontal = right.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up,-Math.sin(roll));
const vertical = right.clone().multiplyScalar(Math.sin(roll)).addScaledVector(up,Math.cos(roll));
export const cadProjection = new T.Matrix4().makeBasis(horizontal,vertical,view).transpose();

export const detached = new Set(['brush-wide','brush-small','main-screw-09']);
export const assemblyAngle = .14;

export function assemblyPosition(id) {
  return new T.Vector3(...assemblyCenters[id]);
}
