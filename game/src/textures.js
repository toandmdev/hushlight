// Hand-painted canvas textures: cobbles, grass, planks and mud for the floor (river tiles are
// left transparent so the floor shader paints moving water there), and crate wood.
import * as THREE from 'three';
import { T } from './grid.js';

const PX = 32;

function hash(x, z, i = 0) {
  const h = Math.sin(x * 127.1 + z * 311.7 + i * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

export function paintFloor(grid) {
  const c = document.createElement('canvas');
  c.width = grid.w * PX;
  c.height = grid.h * PX;
  const g = c.getContext('2d');
  for (let z = 0; z < grid.h; z++) {
    for (let x = 0; x < grid.w; x++) {
      const t = grid.tiles[z * grid.w + x];
      const ox = x * PX, oz = z * PX;
      if (t === T.WATER) { g.clearRect(ox, oz, PX, PX); continue; }
      if (t === T.PLANK || t === T.EXIT) paintPlanks(g, ox, oz, x, z);
      else if (t === T.GRASS) paintGrass(g, ox, oz, x, z, '#3d5a2c');
      else if (t === T.REEDS) paintGrass(g, ox, oz, x, z, '#2c4a30');
      else paintCobbles(g, ox, oz, x, z);
    }
  }
  return c;
}

function paintCobbles(g, ox, oz, x, z) {
  g.fillStyle = '#5d5a63';
  g.fillRect(ox, oz, PX, PX);
  for (let i = 0; i < 4; i++) {
    const cx = ox + (i % 2) * 16 + ((Math.floor(i / 2) + z) % 2) * 8;
    const cz = oz + Math.floor(i / 2) * 16;
    const l = 46 + hash(x, z, i) * 22;
    g.fillStyle = `hsl(${220 + hash(x, z, i + 9) * 30}, 8%, ${l}%)`;
    g.beginPath();
    g.roundRect(cx + 1.5, cz + 1.5, 13, 13, 4);
    g.fill();
  }
}

function paintGrass(g, ox, oz, x, z, base) {
  g.fillStyle = base;
  g.fillRect(ox, oz, PX, PX);
  for (let i = 0; i < 14; i++) {
    const px = ox + hash(x, z, i) * PX, pz = oz + hash(z, x, i) * PX;
    g.fillStyle = `hsla(${95 + hash(x, i, z) * 30}, 40%, ${30 + hash(i, x, z) * 22}%, 0.9)`;
    g.fillRect(px, pz, 2, 4);
  }
}

function paintPlanks(g, ox, oz, x, z) {
  for (let i = 0; i < 4; i++) {
    const l = 30 + hash(x, z, i) * 10;
    g.fillStyle = `hsl(26, 38%, ${l}%)`;
    g.fillRect(ox, oz + i * 8, PX, 8);
    g.fillStyle = 'rgba(20,10,4,0.6)';
    g.fillRect(ox, oz + i * 8 + 7, PX, 1);
    g.fillRect(ox + ((x + i) % 2) * 16 + 3, oz + i * 8 + 3, 2, 2);
  }
}

export function woodTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#8a5a32';
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#9c6a3c' : '#7c4f2a';
    g.fillRect(4, 4 + i * 14, 56, 12);
  }
  g.strokeStyle = '#3b2412';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 60, 60);
  g.beginPath();
  g.moveTo(4, 4); g.lineTo(60, 60);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
