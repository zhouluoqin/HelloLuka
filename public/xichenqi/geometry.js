import { BufferAttribute, BufferGeometry } from 'three';

function readAtlas(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const text = new TextDecoder();
  let at = 0;
  const u8 = () => view.getUint8(at++);
  const i8 = () => view.getInt8(at++);
  const u16 = () => { const n = view.getUint16(at, true); at += 2; return n; };
  const s16 = () => { const n = view.getInt16(at, true); at += 2; return n; };
  const u32 = () => { const n = view.getUint32(at, true); at += 4; return n; };
  if (text.decode(bytes.subarray(0,4)) !== 'YQ3D' || bytes[4] !== 1) throw new Error('Invalid model data');
  at = 5;
  const count = u8();
  const outgoing = new Map();

  for (let i = 0; i < count; i += 1) {
    const length = u8();
    const id = text.decode(bytes.subarray(at, at + length));
    at += length;
    const shapeCount = u8();
    const shapes = [];
    for (let j = 0; j < shapeCount; j += 1) {
      const palette = u8();
      const pointCount = u32();
      const indexCount = u32();
      const indexType = u8();
      const points = new Float32Array(pointCount * 3);
      const normals = new Float32Array(pointCount * 3);
      for (let p = 0; p < points.length; p += 3) {
        for (let axis = 0; axis < 3; axis += 1) points[p + axis] = s16() / 100;
        for (let axis = 0; axis < 3; axis += 1) normals[p + axis] = i8() / 127;
      }
      const indices = indexType === 2 ? new Uint16Array(indexCount) : new Uint32Array(indexCount);
      const readIndex = indexType === 2 ? u16 : u32;
      for (let k = 0; k < indexCount; k += 1) indices[k] = readIndex();
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(points,3));
      geometry.setAttribute('normal', new BufferAttribute(normals,3));
      geometry.setIndex(new BufferAttribute(indices,1));
      geometry.computeBoundingSphere();
      shapes.push({ palette, geometry });
    }
    const edgeCount = u32();
    const points = new Float32Array(edgeCount * 6);
    for (let p = 0; p < points.length; p += 1) points[p] = s16() / 100;
    const edges = new BufferGeometry().setAttribute('position', new BufferAttribute(points,3));
    outgoing.set(id,{ shapes, edges });
  }
  if (at !== bytes.length || outgoing.size !== count) throw new Error('Incomplete 3D model');
  return outgoing;
}

export async function loadGeometry() {
  const response = await fetch(new URL('./assets/geometry.bin', import.meta.url));
  if (!response.ok) throw new Error('Could not load 3D model: ' + response.status);
  let buffer = await response.arrayBuffer();
  const first = new Uint8Array(buffer,0,2);
  if (first[0] === 0x1f && first[1] === 0x8b) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    buffer = await new Response(stream).arrayBuffer();
  }
  return readAtlas(buffer);
}

