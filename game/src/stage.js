// The 3D district: renderer, camera, a floor shader that paints the light field (warm = seen,
// blue = safe), ochre walls with tiled roofs, crates, rice sacks, reeds, the river, lanterns,
// the ledger, coins and the sampan at the exit.
import * as THREE from 'three';
import { T } from './grid.js';
import { COLORS } from './config.js';
import { paintFloor, woodTexture } from './textures.js';

const FLOOR_VERT = `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FLOOR_FRAG = `
uniform sampler2D uFloor;
uniform sampler2D uLight;
uniform vec2 uSize;
uniform float uTime;
varying vec3 vW;
void main() {
  vec2 uv = vW.xz / uSize;
  vec4 base = texture2D(uFloor, uv);
  float l = texture2D(uLight, uv).r;
  vec3 moon = vec3(0.085, 0.11, 0.21);
  vec3 warm = vec3(1.5, 0.9, 0.45);
  vec3 col;
  if (base.a < 0.5) {
    float w = sin(vW.x * 3.1 + uTime * 1.3) * sin(vW.z * 2.3 - uTime * 0.9);
    float glint = smoothstep(0.82, 1.0, w);
    col = vec3(0.03, 0.12, 0.18) + vec3(0.05, 0.13, 0.17) * (0.5 + 0.5 * w) + warm * l * 0.55 + vec3(0.25, 0.35, 0.45) * glint * 0.35;
  } else {
    col = base.rgb * (moon + warm * l * 2.1) + vec3(0.0, 0.01, 0.035) * (1.0 - l);
    float edge = smoothstep(0.18, 0.24, l) - smoothstep(0.24, 0.30, l);
    col += vec3(0.35, 0.22, 0.08) * edge * 0.35;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export class Stage {
  constructor(renderer, mission) {
    this.renderer = renderer;
    this.mission = mission;
    const { grid } = mission;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a14);
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 200);
    this.center = new THREE.Vector3(grid.w / 2, 0, grid.h / 2);
    this.shake = 0;
    this.time = 0;

    this.scene.add(new THREE.HemisphereLight(0x7f95d8, 0x1a1626, 0.6));
    const moon = new THREE.DirectionalLight(0xa8bcff, 0.55);
    moon.position.set(-8, 20, -6);
    this.scene.add(moon);

    this.buildFloor(grid);
    this.buildWalls(grid);
    this.buildProps(grid);
    this.buildLanterns(mission);
    this.buildPickups(mission);
    this.buildExit(mission);
    this.frame();
  }

  buildFloor(grid) {
    const canvas = paintFloor(grid);
    const floorTex = new THREE.CanvasTexture(canvas);
    floorTex.flipY = false;
    floorTex.anisotropy = 4;
    const light = this.mission.light;
    this.lightTex = new THREE.DataTexture(light.texels, light.w, light.h, THREE.RGBAFormat);
    this.lightTex.magFilter = THREE.LinearFilter;
    this.lightTex.minFilter = THREE.LinearFilter;
    this.lightTex.needsUpdate = true;
    this.lightVersion = light.version;
    this.floorMat = new THREE.ShaderMaterial({
      uniforms: {
        uFloor: { value: floorTex },
        uLight: { value: this.lightTex },
        uSize: { value: new THREE.Vector2(grid.w, grid.h) },
        uTime: { value: 0 },
      },
      vertexShader: FLOOR_VERT,
      fragmentShader: FLOOR_FRAG,
    });
    const geo = new THREE.PlaneGeometry(grid.w, grid.h);
    geo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(geo, this.floorMat);
    floor.position.set(grid.w / 2, 0, grid.h / 2);
    this.floor = floor;
    this.scene.add(floor);
  }

  buildWalls(grid) {
    const cells = [];
    for (let z = 0; z < grid.h; z++) for (let x = 0; x < grid.w; x++) if (grid.tiles[z * grid.w + x] === T.WALL) cells.push([x, z]);
    const H = 1.0;
    const side = new THREE.InstancedMesh(new THREE.BoxGeometry(1, H, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), cells.length);
    const roof = new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 0.16, 1.02), new THREE.MeshLambertMaterial({ color: 0xffffff }), cells.length);
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    cells.forEach(([x, z], i) => {
      const edge = x === 0 || z === 0 || x === grid.w - 1 || z === grid.h - 1;
      m.makeTranslation(x + 0.5, H / 2, z + 0.5);
      side.setMatrixAt(i, m);
      c.setHex(COLORS.wallSide).offsetHSL(((x * 7 + z * 13) % 5) * 0.006, 0, edge ? -0.12 : ((x + z) % 3) * 0.02);
      side.setColorAt(i, c);
      m.makeTranslation(x + 0.5, H + 0.08, z + 0.5);
      roof.setMatrixAt(i, m);
      c.setHex(COLORS.wallTop).offsetHSL(0, 0, ((x * 5 + z * 3) % 4) * 0.015 - (edge ? 0.08 : 0));
      roof.setColorAt(i, c);
    });
    this.scene.add(side, roof);
  }

  buildProps(grid) {
    const crateMat = new THREE.MeshLambertMaterial({ map: woodTexture() });
    const crateGeo = new THREE.BoxGeometry(0.86, 0.6, 0.86);
    const sackGeo = new THREE.SphereGeometry(0.5, 10, 7);
    const sackMat = new THREE.MeshLambertMaterial({ color: 0xc9b07c });
    const sackDark = new THREE.MeshLambertMaterial({ color: 0xa88d5c });
    const reedGeo = new THREE.ConeGeometry(0.045, 0.95, 4);
    reedGeo.translate(0, 0.47, 0);
    const reedCells = [];
    for (let z = 0; z < grid.h; z++) {
      for (let x = 0; x < grid.w; x++) {
        const t = grid.tiles[z * grid.w + x];
        if (t === T.CRATE) {
          const box = new THREE.Mesh(crateGeo, crateMat);
          box.position.set(x + 0.5, 0.3, z + 0.5);
          box.rotation.y = ((x * 31 + z * 17) % 7) * 0.04 - 0.12;
          this.scene.add(box);
        } else if (t === T.STACK) {
          const g = new THREE.Group();
          const layers = [[0.22, 0.42, 0.62], [0.62, 0.36, 0.5], [1.0, 0.3, 0.36]];
          layers.forEach(([y, sy, s], li) => {
            const sack = new THREE.Mesh(sackGeo, li % 2 ? sackDark : sackMat);
            sack.scale.set(s * 1.8, sy, s * 1.6);
            sack.position.y = y;
            sack.rotation.y = li * 0.6 + x;
            g.add(sack);
          });
          g.position.set(x + 0.5, 0, z + 0.5);
          this.scene.add(g);
        } else if (t === T.REEDS) {
          reedCells.push([x, z]);
        }
      }
    }
    const per = 9;
    const reeds = new THREE.InstancedMesh(reedGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), reedCells.length * per);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    let k = 0;
    for (const [x, z] of reedCells) {
      for (let i = 0; i < per; i++) {
        const h = Math.sin(x * 12.9898 + z * 78.233 + i * 3.7) * 43758.5453;
        const r = h - Math.floor(h);
        const r2 = (r * 7.31) % 1;
        p.set(x + 0.12 + r * 0.76, 0, z + 0.12 + r2 * 0.76);
        e.set((r2 - 0.5) * 0.35, r * 6, (r - 0.5) * 0.35);
        q.setFromEuler(e);
        const hh = 0.75 + r2 * 0.55;
        s.set(1, hh, 1);
        m.compose(p, q, s);
        reeds.setMatrixAt(k, m);
        c.setHSL(0.24 + r * 0.06, 0.45, 0.22 + r2 * 0.1);
        reeds.setColorAt(k, c);
        k++;
      }
    }
    if (k) this.scene.add(reeds);
  }

  buildLanterns(mission) {
    this.lanternViews = [];
    const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.25, 6);
    const postMat = new THREE.MeshLambertMaterial({ color: 0x3b2a1e });
    const bodyGeo = new THREE.SphereGeometry(0.21, 14, 10);
    const capGeo = new THREE.CylinderGeometry(0.1, 0.12, 0.06, 10);
    const capMat = new THREE.MeshLambertMaterial({ color: 0xc9a03c });
    const haloTex = glowTexture();
    for (const l of mission.lanterns) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.y = 0.62;
      const bodyMat = new THREE.MeshLambertMaterial({ color: 0xc8302a, emissive: 0xff5a28, emissiveIntensity: 1.2 });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.scale.set(1, 1.25, 1);
      body.position.y = 1.35;
      const capT = new THREE.Mesh(capGeo, capMat);
      capT.position.y = 1.62;
      const capB = new THREE.Mesh(capGeo, capMat);
      capB.position.y = 1.08;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xffa45a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.set(2.2, 2.2, 1);
      halo.position.y = 1.35;
      const pl = new THREE.PointLight(0xffa255, 7, 5.5, 1.6);
      pl.position.y = 1.4;
      g.add(post, body, capT, capB, halo, pl);
      g.position.set(l.x, 0, l.z);
      this.scene.add(g);
      this.lanternViews.push({ lantern: l, body: bodyMat, halo, light: pl, flick: l.x * 3.1 + l.z });
    }
  }

  buildPickups(mission) {
    const L = mission.ledger;
    const book = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.52), new THREE.MeshLambertMaterial({ color: 0x8e1d22, emissive: 0x3a0808 }));
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.48), new THREE.MeshLambertMaterial({ color: 0xf2e6c4, emissive: 0x332a10 }));
    pages.position.y = 0.02;
    pages.position.x = 0.02;
    book.add(cover, pages);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 2.6, 16, 1, true), new THREE.MeshBasicMaterial({ color: COLORS.ledger, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 1.3;
    const ring = groundRing(0.42, 0.52, COLORS.ledger, 0.7);
    this.ledgerView = new THREE.Group();
    this.ledgerView.add(book, beam, ring);
    this.ledgerView.position.set(L.x, 0, L.z);
    this.ledgerBook = book;
    this.scene.add(this.ledgerView);

    const coinGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.04, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshLambertMaterial({ color: 0xdfe4ea, emissive: 0x556070 });
    this.coinViews = mission.coins.map((c) => {
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.position.set(c.x, 0.4, c.z);
      this.scene.add(mesh);
      return { coin: c, mesh };
    });
  }

  buildExit(mission) {
    const e = mission.exits[0];
    const boat = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a3a22 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 1.7), wood);
    hull.position.y = 0.05;
    const bowGeo = new THREE.ConeGeometry(0.4, 0.5, 4);
    bowGeo.rotateX(Math.PI / 2);
    bowGeo.rotateZ(Math.PI / 4);
    const bow = new THREE.Mesh(bowGeo, wood);
    bow.scale.set(1, 0.55, 1);
    bow.position.set(0, 0.05, -1.08);
    const stern = bow.clone();
    stern.rotation.y = Math.PI;
    stern.position.z = 1.08;
    const roofGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.9, 12, 1, true, 0, Math.PI);
    roofGeo.rotateZ(Math.PI / 2);
    roofGeo.rotateY(Math.PI / 2);
    const roof = new THREE.Mesh(roofGeo, new THREE.MeshLambertMaterial({ color: 0x9c7a44, side: THREE.DoubleSide }));
    roof.position.y = 0.2;
    roof.rotation.z = 0;
    boat.add(hull, bow, stern, roof);
    const water = (x, z) => mission.grid.at(x, z) === T.WATER;
    const alongX = water(e.x - 1, e.z) || water(e.x + 1, e.z);
    if (alongX && !(water(e.x, e.z - 1) && water(e.x, e.z + 1))) boat.rotation.y = Math.PI / 2;
    boat.position.set(e.x, 0, e.z);
    this.boat = boat;
    this.scene.add(boat);
    this.exitRings = mission.exits.map((x) => {
      const r = groundRing(0.38, 0.5, COLORS.exit, 0.85);
      r.position.set(x.x, 0.05, x.z);
      this.scene.add(r);
      return r;
    });
    const glow = new THREE.PointLight(0x5dff9a, 2.5, 3, 1.5);
    glow.position.set(e.x, 1, e.z);
    this.scene.add(glow);
  }

  frame(focus = null) {
    const w = this.mission.grid.w, h = this.mission.grid.h;
    const D = Math.max(w * 0.88, h * 1.42);
    const tilt = (65 * Math.PI) / 180;
    const cx = focus ? w / 2 + (focus.x - w / 2) * 0.08 : w / 2;
    const cz = focus ? h / 2 + 0.6 + (focus.z - h / 2) * 0.08 : h / 2 + 0.6;
    this.camera.position.set(cx, Math.sin(tilt) * D, cz + Math.cos(tilt) * D);
    this.camera.lookAt(cx, 0, cz);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.z += (Math.random() - 0.5) * this.shake;
    }
  }

  resize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    const m = this.mission;
    this.time += dt;
    this.floorMat.uniforms.uTime.value = this.time;
    if (m.light.version !== this.lightVersion) {
      this.lightTex.needsUpdate = true;
      this.lightVersion = m.light.version;
    }
    for (const v of this.lanternViews) {
      const on = v.lantern.lit;
      const f = 0.92 + 0.08 * Math.sin(this.time * 9 + v.flick) * Math.sin(this.time * 5.3 + v.flick * 2);
      v.body.emissiveIntensity = on ? 1.3 * f : 0;
      v.body.color.setHex(on ? 0xc8302a : 0x4a1f1c);
      v.halo.visible = on;
      v.light.intensity = on ? 7 * f : 0;
    }
    this.ledgerView.visible = !m.ledger.taken;
    this.ledgerBook.position.y = 0.35 + Math.sin(this.time * 2) * 0.06;
    this.ledgerBook.rotation.y = this.time * 0.8;
    for (const c of this.coinViews) {
      c.mesh.visible = !c.coin.taken;
      c.mesh.rotation.y = this.time * 2.5;
    }
    const pulse = 0.75 + 0.25 * Math.sin(this.time * 3);
    for (const r of this.exitRings) r.scale.setScalar(m.ledger.taken ? pulse * 1.15 : 0.9);
    this.boat.position.y = Math.sin(this.time * 1.4) * 0.04;
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.frame(m.player);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  /** World point -> CSS pixel position on the canvas. */
  project(x, y, z, width, height) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, behind: v.z > 1 };
  }

  /** Canvas pixel -> point on the floor. */
  pick(px, py, width, height) {
    const ndc = new THREE.Vector2((px / width) * 2 - 1, -(py / height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = ray.intersectObject(this.floor)[0];
    return hit ? { x: hit.point.x, z: hit.point.z } : null;
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mat) => mat.dispose());
    });
  }
}

export function groundRing(inner, outer, color, opacity) {
  const geo = new THREE.RingGeometry(inner, outer, 40);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  mesh.position.y = 0.04;
  return mesh;
}

let glowCache = null;
export function glowTexture() {
  if (glowCache) return glowCache;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowCache = new THREE.CanvasTexture(c);
  return glowCache;
}

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  return renderer;
}
