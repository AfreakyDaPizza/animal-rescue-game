// 🎯 v19 floating render origin (the Wild World is 100,000 × 100,000 blocks now).
// Game logic keeps real world positions in normal JS numbers (64-bit: still exact to a millionth of a block
// at 50,000). Only things that put RAW positions into GPU buffers (particles) need care: the GPU uses
// 32-bit floats, which wobble by ~4 mm at 50,000. Those objects sit at RO and store positions relative to it.
// RO jumps (in 1024-block steps) when you are more than 1000 blocks away from it.
// Chunk meshes don't need it: each one sits at its own chunk corner (see World.rebuild), and three.js
// multiplies camera × object in 64-bit before anything reaches the GPU.
export const RO = { x: 0, z: 0, moves: 0 };
export function updateOrigin(p) {
  if (Math.abs(p.x - RO.x) > 1000 || Math.abs(p.z - RO.z) > 1000) {
    RO.x = Math.round(p.x / 1024) * 1024; RO.z = Math.round(p.z / 1024) * 1024; RO.moves++;
  }
}
