// Reads the packed model files: a small json head, then plain arrays. All of it gzipped.
import { BufferAttribute, BufferGeometry } from '../ai-collaboration/vendor/three.js';

const KIND = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, uint32: Uint32Array, float32: Float32Array };

export async function pack(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const body = onBytes ? res.body.pipeThrough(new TransformStream({ transform(c, ctl) { onBytes(c.byteLength); ctl.enqueue(c); } })) : res.body;
  const raw = await new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n)));
  const out = { meta: head.meta, arrays: {}, size: {} };
  for (const k in head.arrays) { const a = head.arrays[k]; out.arrays[k] = new KIND[a.t](raw, 4 + n + a.o, a.n); out.size[k] = a.s; }
  return out;
}

export function geometry(p, names = ['pos', 'nrm', 'uv', 'lit', 'lamp']) {
  const g = new BufferGeometry(), to = { pos: 'position', nrm: 'normal', uv: 'uv', lit: 'lit', lamp: 'lamp' };
  for (const k of names) if (p.arrays[k]) g.setAttribute(to[k], new BufferAttribute(p.arrays[k], p.size[k], true));
  g.setIndex(new BufferAttribute(p.arrays.idx, 1));
  return g;
}

export async function picture(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const blob = await res.blob();
  if (onBytes) onBytes(blob.size);
  return createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
