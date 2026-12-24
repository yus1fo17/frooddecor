// Frood Decor — realistik 3D meyvə buketləri (three.js)
// Hero, hazır buketlər (qalereya + 3D baxış), konstruktor və 3D ikonlar.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from '../vendor/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from '../vendor/jsm/postprocessing/OutputPass.js';
import { CM, SIZES, SHELL, LAYER_OF, packWidth, planDome, planRim, rimMinR } from './layout.js';

const mobile = matchMedia('(max-width: 700px)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);

function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

// =====================================================================
// KIT: teksturalar, materiallar, həndəsələr, meyvə və qab qurucuları
// (bir dəfə yaradılır, bütün səhnələr paylaşır)
// =====================================================================
let KIT = null;
const getKit = () => (KIT ||= makeKit());

function makeKit() {
  // ---------- Prosedur teksturalar ----------
  const rnd = mulberry32(11);
  const mkCanvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function colorTex(c, repeat) {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
  }
  // Hündürlük xəritəsindən normal xəritə (relyef effekti)
  function normalTex(hc, strength = 2, repeat) {
    const w = hc.width, h = hc.height;
    const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
    const out = mkCanvas(w, h);
    const ctx = out.getContext('2d');
    const img = ctx.createImageData(w, h);
    const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(out);
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    return t;
  }
  const blob = (g, x, y, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };

  // Çiyələk: rəng keçidi + çuxurlarda toxumlar
  const strawberryTex = (() => {
    const W = 512, Hh = 512;
    const c = mkCanvas(W, Hh), g = c.getContext('2d');
    const hc = mkCanvas(W, Hh), hg = hc.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, Hh); // yuxarı = uc, aşağı = saplaq tərəfi
    gr.addColorStop(0, '#9e0016'); gr.addColorStop(0.35, '#c8051f'); gr.addColorStop(0.75, '#e01b2c'); gr.addColorStop(0.92, '#ef5a4d'); gr.addColorStop(1, '#f3b49a');
    g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 1400; i++) blob(g, rnd() * W, rnd() * Hh, 3 + rnd() * 10, 3 + rnd() * 14, `rgba(${120 + rnd() * 80},0,${10 + rnd() * 20},0.08)`);
    hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, Hh);
    const cols = 16, rows = 13;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const x = ((k + (r % 2) * 0.5) / cols) * W + (rnd() - 0.5) * 6;
      const y = ((r + 0.5) / rows) * Hh * 0.96 + (rnd() - 0.5) * 6;
      hg.fillStyle = '#2a2a2a'; hg.beginPath(); hg.ellipse(x, y, 7, 13, 0, 0, 7); hg.fill();
      hg.fillStyle = '#9a9a9a'; hg.beginPath(); hg.ellipse(x, y + 1, 3, 6, 0, 0, 7); hg.fill();
      blob(g, x, y, 7, 13, 'rgba(90,0,10,0.35)');
      blob(g, x, y + 1, 3, 6, rnd() < 0.3 ? '#c9c25a' : '#e9c54e');
      blob(g, x - 1, y - 1, 1.2, 2.5, 'rgba(255,255,220,.8)');
    }
    hg.filter = 'blur(1.5px)'; hg.drawImage(hc, 0, 0); hg.filter = 'none';
    return { map: colorTex(c), normalMap: normalTex(hc, 3) };
  })();

  // Kivi dilimi
  const kiwiTex = (() => {
    const S = 512, r = S / 2, c = mkCanvas(S), g = c.getContext('2d');
    g.fillStyle = '#5b4325'; g.beginPath(); g.arc(r, r, r, 0, 7); g.fill();
    const gr = g.createRadialGradient(r, r, 10, r, r, r - 8);
    gr.addColorStop(0, '#f6f7da'); gr.addColorStop(0.2, '#e3edb4'); gr.addColorStop(0.32, '#a9d14e'); gr.addColorStop(0.7, '#78b52b'); gr.addColorStop(1, '#5d9a1f');
    g.fillStyle = gr; g.beginPath(); g.arc(r, r, r - 8, 0, 7); g.fill();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 260; i++) {
      const a = rnd() * Math.PI * 2, r0 = r * (0.22 + rnd() * 0.1), r1 = r * (0.55 + rnd() * 0.4);
      g.strokeStyle = `rgba(200,255,140,${0.03 + rnd() * 0.06})`; g.lineWidth = 1 + rnd() * 2;
      g.beginPath(); g.moveTo(r + Math.cos(a) * r0, r + Math.sin(a) * r0); g.lineTo(r + Math.cos(a) * r1, r + Math.sin(a) * r1); g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 + ring * 0.05 + rnd() * 0.04;
      const d = r * (0.3 + ring * 0.055 + rnd() * 0.03);
      blob(g, r + Math.cos(a) * d, r + Math.sin(a) * d, 6, 3, '#140d05', a);
      blob(g, r + Math.cos(a) * d - 1, r + Math.sin(a) * d - 1, 1.5, 0.8, 'rgba(255,255,255,.5)', a);
    }
    for (let i = 0; i < 30; i++) { const a = rnd() * 7; g.strokeStyle = 'rgba(255,255,240,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(r, r); g.lineTo(r + Math.cos(a) * r * 0.2, r + Math.sin(a) * r * 0.2); g.stroke(); }
    return colorTex(c);
  })();

  // Portağal dilimi
  const orangeTex = (() => {
    const S = 512, r = S / 2, c = mkCanvas(S), g = c.getContext('2d');
    g.fillStyle = '#ec7a00'; g.beginPath(); g.arc(r, r, r, 0, 7); g.fill();
    g.fillStyle = '#fbe7c8'; g.beginPath(); g.arc(r, r, r - 12, 0, 7); g.fill();
    const N = 11;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2 + 0.035, a1 = ((i + 1) / N) * Math.PI * 2 - 0.035;
      g.save(); g.beginPath(); g.moveTo(r + Math.cos((a0 + a1) / 2) * 14, r + Math.sin((a0 + a1) / 2) * 14); g.arc(r, r, r - 26, a0, a1); g.closePath(); g.clip();
      const gr = g.createRadialGradient(r, r, 10, r, r, r - 26);
      gr.addColorStop(0, '#ffc266'); gr.addColorStop(1, '#ff9411');
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      for (let k = 0; k < 160; k++) { // şirə hüceyrələri
        const a = a0 + rnd() * (a1 - a0), d = 20 + rnd() * (r - 50);
        blob(g, r + Math.cos(a) * d, r + Math.sin(a) * d, 9 + rnd() * 8, 2.5 + rnd() * 2, `rgba(255,${120 + rnd() * 90},${rnd() * 40},.45)`, a);
        blob(g, r + Math.cos(a) * d, r + Math.sin(a) * d, 3, 1, 'rgba(255,250,220,.35)', a);
      }
      g.restore();
    }
    blob(g, r, r, 14, 14, '#fbe7c8');
    return colorTex(c);
  })();

  // Banan dilimi
  const bananaTex = (() => {
    const S = 256, r = S / 2, c = mkCanvas(S), g = c.getContext('2d');
    const gr = g.createRadialGradient(r, r, 4, r, r, r);
    gr.addColorStop(0, '#f3e4b0'); gr.addColorStop(0.5, '#fbf1cf'); gr.addColorStop(0.92, '#f6e7b4'); gr.addColorStop(1, '#e8d38a');
    g.fillStyle = gr; g.beginPath(); g.arc(r, r, r, 0, 7); g.fill();
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.3; blob(g, r + Math.cos(a) * 12, r + Math.sin(a) * 12, 10, 4, 'rgba(160,120,60,.35)', a); }
    for (let i = 0; i < 14; i++) { const a = rnd() * 7, d = 6 + rnd() * 16; blob(g, r + Math.cos(a) * d, r + Math.sin(a) * d, 1.6, 1.6, 'rgba(70,45,20,.7)'); }
    return colorTex(c);
  })();

  // Ananas (lifli)
  const pineappleTex = (() => {
    const S = 512, r = S / 2, c = mkCanvas(S), g = c.getContext('2d');
    const gr = g.createRadialGradient(r, r, 10, r, r, r);
    gr.addColorStop(0, '#fff2b0'); gr.addColorStop(0.25, '#ffe27a'); gr.addColorStop(0.8, '#f8c331'); gr.addColorStop(1, '#eeb21c');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 700; i++) {
      const a = rnd() * Math.PI * 2, d0 = rnd() * r * 0.3, d1 = d0 + 30 + rnd() * r * 0.7;
      g.strokeStyle = rnd() < 0.5 ? `rgba(255,250,200,${0.05 + rnd() * 0.12})` : `rgba(220,150,0,${0.04 + rnd() * 0.08})`;
      g.lineWidth = 1 + rnd() * 2.5;
      g.beginPath(); g.moveTo(r + Math.cos(a) * d0, r + Math.sin(a) * d0); g.lineTo(r + Math.cos(a) * d1, r + Math.sin(a) * d1); g.stroke();
    }
    return colorTex(c);
  })();

  // Manqo
  const mangoTex = (() => {
    const S = 256, c = mkCanvas(S), g = c.getContext('2d');
    g.fillStyle = '#ffa41b'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 400; i++) { g.strokeStyle = `rgba(255,${190 + rnd() * 50},90,${0.05 + rnd() * 0.1})`; g.lineWidth = 1 + rnd() * 2; const x = rnd() * S; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (rnd() - 0.5) * 30, S); g.stroke(); }
    return colorTex(c);
  })();

  // Alma qabığı
  const appleTex = (() => {
    const W = 512, Hh = 256, c = mkCanvas(W, Hh), g = c.getContext('2d');
    g.fillStyle = '#b5121b'; g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 500; i++) { const x = rnd() * W; g.strokeStyle = rnd() < 0.3 ? `rgba(255,200,60,${0.1 + rnd() * 0.15})` : `rgba(120,0,10,${0.1 + rnd() * 0.2})`; g.lineWidth = 2 + rnd() * 5; g.beginPath(); g.moveTo(x, Hh); g.lineTo(x + (rnd() - 0.5) * 20, rnd() * Hh * 0.6); g.stroke(); }
    for (let i = 0; i < 300; i++) blob(g, rnd() * W, rnd() * Hh, 1.2, 1.2, 'rgba(255,230,160,.5)');
    return colorTex(c);
  })();

  // Yarpaq (alfa maskalı, damarlı)
  const leafTex = (() => {
    const W = 256, Hh = 512, c = mkCanvas(W, Hh), g = c.getContext('2d');
    g.beginPath(); g.moveTo(W / 2, Hh);
    const pts = 18;
    for (let i = 0; i <= pts; i++) { const t = i / pts, y = Hh - t * Hh, w = Math.sin(Math.PI * Math.pow(t, 0.8)) * W * 0.46 * (i % 2 ? 0.93 : 1); g.lineTo(W / 2 + w, y); }
    for (let i = pts; i >= 0; i--) { const t = i / pts, y = Hh - t * Hh, w = Math.sin(Math.PI * Math.pow(t, 0.8)) * W * 0.46 * (i % 2 ? 0.93 : 1); g.lineTo(W / 2 - w, y); }
    g.closePath();
    const gr = g.createLinearGradient(0, Hh, W, 0);
    gr.addColorStop(0, '#2f6e1f'); gr.addColorStop(0.6, '#4e9a2c'); gr.addColorStop(1, '#3a7d22');
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    g.strokeStyle = 'rgba(200,240,150,.45)'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2, Hh); g.lineTo(W / 2, 10); g.stroke();
    g.lineWidth = 2;
    for (let i = 1; i < 9; i++) { const y = Hh - (i / 9) * Hh; g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + 40, y - 30, W - 20, y - 60); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 - 40, y - 30, 20, y - 60); g.stroke(); }
    g.restore();
    return colorTex(c);
  })();

  // Kahı/yaşıllıq yatağı
  const greensTex = (() => {
    const S = 512, c = mkCanvas(S), g = c.getContext('2d');
    g.fillStyle = '#1f3d17'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1600; i++) blob(g, rnd() * S, rnd() * S, 4 + rnd() * 14, 3 + rnd() * 8, `hsla(${95 + rnd() * 25},${30 + rnd() * 25}%,${14 + rnd() * 20}%,.85)`, rnd() * 3);
    return colorTex(c, [4, 2]);
  })();

  // Kağız qırışları, hörmə, kölgə
  const crinkleN = (() => {
    const S = 256, c = mkCanvas(S), g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 120; i++) { g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.18)'; g.lineWidth = 2 + rnd() * 6; g.beginPath(); const x = rnd() * S, y = rnd() * S; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 120, y + (rnd() - 0.5) * 30); g.stroke(); }
    return normalTex(c, 1.2, [3, 2]);
  })();
  const weave = (() => {
    const S = 256, c = mkCanvas(S), g = c.getContext('2d'), hc = mkCanvas(S), hg = hc.getContext('2d');
    g.fillStyle = '#5e3714'; g.fillRect(0, 0, S, S); hg.fillStyle = '#000'; hg.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 16) for (let x = 0; x < S; x += 32) {
      const o = (y / 16) % 2 ? 16 : 0, X = (x + o) % S;
      const gr = g.createLinearGradient(0, y, 0, y + 14); gr.addColorStop(0, '#c08a50'); gr.addColorStop(0.5, '#a0703c'); gr.addColorStop(1, '#6f4520');
      g.fillStyle = gr; g.fillRect(X + 1, y + 1, 28, 13);
      const hgr = hg.createLinearGradient(X, 0, X + 30, 0); hgr.addColorStop(0, '#444'); hgr.addColorStop(0.5, '#fff'); hgr.addColorStop(1, '#444');
      hg.fillStyle = hgr; hg.fillRect(X + 1, y + 1, 28, 13);
    }
    return { map: colorTex(c, [6, 2]), normalMap: normalTex(hc, 2.5, [6, 2]) };
  })();
  const shadowTex = (() => {
    const S = 128, c = mkCanvas(S), g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(70,40,20,.38)'); gr.addColorStop(1, 'rgba(70,40,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(c);
  })();

  // ---------- Materiallar ----------
  const P = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.5, ...o });
  const M = {
    strawberry: P({ ...strawberryTex, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.28 }),
    sepal: P({ color: 0x3d7a24, roughness: 0.6, side: THREE.DoubleSide, sheen: 0.4, sheenColor: 0x9fcf7a }),
    stem: P({ color: 0x5b6a2a, roughness: 0.8 }),
    woodStem: P({ color: 0x5e3d1e, roughness: 0.9 }),
    kiwiFace: P({ map: kiwiTex, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }),
    kiwiSide: P({ color: 0x6e5130, roughness: 1, sheen: 1, sheenColor: 0xb08a5a, sheenRoughness: 0.8 }),
    orangeFace: P({ map: orangeTex, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }),
    orangeSide: P({ color: 0xee7d00, roughness: 0.55, normalMap: crinkleN, normalScale: new THREE.Vector2(0.3, 0.3) }),
    lemonSide: P({ color: 0xf2cf1c, roughness: 0.55 }),
    bananaFace: P({ map: bananaTex, roughness: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
    bananaSide: P({ color: 0xf1e2a4, roughness: 0.6 }),
    pineapple: P({ map: pineappleTex, roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.2 }),
    mango: P({ map: mangoTex, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
    apple: P({ map: appleTex, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    leaf: P({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55, sheen: 0.5, sheenColor: 0xc8f0a0 }),
    greens: P({ map: greensTex, roughness: 0.85 }),
  };
  pineappleTex.repeat.set(1 / 0.62, 1 / 0.62);
  pineappleTex.offset.set(0.5, 0.5);
  M.drop = P({ color: 0xffffff, transparent: true, opacity: 0.32, roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 3, specularIntensity: 1 });
  // Çiyələyin rəng çalarları (hər biri bir az fərqli)
  M.strawberryV = [0xffffff, 0xffe2e2, 0xf2d0d0, 0xfff4ee].map((c) => { const m = M.strawberry.clone(); m.color.set(c); return m; });
  const cache = new Map();
  const tinted = (hex, kind) => {
    const key = hex + kind;
    if (cache.has(key)) return cache.get(key);
    const c = new THREE.Color(hex);
    const m = kind === 'grape' ? P({ color: c, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.3, sheen: 0.7, sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.6), sheenRoughness: 0.5 })
      : kind === 'blueberry' ? P({ color: c, roughness: 0.75, sheen: 1, sheenColor: 0x9fb2d8, sheenRoughness: 0.4 })
      : kind === 'cherry' ? P({ color: c, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 })
      : P({ color: c, roughness: 0.35, clearcoat: 0.6 });
    cache.set(key, m);
    return m;
  };

  // ---------- Həndəsələr ----------
  function strawberryProfile(t) {
    if (t < 0.06) return [0.19 * (t / 0.06), -0.01 + 0.012 * (t / 0.06)];
    const u = (t - 0.06) / 0.94;
    return [0.235 * Math.pow(Math.sin(Math.PI * (0.2 + 0.8 * u)), 0.62) * (1 - 0.28 * u) + 0.012 * Math.sin(u * 40) * u * (1 - u), u * 0.66];
  }
  // Səthə su damcıları əlavə et
  function addDrops(group, n, pointFn, r) {
    for (let i = 0; i < n; i++) {
      const [pos, nrm] = pointFn();
      const d = new THREE.Mesh(G.drop, M.drop);
      const s = 0.011 + r() * 0.012;
      d.scale.set(s, s * 0.6, s);
      d.position.copy(pos).addScaledVector(nrm, s * 0.3);
      d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
      group.add(d);
    }
  }
  const lathe = (fn, n = 28, seg = 40) => new THREE.LatheGeometry(Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const [x, y] = fn(t); return new THREE.Vector2(Math.max(x, 0.0001), y); }), seg);
  const G = {
    sphere: new THREE.SphereGeometry(1, 32, 24),
    drop: new THREE.SphereGeometry(1, 12, 8),
    strawberry: lathe(strawberryProfile),
    cherry: lathe((t) => { const a = t * Math.PI; return [Math.sin(a) * 0.13 * (1 + 0.05 * Math.sin(a * 2)), -Math.cos(a) * 0.12 + (t > 0.92 ? -0.03 * (t - 0.92) / 0.08 : 0)]; }),
    apple: lathe((t) => { const a = t * Math.PI; return [Math.sin(a) * 0.28 * (1 - 0.12 * t), -Math.cos(a) * 0.22 + 0.22 - (t > 0.88 ? 0.06 * (t - 0.88) / 0.12 : 0) + (t < 0.1 ? 0.03 * (0.1 - t) / 0.1 : 0)]; }),
    slice: new THREE.CylinderGeometry(1, 1, 1, 48),
    halfSlice: new THREE.CylinderGeometry(1, 1, 1, 32, 1, false, 0, Math.PI),
    cube: (() => { const g = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6); const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = v.clone().clampScalar(-0.38, 0.38); const d = v.clone().sub(c); if (d.length() > 0) v.copy(c).add(d.setLength(0.12)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; })(),
    tube: (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 12, r, 6),
    sepal: (() => {
      const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.08, 0.035, 0.2, 0); s.quadraticCurveTo(0.08, -0.035, 0, 0);
      const g = new THREE.ShapeGeometry(s, 10); g.rotateX(Math.PI / 2);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, -0.012 + 2.6 * x * x); }
      g.computeVertexNormals(); return g;
    })(),
    leaf: (() => {
      const g = new THREE.PlaneGeometry(0.24, 0.48, 4, 10); g.translate(0, 0.24, 0);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.45 * y * y + 0.9 * x * x + 0.012 * Math.sin(y * 40) * Math.abs(x) * 8); }
      g.computeVertexNormals(); return g;
    })(),
    flower: (() => {
      const sh = new THREE.Shape(), Pn = 8, ro = 0.3, ri = 0.15;
      for (let i = 0; i <= Pn * 20; i++) { const a = (i / (Pn * 20)) * Math.PI * 2, r = ri + (ro - ri) * Math.pow(Math.abs(Math.cos((a * Pn) / 2)), 0.5); const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 3, curveSegments: 4 });
      g.rotateX(-Math.PI / 2); return g;
    })(),
  };

  // ---------- Meyvə qurucuları (yuxarı = buketdən çölə) ----------
  const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; };
  // Modeli ölçü cədvəlinə gətirir: body = meyvənin əsas gövdəsi, node = miqyaslanan qrup
  function sized(node, body, shape) {
    body.geometry.computeBoundingBox();
    const b = body.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(body.scale);
    for (let o = body.parent; o && o !== node; o = o.parent) b.multiply(o.scale);
    const size = SIZES[shape] || SIZES.generic;
    const k = (size.d * CM) / Math.max(Math.abs(b.x), Math.abs(b.z));
    node.scale.multiply(new THREE.Vector3(k, (size.h * CM) / Math.abs(b.y), k));
  }
  const builders = {
    strawberry: (_, r, shape = 'strawberry') => {
      const inner = new THREE.Group();
      inner.add(mesh(G.strawberry, M.strawberryV[Math.floor(r() * M.strawberryV.length)]));
      addDrops(inner, Math.floor(r() * r() * 3), () => {
        const t = 0.25 + r() * 0.65, a = r() * Math.PI * 2, [rad, y] = strawberryProfile(t);
        return [new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad), new THREE.Vector3(Math.cos(a), 0.35, Math.sin(a)).normalize()];
      }, r);
      const cal = mesh(G.calyx[Math.floor(r() * G.calyx.length)], M.sepal);
      cal.rotation.y = r() * Math.PI * 2;
      inner.add(cal);
      const st = mesh(G.tube([[0, -0.01, 0], [0.01, -0.06, 0.01], [0.03, -0.1, 0]], 0.012), M.stem);
      inner.add(st);
      // yan tərəfə əyilmiş: həm qırmızı gövdə, həm yaşıl yarpaqlar görünsün
      const tilt = new THREE.Group();
      tilt.add(inner);
      inner.rotation.x = 0.5; // hamısı eyni bucaqla çölə əyilir — səliqəli cərgələr
      inner.position.y = SIZES[shape].h * CM * 0.25;
      if (shape === 'strawberry') sized(inner, inner.children[0], shape);
      return tilt;
    },
    grape: (c, r) => {
      const g = new THREE.Group();
      const base = new THREE.Color(c || '#6a2c91');
      const pts = [[0, 0.34, 0], [0.1, 0.25, 0.05], [-0.1, 0.25, 0.04], [0.01, 0.25, -0.1], [0.06, 0.15, 0.09], [-0.08, 0.15, -0.06], [0.09, 0.13, -0.07], [-0.06, 0.14, 0.08], [0, 0.05, 0]];
      pts.forEach(([x, y, z], i) => {
        const col = base.clone().offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, (r() - 0.5) * 0.08);
        const s = mesh(G.sphere, tinted('#' + col.getHexString(), 'grape'));
        s.scale.set(0.078, 0.092, 0.078); s.position.set(x, y, z); s.rotation.set(r(), r(), r());
        g.add(s);
        if (r() < 0.3) addDrops(g, 1, () => { const nrm = new THREE.Vector3(r() - 0.5, 0.6, r() - 0.5).normalize(); return [new THREE.Vector3(x, y, z).addScaledVector(nrm, 0.085), nrm]; }, r);
      });
      g.add(mesh(G.tube([[0, 0.42, 0], [0.02, 0.32, 0], [0, 0.18, 0]], 0.008), M.woodStem));
      sized(g, g.children[0], 'grape');
      return g;
    },
    blueberry: (c, r) => {
      const g = new THREE.Group();
      [[0, 0.17, 0], [0.1, 0.09, 0.04], [-0.09, 0.09, 0.06], [0.01, 0.08, -0.1]].forEach(([x, y, z]) => {
        const b = new THREE.Group();
        const s = mesh(G.sphere, tinted(c || '#2c3a6b', 'blueberry')); s.scale.set(0.075, 0.066, 0.075); b.add(s);
        const crown = mesh(new THREE.TorusGeometry(0.022, 0.008, 6, 10), tinted('#1b2140', 'x')); crown.rotation.x = Math.PI / 2; crown.position.y = 0.062; b.add(crown);
        b.position.set(x, y, z); b.rotation.y = r() * 6;
        g.add(b);
      });
      sized(g, g.children[0].children[0], 'blueberry');
      return g;
    },
    cherry: (c, r) => {
      const g = new THREE.Group();
      [[-0.105, 0.11], [0.105, 0.11]].forEach(([x, y]) => {
        const s = mesh(G.cherry, tinted(c || '#6d0010', 'cherry')); s.position.set(x, y, 0); s.rotation.z = x * 1.5; g.add(s);
        if (r() < 0.5) addDrops(g, 1, () => { const nrm = new THREE.Vector3(x * 4, 0.5, 0.6).normalize(); return [new THREE.Vector3(x, y, 0).addScaledVector(nrm, 0.125), nrm]; }, r);
        g.add(mesh(G.tube([[x, y + 0.11, 0], [x * 0.5, y + 0.3, 0.03], [0.01, 0.47, 0]], 0.009), M.stem));
      });
      sized(g, g.children[0], 'cherry');
      return g;
    },
    apple: (_, r) => {
      const g = new THREE.Group();
      g.add(mesh(G.apple, M.apple));
      const st = mesh(G.tube([[0, 0.38, 0], [0.01, 0.45, 0], [0.03, 0.5, 0]], 0.012), M.woodStem); g.add(st);
      const lf = mesh(G.leaf, M.leaf); lf.position.set(0.02, 0.45, 0); lf.rotation.set(0.3, r() * 6, -1.1); lf.scale.setScalar(0.35); g.add(lf);
      sized(g, g.children[0], 'apple');
      return g;
    },
    kiwi: () => slice('kiwi', M.kiwiSide, M.kiwiFace, 0.25),
    orange: () => slice('orange', M.orangeSide, M.orangeFace, 1.05),
    lemon: () => slice('lemon', M.lemonSide, M.orangeFace, 1.0),
    banana: () => slice('banana', M.bananaSide, M.bananaFace, 0.35),
    pineapple: (_, r) => {
      const g = new THREE.Group();
      const f = mesh(G.flower, M.pineapple); f.position.y = 0.03; g.add(f);
      const cv = r();
      const b = mesh(G.sphere, cv < 0.5 ? tinted('#24122b', 'grape') : cv < 0.8 ? tinted('#8e3b46', 'grape') : tinted('#7a0016', 'cherry'));
      b.scale.set(0.07, 0.075, 0.07); b.position.y = 0.16; g.add(b);
      sized(g, f, 'pineapple');
      return g;
    },
    pineappleChunk: () => block('pineappleChunk', M.pineapple),
    mango: () => block('mango', M.mango),
    generic: (c) => block('generic', tinted(c || '#e63946', 'x'), G.sphere),
  };
  function block(shape, matl, geo = G.cube) {
    const g = new THREE.Group(), m = mesh(geo, matl);
    g.add(m);
    sized(g, m, shape);
    m.position.y = 0.5 * (geo === G.cube ? 1 : 2);
    return g;
  }
  // Dilim: yarıya qədər buketə batmış, bucaq altında
  function slice(shape, side, face, tiltBase) {
    const g = new THREE.Group();
    const m = mesh(G.slice, [side, face, face]);
    g.add(m);
    sized(g, m, shape);
    g.rotation.x = tiltBase;
    const wrap = new THREE.Group();
    wrap.add(g);
    wrap.position.y = 0.05 + (1 - Math.min(tiltBase, 1)) * 0.03;
    return wrap;
  }

  // Forma və bir ədədin təxmini çəkisi (qram)
  const SHAPES = { strawberry: 25, grape: 60, blueberry: 20, cherry: 25, apple: 120, kiwi: 30, orange: 45, lemon: 40, banana: 20, pineapple: 40, pineappleChunk: 45, mango: 50, generic: 60 };
  const EMOJI = { '🍓': 'strawberry', '🍇': 'grape', '🫐': 'blueberry', '🍒': 'cherry', '🍎': 'apple', '🍏': 'apple', '🍐': 'apple', '🍑': 'apple', '🥝': 'kiwi', '🍊': 'orange', '🍋': 'lemon', '🍌': 'banana', '🍍': 'pineapple', '🥭': 'mango' };
  const NAMES = [[/çiyələk|qulupnay|strawberry/i, 'strawberry'], [/üzüm|grape/i, 'grape'], [/göyəm|qaragilə|blueberr/i, 'blueberry'], [/gilas|albalı|cherry/i, 'cherry'], [/alma|armud|şaftalı|apple/i, 'apple'], [/kivi|kiwi/i, 'kiwi'], [/portağal|mandarin|orange/i, 'orange'], [/limon|lemon|laym/i, 'lemon'], [/banan/i, 'banana'], [/ananas/i, 'pineapple'], [/manqo|mango/i, 'mango']];
  function shapeOf(f) {
    if (f.shape && f.shape !== 'auto' && builders[f.shape]) return f.shape;
    const e = [...(f.emoji || '')].find((ch) => EMOJI[ch]);
    if (e) return EMOJI[e];
    const n = NAMES.find(([re]) => re.test(f.name || ''));
    return n ? n[1] : 'generic';
  }

  // ---------- Şokoladlı çiyələk ----------
  M.choc = P({ color: 0x3a1c0d, roughness: 0.26, clearcoat: 0.9, clearcoatRoughness: 0.18 });
  M.whiteChoc = P({ color: 0xf4e8d2, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  M.pinkChoc = P({ color: 0xf2a7bf, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  G.chocoDip = lathe((s) => { const [x, y] = strawberryProfile(0.4 + 0.6 * s); return [x * 1.06 + 0.005, y + 0.004]; }, 24, 40);
  G.drizzle = (() => {
    const pts = [];
    for (let k = 0; k <= 26; k++) {
      const a = k * 0.62, t = k % 2 ? 0.48 : 0.82;
      const [x, y] = strawberryProfile(t);
      const rr = x * 1.06 + 0.011;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, y + 0.004, Math.sin(a) * rr));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.0065, 6);
  })();
  builders.chocoStrawberry = (_, r) => {
    const tilt = builders.strawberry(_, r, 'chocoStrawberry');
    const inner = tilt.children[0];
    const v = r();
    const coat = v < 0.62 ? M.choc : v < 0.85 ? M.whiteChoc : M.pinkChoc;
    const dip = mesh(G.chocoDip, coat);
    const dz = mesh(G.drizzle, coat === M.choc ? M.whiteChoc : M.choc);
    dz.rotation.y = r() * 6;
    inner.add(dip, dz);
    // en şokolad örtüyünə, uzunluq bütün giləyə görə
    G.chocoDip.computeBoundingBox(); G.strawberry.computeBoundingBox();
    const k = (SIZES.chocoStrawberry.d * CM) / (G.chocoDip.boundingBox.max.x * 2);
    inner.scale.set(k, (SIZES.chocoStrawberry.h * CM) / (G.strawberry.boundingBox.max.y - G.strawberry.boundingBox.min.y), k);
    return tilt;
  };
  SHAPES.chocoStrawberry = 30;
  NAMES.unshift([/şokolad|sokolad|chocolate|choco/i, 'chocoStrawberry']);

  // =========== Fruit Decor üslubu: yeni meyvələr və kəsimlər ===========
  // Bir neçə həndəsəni bir mesh-ə birləşdir (az draw call)
  function mergeGeos(list) {
    const pos = [], nrm = [], uv = [], idx = [];
    let off = 0;
    for (const [geo, m] of list) {
      const g = geo.clone().applyMatrix4(m);
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nrm.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
      if (g.index) for (let j = 0; j < g.index.count; j++) idx.push(g.index.getX(j) + off);
      else for (let j = 0; j < p.count; j++) idx.push(j + off);
      off += p.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setIndex(idx);
    return out;
  }
  const mat4 = (pos = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...sc));
  G.calyx = [8, 9, 10].map((n) => mergeGeos(Array.from({ length: n }, (_, i) => { const sc = 0.85 + rnd() * 0.35; return [G.sepal, mat4([0, 0, 0], [0, (i / n) * Math.PI * 2 + rnd() * 0.3, 0], [sc, sc, sc])]; })));

  // Teksturalar
  const tex = (w, h, fn, rep) => { const c = mkCanvas(w, h), g = c.getContext('2d'); fn(g, w, h); return colorTex(c, rep); };
  const speckle = (base, dots, n) => tex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) blob(g, rnd() * w, rnd() * h, 0.8 + rnd() * 1.8, 0.8 + rnd() * 1.8, dots[i % dots.length]); });
  const gradTex = (stops, n, blushCol) => tex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([t, c]) => gr.addColorStop(t, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) blob(g, rnd() * w, rnd() * h * 0.7, 10 + rnd() * 30, 6 + rnd() * 20, blushCol); });
  const peelN = (() => { const S = 256, c = mkCanvas(S), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S); for (let i = 0; i < 2200; i++) blob(g, rnd() * S, rnd() * S, 1.2 + rnd() * 2, 1.2 + rnd() * 2, rnd() < 0.5 ? 'rgba(30,30,30,.35)' : 'rgba(230,230,230,.3)'); return normalTex(c, 1.6, [2, 1]); })();
  const skinStreaks = (base, light, dark) => tex(512, 256, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); for (let i = 0; i < 450; i++) { const x = rnd() * W; g.strokeStyle = rnd() < 0.4 ? light.replace('A', 0.1 + rnd() * 0.15) : dark.replace('A', 0.1 + rnd() * 0.18); g.lineWidth = 2 + rnd() * 5; g.beginPath(); g.moveTo(x, H); g.lineTo(x + (rnd() - 0.5) * 20, rnd() * H * 0.6); g.stroke(); } for (let i = 0; i < 300; i++) blob(g, rnd() * W, rnd() * H, 1.2, 1.2, 'rgba(255,240,200,.45)'); });
  const V2 = (a) => new THREE.Vector2(a, a);
  M.mandarin = P({ map: speckle('#f2860f', ['rgba(255,190,80,.5)', 'rgba(190,80,0,.35)'], 900), normalMap: peelN, normalScale: V2(0.55), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.35 });
  M.lime = P({ map: speckle('#83ad2b', ['rgba(215,225,90,.45)', 'rgba(60,100,15,.4)'], 900), normalMap: peelN, normalScale: V2(0.55), roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.35 });
  M.feijoa = P({ map: speckle('#4a6a28', ['rgba(150,180,95,.5)', 'rgba(25,45,12,.55)'], 1500), roughness: 0.72, sheen: 0.4, sheenColor: 0x9ab87a });
  M.pomegranate = P({ map: gradTex([[0, '#6e0f1c'], [0.5, '#a3192c'], [1, '#c4553c']], 40, 'rgba(230,170,90,.22)'), normalMap: peelN, normalScale: V2(0.2), roughness: 0.34, clearcoat: 0.6 });
  M.pomCrown = P({ color: 0x6e1a1a, roughness: 0.7, side: THREE.DoubleSide });
  M.plum = P({ color: 0x3b1d4a, roughness: 0.55, sheen: 1, sheenColor: 0x9a86b8, sheenRoughness: 0.45 });
  M.apricot = P({ map: gradTex([[0, '#d9481c'], [0.45, '#f08a2c'], [1, '#f6c45a']], 30, 'rgba(210,60,30,.22)'), roughness: 0.6, sheen: 0.8, sheenColor: 0xffd9b0, sheenRoughness: 0.6 });
  M.greenPlum = P({ map: speckle('#a2c83e', ['rgba(215,240,130,.45)', 'rgba(110,150,30,.3)'], 300), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1 });
  M.appleRed = P({ map: skinStreaks('#b5121b', 'rgba(255,200,60,A)', 'rgba(110,0,10,A)'), roughness: 0.32, clearcoat: 0.85, clearcoatRoughness: 0.15 });
  M.appleGreen = P({ map: skinStreaks('#8fc23a', 'rgba(235,245,130,A)', 'rgba(60,120,20,A)'), roughness: 0.32, clearcoat: 0.85, clearcoatRoughness: 0.15 });
  M.appleFlesh = P({ color: 0xf8efcf, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
  M.orangeFlesh = P({ map: tex(128, 128, (g, w, h) => { g.fillStyle = '#ff9a1a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) blob(g, rnd() * w, rnd() * h, 6 + rnd() * 6, 1.5 + rnd() * 1.5, `rgba(255,${150 + rnd() * 80},${rnd() * 50},.5)`, rnd() * 0.6 - 0.3); }), roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12, side: THREE.DoubleSide });
  M.kiwiInner = P({ color: 0x86be35, roughness: 0.3, clearcoat: 0.8, side: THREE.BackSide });
  M.navel = P({ color: 0x5a5a20, roughness: 0.8 });

  // Həndəsələr
  const LUNE = 0.38;
  G.luneSkin = new THREE.SphereGeometry(1, 10, 20, Math.PI / 2 - LUNE, LUNE * 2, 0, Math.PI);
  G.luneFace = new THREE.CircleGeometry(1, 20, -Math.PI / 2, Math.PI);
  G.hemiLow = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  G.disc = new THREE.CircleGeometry(1, 36);
  const teeth = (seg, up, down, rTop = 1, rBot = 1) => { const g = new THREE.CylinderGeometry(rTop, rBot, 1, seg, 1, true); const p = g.attributes.position; for (let i = 0; i <= seg; i++) p.setY(i, 0.5 + (i % 2 ? -down : up)); g.computeVertexNormals(); return g; };
  G.kiwiWall = teeth(28, 0.42, 0.05);
  G.pomCrown = teeth(12, 0.6, 0, 1, 0.75);

  // Dilim "ləçək": uzun ox +y (çölə), qabıq +z tərəfdə
  function wedge(shape, skin, flesh) {
    const inner = new THREE.Group();
    inner.add(mesh(G.luneSkin, skin));
    [Math.PI / 2 - LUNE, Math.PI / 2 + LUNE].forEach((e) => { const f = mesh(G.luneFace, flesh); f.rotation.y = e - Math.PI; inner.add(f); });
    const len = (SIZES[shape].h * CM) / 2;
    inner.scale.set((SIZES[shape].d * CM) / (2 * Math.sin(LUNE)), len, SIZES[shape].d * CM);
    inner.position.y = len * 1.1;
    const g = new THREE.Group();
    g.add(inner);
    return g;
  }
  function ball(shape, mat, rx, ry, r, navel = true) {
    const g = new THREE.Group();
    const m = mesh(G.sphere, mat);
    m.scale.set(rx, ry, rx); m.position.y = ry * 0.85; m.rotation.y = r() * 6;
    g.add(m);
    if (navel) { const n = mesh(G.drop, M.navel); n.scale.set(rx * 0.12, rx * 0.06, rx * 0.12); n.position.y = ry * 1.84; g.add(n); }
    sized(g, m, shape);
    return g;
  }
  const isGreen = (c) => { const k = new THREE.Color(c || '#c1121f'); return k.g > k.r; };
  Object.assign(builders, {
    appleWedge: (c) => wedge('appleWedge', isGreen(c) ? M.appleGreen : M.appleRed, M.appleFlesh),
    orangeWedge: () => wedge('orangeWedge', M.orangeSide, M.orangeFlesh),
    mandarin: (_, r) => ball('mandarin', M.mandarin, 0.17, 0.145, r),
    lime: (_, r) => ball('lime', M.lime, 0.16, 0.14, r),
    greenPlum: (_, r) => { const g = ball('greenPlum', M.greenPlum, 0.095, 0.105, r, false); if (r() < 0.3) addDrops(g, 1, () => { const n = new THREE.Vector3(r() - 0.5, 0.8, r() - 0.5).normalize(); return [new THREE.Vector3(0, 0.09, 0).addScaledVector(n, 0.1), n]; }, r); return g; },
    grapeBerry: (c, r) => ball('grapeBerry', tinted(c || '#9b3b4a', 'grape'), 0.075, 0.085, r, false),
    plum: (_, r) => { const g = ball('plum', M.plum, 0.13, 0.14, r, false); g.add(mesh(G.tube([[0, 0.23, 0], [0.01, 0.28, 0], [0.03, 0.31, 0]], 0.008), M.woodStem)); return g; },
    apricot: (_, r) => ball('apricot', M.apricot, 0.135, 0.13, r),
    feijoa: (_, r) => { const g = ball('feijoa', M.feijoa, 0.095, 0.145, r, false); const cr = mesh(G.pomCrown, M.pomCrown); cr.scale.set(0.03, 0.03, 0.03); cr.position.y = 0.25; g.add(cr); return g; },
    pomegranate: (_, r) => { const g = ball('pomegranate', M.pomegranate, 0.25, 0.23, r, false); const cr = mesh(G.pomCrown, M.pomCrown); cr.scale.set(0.06, 0.08, 0.06); cr.position.y = 0.42; g.add(cr); return g; },
    mandarinHalf: (_, r) => {
      const g = new THREE.Group(), rad = 0.16;
      const peel = mesh(G.hemiLow, M.mandarin); peel.scale.set(rad, rad * 0.85, rad);
      const face = mesh(G.disc, M.orangeFace); face.rotation.x = -Math.PI / 2; face.scale.setScalar(rad * 0.98); face.position.y = 0.002;
      g.add(peel, face); g.position.y = 0.08;
      sized(g, peel, 'mandarinHalf');
      const w = new THREE.Group(); w.add(g);
      return w;
    },
    kiwiCrown: (_, r) => {
      const g = new THREE.Group(), rad = 0.12;
      const bot = mesh(G.hemiLow, M.kiwiSide); bot.scale.set(rad, rad * 0.9, rad);
      const wo = mesh(G.kiwiWall, M.kiwiSide), wi = mesh(G.kiwiWall, M.kiwiInner);
      [wo, wi].forEach((w) => { w.scale.set(rad, 0.1, rad); w.position.y = 0.05; });
      const face = mesh(G.disc, M.kiwiFace); face.rotation.x = -Math.PI / 2; face.scale.setScalar(rad * 0.97); face.position.y = 0.09;
      g.add(bot, wo, wi, face); g.position.y = 0.1;
      sized(g, bot, 'kiwiCrown');
      const w = new THREE.Group(); w.add(g);
      return w;
    },
  });
  Object.assign(SHAPES, { appleWedge: 25, orangeWedge: 25, mandarin: 80, lime: 70, greenPlum: 15, grapeBerry: 8, plum: 40, apricot: 40, feijoa: 40, pomegranate: 250, mandarinHalf: 40, kiwiCrown: 45 });
  NAMES.unshift(
    [/alma dilim|apple wedge/i, 'appleWedge'], [/portağal dilim|orange wedge/i, 'orangeWedge'],
    [/mandarin \(yarım\)|yarım mandarin|mandarin yarım/i, 'mandarinHalf'], [/yaşıl mandarin|laym|lime/i, 'lime'], [/mandarin/i, 'mandarin'],
    [/feyxoa|feijoa|feyhoa/i, 'feijoa'], [/(^|\s)nar(\s|$)|pomegran/i, 'pomegranate'], [/alça|alca|green plum/i, 'greenPlum'],
    [/gavalı|gavali|plum/i, 'plum'], [/ərik|şaftalı|nektarin|apricot|peach/i, 'apricot'], [/kivi.*tac|kiwi crown/i, 'kiwiCrown'],
    [/üzüm|grape/i, 'grapeBerry'],
  );

  // Bəzəklər: gipsofila, qırmızı giləmeyvə, kahı halqası
  M.gyps = P({ color: 0xfbfaf3, roughness: 0.8, sheen: 0.5, sheenColor: 0xffffff });
  M.redBerry = P({ color: 0xb8121e, roughness: 0.3, clearcoat: 0.8 });
  M.lettuce = P({ color: 0x8fc43a, roughness: 0.5, normalMap: crinkleN, normalScale: V2(0.9), side: THREE.DoubleSide, sheen: 0.4, sheenColor: 0xd8f5a0 });
  G.tiny = new THREE.SphereGeometry(1, 7, 5);
  const tuftGeo = (n, sz, spread) => mergeGeos(Array.from({ length: n }, () => { const a = rnd() * 6.28, d = rnd() * spread, s = sz * (0.7 + rnd() * 0.6); return [G.tiny, mat4([Math.cos(a) * d, rnd() * spread * 0.6, Math.sin(a) * d], [0, 0, 0], [s, s, s])]; }));
  G.gyps = [0, 1, 2].map(() => tuftGeo(14, 0.016, 0.07));
  G.berries = [0, 1].map(() => tuftGeo(9, 0.013, 0.05));
  G.lettuce = (() => {
    const g = new THREE.TorusGeometry(1, 0.17, 10, 140);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(y, x), rr = Math.hypot(x, y), out = rr > 1 ? 1 : 0.25;
      const k = 1 + (Math.sin(a * 23) * 0.05 + Math.sin(a * 41) * 0.03) * out;
      p.setXYZ(i, x * k, y * k, z + Math.sin(a * 31) * 0.05 * out);
    }
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  })();
  function makeDecor(kind) {
    const g = new THREE.Group();
    const lr = mulberry32(kind.length * 31);
    const one = (geo, m, polar, th, rad) => { const n = new THREE.Vector3(Math.sin(polar) * Math.cos(th), Math.cos(polar), Math.sin(polar) * Math.sin(th)); const o = mesh(geo, m); o.position.copy(n).multiplyScalar(rad); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); g.add(o); };
    // sağ yarıda yerləşdir, sola güzgülə
    const put = (geo, m, polar, th, rad) => { const t = (th % Math.PI) - Math.PI / 2; one(geo, m, polar, t, rad); one(geo, m, polar, Math.PI - t, rad); };
    if (kind === 'gypsophila') {
      for (let i = 0; i < 10; i++) put(G.gyps[i % 3], M.gyps, 1.35 + lr() * 0.25, ((i + 0.5) / 10) * Math.PI + (lr() - 0.5) * 0.2, 1.08);
      for (let i = 0; i < 4; i++) put(G.gyps[i % 3], M.gyps, 0.4 + lr() * 0.9, lr() * Math.PI, 1.12);
    } else if (kind === 'redberries') {
      for (let i = 0; i < 8; i++) put(G.berries[i % 2], M.redBerry, lr() * 1.3, lr() * Math.PI, 1.14);
    }
    return g;
  }

  G.dome = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  // az meyvəli qabda günbəz əvəzinə büzməli kahı yatağı
  G.bed = (() => {
    const g = G.dome.clone();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x), r = Math.hypot(x, z);
      const wave = Math.sin(a * 9) * Math.sin(r * 11) * 0.6 + Math.sin(a * 17 + r * 5) * 0.4;
      p.setXYZ(i, x * (1 + 0.04 * wave * r), y + 0.45 * wave * r, z * (1 + 0.04 * wave * r));
    }
    g.computeVertexNormals();
    return g;
  })();
  // seyrək iri meyvəli kağız buketdə günbəzin yanlarını örtən büzməli nazik kağız (üst-üstə düşən radius dəyişmir)
  G.tissue = (() => {
    const g = G.dome.clone();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + (0.07 * Math.sin(a * 11) + 0.04 * Math.sin(a * 19 + y * 9)) * (1 - y * y);
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    return g;
  })();
  function makeLeaves() {
    const leaves = new THREE.Group();
    const lr = mulberry32(5);
    const N = 56;
    for (let i = 0; i < N / 2; i++) {
      // yalnız günbəzin ətəyində yaxalıq: meyvələrin arasından yarpaq görünmür
      const cosP = -0.14 - lr() * 0.08;
      const sinP = Math.sqrt(1 - cosP * cosP), th = ((i + 0.5) / (N / 2)) * Math.PI - Math.PI / 2;
      const nrm = new THREE.Vector3(sinP * Math.cos(th), cosP, sinP * Math.sin(th));
      const l = mesh(G.leaf, M.leaf);
      l.position.copy(nrm).multiplyScalar(0.8);
      l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
      l.rotateY(lr() * Math.PI * 2);
      l.rotateX(0.2 + lr() * 0.3);
      l.scale.setScalar(0.36 + lr() * 0.14);
      l.userData.q0 = l.quaternion.clone();
      l.userData.ph = lr() * Math.PI * 2;
      const mirrored = mesh(G.leaf, M.leaf);
      mirrored.position.set(-l.position.x, l.position.y, l.position.z);
      mirrored.quaternion.set(l.quaternion.x, -l.quaternion.y, -l.quaternion.z, l.quaternion.w);
      mirrored.scale.copy(l.scale);
      mirrored.userData = { q0: mirrored.quaternion.clone(), ph: l.userData.ph };
      leaves.add(l, mirrored);
    }
    return leaves;
  }
  M.blob = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

  // ---------- Qablaşdırma ----------
  function ruffledCone(rTop, rBot, h, matl, ruffle, twist = 0) {
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, 96, 10, true);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x) + twist;
      const t = (y + h / 2) / h;
      const k = 1 + (Math.sin(a * 7) * 0.05 + Math.sin(a * 19) * 0.015) * t;
      p.setXYZ(i, x * k, y + Math.sin(a * 7) * ruffle * t * t, z * k);
    }
    geo.computeVertexNormals();
    return mesh(geo, matl);
  }
  const satin = (color) => P({ color, roughness: 0.3, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.3, clearcoat: 0.3 });
  const gold = P({ color: 0xd4af37, metalness: 1, roughness: 0.25 });
  const W = {
    velvet: P({ color: 0xe9a3b4, roughness: 0.85, sheen: 1, sheenColor: 0xffd6e0, sheenRoughness: 0.5 }),
    goldSatin: satin(0xb8925a),
    redSatin: satin(0xc1121f),
    wicker: P({ ...weave, roughness: 0.85 }),
    ceramic: P({ color: 0xfbf8f2, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }),
    kraftOut: P({ color: 0xc39566, roughness: 0.9, normalMap: crinkleN, normalScale: new THREE.Vector2(0.6, 0.6), side: THREE.DoubleSide }),
    paperOut: P({ color: 0xf6f1ea, roughness: 0.9, normalMap: crinkleN, normalScale: new THREE.Vector2(0.6, 0.6), side: THREE.DoubleSide }),
    kraftIn: P({ color: 0xf4e9da, roughness: 0.75, sheen: 0.6, sheenColor: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, normalMap: crinkleN, normalScale: new THREE.Vector2(0.4, 0.4) }),
    paperIn: P({ color: 0xf3d7dc, roughness: 0.75, sheen: 0.6, sheenColor: 0xffffff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, normalMap: crinkleN, normalScale: new THREE.Vector2(0.4, 0.4) }),
  };
  function weaveMat(c) {
    const S = 256, cv = mkCanvas(S), g = cv.getContext('2d'), hc = mkCanvas(S), hg = hc.getContext('2d');
    g.fillStyle = c[3]; g.fillRect(0, 0, S, S); hg.fillStyle = '#000'; hg.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 16) for (let x = 0; x < S; x += 32) {
      const o = (y / 16) % 2 ? 16 : 0, X = (x + o) % S;
      const gr = g.createLinearGradient(0, y, 0, y + 14); gr.addColorStop(0, c[0]); gr.addColorStop(0.5, c[1]); gr.addColorStop(1, c[2]);
      g.fillStyle = gr; g.fillRect(X + 1, y + 1, 28, 13);
      const hgr = hg.createLinearGradient(X, 0, X + 30, 0); hgr.addColorStop(0, '#444'); hgr.addColorStop(0.5, '#fff'); hgr.addColorStop(1, '#444');
      hg.fillStyle = hgr; hg.fillRect(X + 1, y + 1, 28, 13);
    }
    return P({ map: colorTex(cv, [7, 1.6]), normalMap: normalTex(hc, 2.5, [7, 1.6]), roughness: 0.8 });
  }
  W.wickerWhite = weaveMat(['#fbf8f1', '#ebe5d6', '#c9bfa8', '#8f846c']);
  W.wickerNatural = weaveMat(['#e8c48c', '#cf9f62', '#a06f3a', '#6a4520']);
  W.wickerPink = weaveMat(['#f4bfd0', '#e295ae', '#bb6886', '#7e3a55']);
  W.wickerLilac = weaveMat(['#cfc4e6', '#ab9ecc', '#857aa6', '#544c74']);
  W.hatRed = P({ color: 0xc40f2c, roughness: 0.45, clearcoat: 0.4 });
  W.hatSide = P({ map: tex(2048, 256, (g, w, h) => { g.fillStyle = '#c40f2c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9c46a'; g.font = 'italic 600 92px Georgia, serif'; g.textBaseline = 'middle'; for (let i = 0; i < 3; i++) g.fillText('All the best ♡', i * (w / 3) + 60, h / 2); }), roughness: 0.45, clearcoat: 0.4 });
  W.pinkOut = P({ color: 0xf2c4cf, roughness: 0.85, normalMap: crinkleN, normalScale: V2(0.5), side: THREE.DoubleSide });
  W.blackOut = P({ color: 0x1d1b1c, roughness: 0.7, normalMap: crinkleN, normalScale: V2(0.5), side: THREE.DoubleSide });
  W.whiteIn = P({ color: 0xf6f3ee, roughness: 0.75, sheen: 0.6, sheenColor: 0xffffff, side: THREE.DoubleSide, normalMap: crinkleN, normalScale: V2(0.4) });
  const WICKER = { basket: W.wickerWhite, basketNatural: W.wickerNatural, basketPink: W.wickerPink, basketLilac: W.wickerLilac };
  const STYLES = ['basket', 'basketNatural', 'basketPink', 'basketLilac', 'hatbox', 'box', 'wrapPink', 'wrapBlack', 'kraft', 'paper', 'bowl'];
  const WRAPS = ['kraft', 'paper', 'wrapPink', 'wrapBlack'];
  function styleFromText(text) {
    const n = String(text || '').toLowerCase();
    if (/kasa|vaza|bowl|klassik/.test(n)) return 'bowl';
    if (/səbət|sebet|basket|zənbil/.test(n)) return /çəhrayı|pink/.test(n) ? 'basketPink' : /bənövşə|lilac|lavanda/.test(n) ? 'basketLilac' : /təbii|natural/.test(n) ? 'basketNatural' : 'basket';
    if (/qırmızı qutu|hatbox/.test(n)) return 'hatbox';
    if (/qutu|box/.test(n)) return 'box';
    if (/qara kağız/.test(n)) return 'wrapBlack';
    if (/çəhrayı kağız/.test(n)) return 'wrapPink';
    return null;
  }
  function packageStyle(pkg) {
    if (!pkg) return 'paper';
    if (STYLES.includes(pkg.style)) return pkg.style;
    return styleFromText(pkg.name + ' ' + (pkg.description || '')) || (/qab/i.test(pkg.name) ? 'bowl' : 'kraft');
  }
  function bow(mat, r, t, sep, tails) {
    const g = new THREE.Group();
    [-1, 1].forEach((s) => {
      const lp = mesh(new THREE.TorusGeometry(r, t, 10, 24), mat); lp.position.x = s * sep; lp.scale.y = 0.58; lp.rotation.y = s * 0.35; g.add(lp);
      if (tails) { const tl = mesh(new THREE.BoxGeometry(0.07, 0.5, 0.008), mat); tl.position.set(s * 0.07, -0.25, 0); tl.rotation.z = s * 0.25; g.add(tl); }
    });
    return g;
  }
  function buildWrapper(style) {
    const w = new THREE.Group();
    if (style === 'box') {
      const body = mesh(new THREE.CylinderGeometry(1.08, 1.04, 0.95, 96), W.velvet); body.position.y = -0.4;
      const band = mesh(new THREE.CylinderGeometry(1.087, 1.077, 0.14, 96, 1, true), W.goldSatin); band.position.y = -0.42;
      const lip = mesh(new THREE.TorusGeometry(1.08, 0.03, 12, 96), W.velvet); lip.rotation.x = Math.PI / 2; lip.position.y = 0.07;
      const b = bow(W.goldSatin, 0.13, 0.035, 0.13); b.position.set(0, -0.42, 1.1);
      w.add(body, band, lip, b);
      w.userData.bottom = -0.875;
    } else if (WICKER[style]) {
      // Fruit Decor səbəti: alçaq, enli, nazik hündür qulp (oval forma Bouquet-də verilir)
      const m = WICKER[style];
      const body = mesh(new THREE.CylinderGeometry(1.1, 0.86, 0.62, 72, 1, false), m); body.position.y = -0.24;
      const rimT = mesh(new THREE.TorusGeometry(1.1, 0.06, 12, 72), m); rimT.rotation.x = Math.PI / 2; rimT.position.y = 0.07;
      const foot = mesh(new THREE.TorusGeometry(0.86, 0.05, 10, 72), m); foot.rotation.x = Math.PI / 2; foot.position.y = -0.54;
      const arc = new THREE.CatmullRomCurve3([[-1.08, 0.07, 0], [-0.95, 0.9, 0], [-0.5, 1.45, 0], [0, 1.6, 0], [0.5, 1.45, 0], [0.95, 0.9, 0], [1.08, 0.07, 0]].map((p) => new THREE.Vector3(...p)));
      w.add(body, rimT, foot);
      for (const z of [-0.032, 0.032]) { const handle = mesh(new THREE.TubeGeometry(arc, 64, 0.034, 10), m); handle.position.z = z; w.add(handle); }
      w.userData.bottom = -0.59;
      w.userData.top = 1.64;
    } else if (style === 'hatbox') {
      const body = mesh(new THREE.CylinderGeometry(1.04, 1.04, 1.1, 96, 1, false), [W.hatSide, W.hatRed, W.hatRed]); body.position.y = -0.48;
      const lip = mesh(new THREE.TorusGeometry(1.04, 0.025, 10, 96), W.hatRed); lip.rotation.x = Math.PI / 2; lip.position.y = 0.07;
      w.add(body, lip);
      w.userData.bottom = -1.03;
    } else if (style === 'bowl') {
      const prof = [[0, -0.75], [0.55, -0.75], [0.62, -0.69], [0.6, -0.6], [0.85, -0.45], [1.05, -0.2], [1.12, 0.05], [1.08, 0.08], [1.0, -0.15]].map(([x, y]) => new THREE.Vector2(x, y));
      const body = mesh(new THREE.LatheGeometry(prof, 96), W.ceramic);
      const band = mesh(new THREE.TorusGeometry(1.115, 0.018, 8, 96), gold); band.rotation.x = Math.PI / 2; band.position.y = 0.065;
      const foot = mesh(new THREE.TorusGeometry(0.6, 0.02, 8, 64), gold); foot.rotation.x = Math.PI / 2; foot.position.y = -0.62;
      w.add(body, band, foot);
      w.userData.bottom = -0.75;
    } else {
      const kraft = style === 'kraft';
      const outM = { kraft: W.kraftOut, paper: W.paperOut, wrapPink: W.pinkOut, wrapBlack: W.blackOut }[style] || W.paperOut;
      const inM = { kraft: W.kraftIn, paper: W.paperIn, wrapPink: W.whiteIn, wrapBlack: W.whiteIn }[style] || W.paperIn;
      const outer = ruffledCone(1.3, 0.1, 2.0, outM, 0.14); outer.position.y = -0.85;
      const inner = ruffledCone(1.18, 0.1, 1.9, inM, 0.1, 0.4); inner.position.y = -0.82; inner.rotation.y = 0.25;
      const ribbon = mesh(new THREE.TorusGeometry(0.33, 0.04, 12, 48), W.redSatin); ribbon.rotation.x = Math.PI / 2; ribbon.position.y = -1.3;
      const b = bow(W.redSatin, 0.12, 0.03, 0.12, true); b.position.set(0, -1.3, 0.36);
      w.add(outer, inner, ribbon, b);
      w.userData.bottom = -1.85;
      w.userData.tissue = inM;
    }
    return w;
  }

  return { M, G, builders, SHAPES, shapeOf, mesh, makeLeaves, makeDecor, buildWrapper, packageStyle, styleFromText, STYLES, WRAPS };
}

// =====================================================================
// BOUQUET: yaşıllıq + yarpaqlar + qab + animasiyalı meyvələr
// detail = { lines: [{ fruit, grams }], pkg?, style? }
// =====================================================================
const UP = new THREE.Vector3(0, 1, 0);
// Hazır məhsulların ən böyüyü ~125 ədəddir; hədd onların heç birini kəsmir
const MAX_ITEMS = 240;
// Kağız olmayan qab bundan kiçik olmur: az meyvə yataqda oturur.
// Hədlər hazır məhsulların ən kiçiyindən aşağıdır (səbət R ≈ 0.56, qutu və kasa R ≈ 0.39)
const MIN_BASKET = 0.52, MIN_BOX = 0.38;
// yataqda dilimlər varsa, qab bir dilim uzunluğuna görə bir az enli olur
const MIN_LEAN = 0.55;
// meyvə topasının öz R-i bundan kiçikdirsə, günbəz alınmır: meyvə yataqda oturur
const BED_R = 0.31;
// Günbəzdəki boş pay bundan çoxdursa, meyvə günbəzi örtmür (hazır məhsullarda ≤ 8%)
const SPARSE_HOLES = 0.2;
const OVERHEAD = [1.2, 7, 2.2]; // qısa kölgə — kiçik kadrlarda kənardan kəsilməsin
// =====================================================================
// NAXIŞLAR — vurğu meyvəsi yuxarıdan baxanda forma yaradır (Fruit Decor üslubu)
// u: sağ(+)/sol, v: ön(+)/arxa — hər ikisi [-1,1]
// =====================================================================
// Hərfin onurğa xətti (bir piksel qalınlığında): meyvələr hərfin cizgisi boyunca düzülür, ləkə əmələ gətirmir
const glyphCache = new Map();
function glyphLine(text) {
  if (glyphCache.has(text)) return glyphCache.get(text);
  const N = 64, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.font = `bold ${N * 0.9}px Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, N / 2, N / 2 + 2);
  const src = g.getImageData(0, 0, N, N).data;
  const a = Uint8Array.from({ length: N * N }, (_, i) => (src[i * 4 + 3] > 127 ? 1 : 0));
  // Zhang–Suen incəltmə
  const at = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? a[y * N + x] : 0);
  for (let changed = true; changed; ) {
    changed = false;
    for (const step of [0, 1]) {
      const drop = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (!a[y * N + x]) continue;
        const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
        const n = p.reduce((s, v) => s + v, 0);
        const turns = p.reduce((s, v, i) => s + (!v && p[(i + 1) % 8] ? 1 : 0), 0);
        if (n < 2 || n > 6 || turns !== 1) continue;
        if (step ? p[0] * p[2] * p[6] || p[0] * p[4] * p[6] : p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) continue;
        drop.push(y * N + x);
      }
      drop.forEach((i) => (a[i] = 0));
      if (drop.length) changed = true;
    }
  }
  const pts = [];
  a.forEach((v, i) => v && pts.push([i % N, Math.floor(i / N)]));
  if (!pts.length) pts.push([N / 2, N / 2]);
  // hündürlüyü günbəzin 3/4-ü qədər böyüt
  const range = (k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))];
  const [x0, x1] = range(0), [y0, y1] = range(1);
  const scale = 1.5 / Math.max(x1 - x0, y1 - y0, 1);
  const line = pts.map(([x, y]) => [(x - (x0 + x1) / 2) * scale, (y - (y0 + y1) / 2) * scale]);
  glyphCache.set(text, line);
  return line;
}
// Ürək xətti (yuxarıdan baxanda, +v = ön): meyvə xəttə nə qədər yaxındırsa, bir o qədər uyğundur
const HEART = Array.from({ length: 240 }, (_, i) => {
  const t = (i / 240) * Math.PI * 2;
  return [(16 * Math.sin(t) ** 3) * 0.043, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) * 0.043];
});
function patternScore(p, u, v, seed) {
  const r = Math.hypot(u, v), th = Math.atan2(v, u);
  switch (p.type) {
    case 'center': return -r;
    case 'ring': return -Math.abs(r - 0.55);
    case 'stripes': { const k = (v + 1) * 1.75; return -Math.abs(k - Math.floor(k) - 0.5) * 2 + 0.6; }
    case 'spiral': { const ph = r * 2.2 - th / (Math.PI * 2); return -Math.abs(ph - Math.round(ph)) - r * 0.15; }
    case 'heart': return -Math.min(...HEART.map(([x, y]) => Math.hypot(u - x, v - y)));
    case 'letter': return -Math.min(...glyphLine(String(p.text || 'A').slice(0, 1)).map(([x, y]) => Math.hypot(u - x, v - y)));
    default: return seed; // mix
  }
}
class Bouquet {
  constructor({ maxItems = MAX_ITEMS } = {}) {
    const K = (this.K = getKit());
    this.maxItems = maxItems;
    this.root = new THREE.Group();
    // meyvələrin altındakı "yataq" tünd — aralarda yaşıllıq deyil, dərinlik/kölgə görünür
    this.base = K.mesh(K.G.dome, (K.M.baseDark ||= new THREE.MeshStandardMaterial({ color: 0x223a1c, roughness: 1 })));
    this.leaves = K.makeLeaves();
    this.holder = new THREE.Group();
    this.fruitRoot = new THREE.Group();
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), K.M.blob);
    this.blob.rotation.x = -Math.PI / 2;
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.16 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    // pivot (qabın dibi) ətrafında yırğalanan gövdə
    this.pivot = new THREE.Group();
    this.body = new THREE.Group();
    this.pivot.add(this.body);
    this.lettuce = K.mesh(K.G.lettuce, K.M.lettuce);
    this.decor = new THREE.Group();
    this.decorKey = '';
    this.ox = 1;
    this.body.add(this.base, this.leaves, this.lettuce, this.decor, this.holder, this.fruitRoot);
    this.root.add(this.pivot, this.blob, this.ground);
    this.wob = { x: 0, z: 0, vx: 0, vz: 0 };
    this._q = new THREE.Quaternion();
    this.live = new Map();
    this.plans = new Map(); // son tərkiblərin düzülüş planı
    this.sig = null;
    this.bed = false;
    this.R = this.targetR = 0.7;
    this.count = 0;
    this.shell = { yc: 0, h: SHELL };
    this.initialized = false;
    this.style = null;
    this.setStyle('paper');
    this._tmp = new THREE.Vector3();
    this._sway = new THREE.Quaternion();
    this._axis = new THREE.Vector3();
  }
  setStyle(style) {
    if (style === this.style) return;
    this.style = style;
    this.holder.clear();
    this.wrapper = this.K.buildWrapper(style);
    this.holder.add(this.wrapper);
    this.ox = style.startsWith('basket') ? 1.22 : 1; // Fruit Decor səbətləri ovaldır
    this.wrapped = this.K.WRAPS.includes(style);
  }
  get bottom() { return (this.wrapper.userData.bottom || -1.8) * this.R; }
  // üfüqi radius: qab, yaxalıq və ən kənardakı meyvə/dilim ucu (buket fırlananda da kadrda qalsın)
  get radius() {
    const R = this.targetR;
    let r = R * (this.wrapped ? 1.38 : 1.23 * this.ox);
    for (const e of this.live.values()) {
      if (e.removing || !e.home) continue;
      const reach = e.layer === 0 ? (SIZES[e.shape] || SIZES.generic).h * CM : packWidth(e.shape) / 2;
      r = Math.max(r, Math.hypot(e.home.x * this.ox, e.home.z) * R + reach);
    }
    return r;
  }
  // meyvələr R ilə böyümür — üst hədd = mərkəz radiusu + meyvə hündürlüyü
  get top() { return Math.max(this.R * 0.95 + 0.42, (this.wrapper.userData.top || 0) * this.R); }
  reset() {
    this.asm = null; this.fBase = this.fDecor = 1;
    for (const e of this.live.values()) this.fruitRoot.remove(e.obj);
    this.live.clear();
    this.sig = null;
    this.initialized = false;
  }
  update(detail) {
    const K = this.K;
    this.setStyle(detail.style && K.STYLES.includes(detail.style) ? detail.style : K.packageStyle(detail.pkg));
    let items = [];
    for (const { fruit, grams } of detail.lines) {
      const shape = K.shapeOf(fruit);
      const n = Math.max(1, Math.round(grams / K.SHAPES[shape]));
      for (let i = 0; i < n; i++) items.push({ key: `${fruit.id}:${i}`, fruit, shape });
    }
    if (items.length > this.maxItems) {
      const byFruit = {};
      items.forEach((it) => (byFruit[it.fruit.id] ||= []).push(it));
      const k = this.maxItems / items.length;
      items = Object.values(byFruit).flatMap((arr) => arr.slice(0, Math.max(1, Math.round(arr.length * k))));
    }
    // bəzəklər (gipsofila, giləmeyvə) və kahı
    const decor = detail.decor || [];
    // eyni tərkib təkrar gəlirsə (məs. səhifə hissəsi görünəndə), heç nə hesablanmır
    const composition = JSON.stringify([this.style, detail.pattern || null, detail.center || null, items.map((it) => [it.key, it.shape, it.fruit.color])]);
    const sig = JSON.stringify([composition, decor, !!detail.decorExplicit]);
    if (sig === this.sig) return;
    this.sig = sig;
    if (decor.join() !== this.decorKey) { this.decorKey = decor.join(); this.decor.clear(); decor.forEach((d) => this.decor.add(K.makeDecor(d))); }
    this.useLettuce = decor.includes('lettuce') || (!this.wrapped && !detail.decorExplicit);

    // Alma/portağal dilimləri qabın ağzında "ləçək halqası" yaradır, qalanı günbəzdə
    const RIM = { appleWedge: 1, orangeWedge: 1 };
    const pattern = detail.pattern && detail.pattern.type ? detail.pattern : null;
    const center = detail.center || (pattern?.type === 'center' ? pattern.accent : null);
    const accentId = pattern?.accent || center;
    const domeAll = items.filter((it) => !RIM[it.shape]);
    // ləçək halqası: rəng qrupları (cərgə daxilində növbələşir)
    const rimBy = {};
    items.filter((it) => RIM[it.shape]).forEach((it) => (rimBy[it.fruit.id] ||= []).push(it));
    const rimGroups = Object.values(rimBy).map((g) => g.sort((a, b) => hash(a.key) - hash(b.key)));
    const nd = domeAll.length, nr = rimGroups.reduce((s, g) => s + g.length, 0);
    this.count = nd + nr;
    const maxPolar = (nr ? 84 : nd < 6 ? 55 : 86) * Math.PI / 180; // ləçək halqası varsa, aşağı sıra onun üstündə qalır
    // meyvə mərkəzlərinin səthi: səbətdə bir az yastı, qabın ağzından azca yuxarıda
    const shell = (this.shell = nr ? { yc: 0.22, h: SHELL * 0.9 } : { yc: 0.04, h: SHELL * 0.95 });
    const rimItems = rimGroups.flat().map((it) => ({ ...it, fruitId: it.fruit.id }));
    const kind = pattern?.type && pattern.type !== 'mix' ? pattern.type : center ? 'center' : null;
    let cached = this.plans.get(composition);
    if (!cached) {
      const rimR = rimMinR(rimItems, this.ox);
      const dome = domeAll.map((it) => ({ ...it, fruitId: it.fruit.id })).sort((a, b) => hash(a.key) - hash(b.key));
      const solve = (minR) => planDome(dome, {
        ox: this.ox, rise: !!nr, maxPolar, minR, height: shell.h / SHELL, center, accent: accentId, pattern: kind,
        score: (u, v, i) => patternScore(pattern, u, v, hash('m' + i)) + hash('t' + i) * 1e-3,
      });
      let plan = solve(Math.max(0.3, rimR));
      const floor = this.wrapped ? 0 : !this.style.startsWith('basket') ? MIN_BOX : nr ? MIN_LEAN : MIN_BASKET;
      // bed = meyvə topası günbəz üçün çox kiçikdir (və ya yoxdur). Dilimlər R-i böyüdübsə və
      // günbəz seyrəkdirsə, topanın öz ölçüsü ayrıca hesablanır
      const tight = !this.wrapped && nd > 0 && rimR > 0.3 && plan.holes > SPARSE_HOLES ? solve(0.3) : plan;
      const bed = !nd || (!this.wrapped && tight.R < BED_R);
      if (bed) plan = tight;
      cached = { plan, bed, size: bed ? Math.max(plan.R, rimR, floor) : plan.R };
      this.plans.set(composition, cached);
      if (this.plans.size > 8) this.plans.delete(this.plans.keys().next().value);
    }
    const { plan, bed, size } = cached;
    this.bed = bed;
    // kağız buketdə hər meyvə günbəzə nisbətən çox iridirsə (məs. 4–6 nar), yanlar açıq qalır:
    // tünd altlıq əvəzinə qabın öz içlik kağızı büzülür
    const exposed = this.wrapped && nd > 0 && domeAll.every((it) => packWidth(it.shape) > 0.7 * plan.R);
    this.base.geometry = bed ? K.G.bed : exposed ? K.G.tissue : K.G.dome;
    this.base.material = bed ? K.M.lettuce : exposed ? this.wrapper.userData.tissue : K.M.baseDark;
    this.targetR = size;
    // kiçik buketdə meyvə qaba nisbətən iridir: kağızı deşməsin deyə günbəz qaldırılır
    if (!nr) shell.yc = Math.max(0.04, 0.11 / plan.R - 0.12);
    const slots = [];
    const keep = new Set();
    let added = 0;
    const basis = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3(), T = new THREE.Vector3();
    for (const { item, phi, t, accent, lift, filler } of plan.slots) {
      const sinP = Math.sin(phi), cosP = Math.cos(phi);
      const normal = new THREE.Vector3(sinP * Math.cos(t), cosP, sinP * Math.sin(t));
      // yerli Z oxu radial olaraq çölə baxsın: əyilən meyvələr (çiyələk) hamısı mərkəzdən çölə yönəlir
      X.set(Math.sin(t), 0, -Math.cos(t));
      Z.crossVectors(X, normal).normalize();
      X.crossVectors(normal, Z).normalize();
      const quat = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(X, normal, Z));
      // cüt gilas diaqonal durur (güzgü tərəfdə əks bucaqla): qonşu cütlər bir-birinin içinə girmir
      const side = Math.cos(t);
      if (item.shape === 'cherry' && Math.abs(side) > 1e-6) quat.multiply(this._q.setFromAxisAngle(UP, Math.sign(side) * Math.PI / 4));
      // meyvənin gövdəsinin mərkəzi səthdə otursun: model nöqtəsi mərkəz qədər geri çəkilir
      const center = this.centerOf(item).applyQuaternion(quat);
      // xırda vurğu meyvəsi bir az qabarıq dursun — çiyələklərin altında itməsin
      const out = filler ? 0.02 : lift && SIZES[item.shape]?.d < 3.5 ? 0.03 : 0;
      const home = new THREE.Vector3(
        SHELL * normal.x - (center.x - out * normal.x) / (plan.R * this.ox),
        shell.yc + shell.h * normal.y - (center.y - out * normal.y) / plan.R,
        SHELL * normal.z - (center.z - out * normal.z) / plan.R,
      );
      slots.push({ it: item, center, filler, normal, home, quat, layer: accent ? 4 : LAYER_OF[item.shape] ?? 2, ord: cosP });
    }
    // yataqda: meyvə topasının ən alt nöqtəsi kahıya otursun; koordinatlar qabın ölçüsünə nisbətən saxlanır
    if (bed && slots.length) {
      const bottom = Math.min(...slots.map((s) => (shell.yc + shell.h * s.normal.y) * plan.R - ((SIZES[s.it.shape] || SIZES.generic).h * CM) / 2));
      for (const s of slots) {
        s.home.multiplyScalar(plan.R);
        s.home.y += size * 0.11 - bottom;
        s.home.divideScalar(size);
      }
    }
    for (const { item, row, t } of planRim(rimItems, size, this.ox)) {
      // dolu buketdə dilim qabın ağzından aşağı sallanır; yataqda isə içəridən qalxıb kənara söykənir
      const down = (bed ? -(20 + row * 14) : 22 + row * 16) * Math.PI / 180;
      const out = Math.atan2(Math.sin(t) * this.ox, Math.cos(t)); // ellipsin xarici istiqaməti
      const d = new THREE.Vector3(Math.cos(out) * Math.cos(down), -Math.sin(down), Math.sin(out) * Math.cos(down));
      T.copy(UP).addScaledVector(d, -d.y).normalize();
      X.crossVectors(d, T);
      const quat = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(X, d, T));
      // yataqda dilimin dibi içəridədir ki, ortası qabın kənarına (R·1.1) dəysin
      const rad = bed ? Math.max(0.45, 1.1 - 0.3 / size) - row * 0.08 : 0.98 - row * 0.03;
      const y = bed ? 0.11 + (row * 0.05) / size : 0.24 - row * 0.13;
      slots.push({ it: item, normal: d, home: new THREE.Vector3(Math.cos(t) * rad, y, Math.sin(t) * rad), quat, layer: 0, ord: row * 10 + t / (Math.PI * 2) });
    }
    slots.forEach(({ it, center, filler, normal, home, quat, layer, ord }) => {
      keep.add(it.key);
      let e = this.live.get(it.key);
      if (!e || e.shape !== it.shape || e.color !== it.fruit.color) {
        if (e) this.fruitRoot.remove(e.obj);
        const obj = new THREE.Group();
        obj.add(K.builders[it.shape](it.fruit.color, mulberry32(Math.floor(hash(it.key + 'b') * 1e9))));
        obj.scale.setScalar(0.001);
        const drop = this.initialized; // sonradan əlavə olunanda yuxarıdan düşür
        e = { obj, shape: it.shape, color: it.fruit.color, scale: drop ? 0.6 : 0.001, sv: 0, vel: new THREE.Vector3(), delay: Math.random() * (drop ? 0.35 : 0.3), phase: Math.random() * 6.28, qcur: quat.clone(), hover: false, hv: 0, sq: 0, sqv: 0, landed: !drop };
        obj.userData.entry = e;
        if (drop) added++;
        this.fruitRoot.add(obj);
        this.live.set(it.key, e);
        obj.quaternion.copy(quat);
        obj.position.copy(home).multiplyScalar(this.targetR); obj.position.x *= this.ox;
        if (drop) obj.position.y += 1.6 + Math.random() * 0.8;
      }
      e.removing = false;
      e.normal = normal;
      e.center = center; // model nöqtəsindən gövdə mərkəzinə (ləçək dilimində yoxdur)
      e.filler = !!filler;
      e.home = home;
      e.quat = quat;
      e.layer = layer;
      e.ord = ord; // günbəzdə: aşağıdan yuxarı yığılır
    });
    for (const [k, e] of this.live) if (!keep.has(k)) e.removing = true;
    if (added) { const f = Math.min(added, 5) * 0.12; this.wob.vx += (Math.random() - 0.5) * f; this.wob.vz += (Math.random() - 0.5) * f; }
    this.initialized = true;
  }
  // Meyvə gövdəsinin mərkəzi modelin öz oxlarında (forma üzrə bir dəfə hesablanır)
  centerOf(item) {
    const cache = (this.K.centers ||= new Map());
    if (!cache.has(item.shape)) {
      const model = this.K.builders[item.shape](item.fruit.color, mulberry32(1));
      model.updateMatrixWorld(true);
      let body = null;
      // dəstə formalarında (gilas, üzüm) bütün model, qalanlarında əsas gövdə
      if (['cherry', 'grape', 'blueberry'].includes(item.shape)) body = model;
      else model.traverse((o) => { if (o.isMesh && !body) body = o; });
      cache.set(item.shape, new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3()));
    }
    return cache.get(item.shape).clone();
  }
  // Reels-dəki kimi addım-addım yığılma: kahı → ləçəklər → əsas → orta/doldurma → naxış → bəzək
  assemble() {
    const list = [...this.live.values()].filter((e) => !e.removing);
    if (!list.length) return [];
    this.R = this.targetR;
    const stages = [
      { label: '1 · Kahı yatağı', pick: () => [] },
      { label: '2 · Ləçək halqası — alma və portağal dilimləri', pick: (e) => e.layer === 0 },
      { label: '3 · Əsas meyvələr — nar, ananas, mandarin', pick: (e) => e.layer === 1 },
      { label: '4 · Orta qat və doldurma', pick: (e) => e.layer === 2 || e.layer === 3 },
      { label: '5 · Naxış — vurğu meyvəsi', pick: (e) => e.layer === 4 },
    ];
    const step = Math.min(0.09, Math.max(0.018, 5 / list.length));
    const phases = [];
    let t = 0;
    const hasBase = this.useLettuce || this.leaves.children.length;
    if (hasBase) { phases.push({ t: 0, label: this.useLettuce ? stages[0].label : '1 · Yaşıl yataq' }); t = 0.7; }
    for (const st of stages.slice(1)) {
      const g = list.filter(st.pick).sort((a, b) => a.ord - b.ord);
      if (!g.length) continue;
      phases.push({ t, label: st.label });
      g.forEach((e) => {
        e.delay = t; t += step;
        e.scale = 0; e.sv = 0; e.sq = e.sqv = 0; e.landed = false;
        e.obj.position.copy(e.home).multiplyScalar(this.R); e.obj.position.x *= this.ox; e.obj.position.y += 1.3;
        e.vel.set(0, 0, 0); e.obj.visible = false;
      });
      t += 0.35;
    }
    if (this.decor.children.length) phases.push({ t, label: '6 · Bəzək — gipsofila / giləmeyvə' });
    phases.push({ t: t + 0.8, label: '✓ Hazırdır' });
    this.asm = { t: 0, decorAt: t, end: t + 2.6, phases, label: phases[0].label };
    return phases;
  }
  goalScale(e) { return e.removing ? 0 : 1; }
  // Animasiyasız son vəziyyət (statik şəkillər üçün)
  settle() {
    this.R = this.targetR;
    for (const [key, e] of this.live) {
      if (e.removing) { this.fruitRoot.remove(e.obj); this.live.delete(key); continue; }
      e.delay = 0; e.scale = this.goalScale(e); e.sv = 0; e.vel.set(0, 0, 0); e.landed = true; e.sq = e.sqv = 0;
      e.obj.position.copy(e.home).multiplyScalar(this.R); e.obj.position.x *= this.ox;
      e.qcur.copy(e.quat); e.obj.quaternion.copy(e.quat); e.obj.scale.setScalar(e.scale); e.obj.visible = true;
    }
    this.layout(0);
  }
  layout(time) {
    const R = this.R;
    const ox = this.ox;
    this.wrapper.scale.set(R * ox, R, R);
    // altlıq meyvə mərkəzlərinin səthindən azca içəridə: meyvələr onun üstündə oturur
    const { yc, h } = this.shell;
    const depth = Math.min(0.07, R * 0.12);
    if (this.bed) {
      this.base.position.y = R * 0.06;
      this.base.scale.set(R * 0.93 * ox, R * 0.1, R * 0.93);
    } else {
      this.base.position.y = R * yc;
      this.base.scale.set((R * SHELL - depth) * ox, R * h - depth, R * SHELL - depth);
    }
    this.base.visible = this.count > 0;
    const fb = this.fBase ?? 1, fd = this.fDecor ?? 1;
    this.leaves.scale.set(R * ox * fb, R * fb, R * fb);
    this.leaves.visible = this.count > 0 && !this.useLettuce;
    this.lettuce.scale.set(R * 0.97 * ox * fb, R * (0.3 + 0.7 * fb), R * 0.97 * fb);
    this.lettuce.position.y = R * 0.0;
    this.lettuce.visible = this.count > 0 && this.useLettuce;
    this.decor.scale.set(R * ox * fd, R * fd * (this.bed ? 0.25 : 1), R * fd);
    this.decor.visible = this.count > 0 && fd > 0.01;
    const bottom = this.bottom;
    this.blob.position.y = bottom + 0.002;
    this.blob.scale.set(R * 3.2 * ox, R * 3.2, 1);
    this.ground.position.y = bottom;
    this.pivot.position.y = bottom;
    this.body.position.y = -bottom;
    this.pivot.rotation.set(this.wob.x, 0, this.wob.z);
    this.fruitRoot.scale.setScalar(1 + Math.sin(time * 1.4) * 0.004); // yüngül "nəfəs"
  }
  tick(dt, time) {
    const k = 1 - Math.pow(0.0015, dt);
    this.R += (this.targetR - this.R) * k;
    if (this.asm) {
      const a = this.asm;
      a.t += dt;
      const ease = (x) => { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 3) * Math.cos(x * 4) ; };
      this.fBase = ease(a.t / 0.7);
      this.fDecor = ease((a.t - a.decorAt) / 0.6);
      a.label = a.phases.filter((p) => p.t <= a.t).pop()?.label || '';
      if (a.t > a.end) { this.asm = null; this.fBase = this.fDecor = 1; }
    }
    // yeni meyvə düşəndə bütün buket yüngülcə yırğalanır
    const w = this.wob;
    w.vx += (-w.x * 55 - w.vx * 4.5) * dt; w.x += w.vx * dt;
    w.vz += (-w.z * 55 - w.vz * 4.5) * dt; w.z += w.vz * dt;
    this.layout(time);
    // yarpaqlar küləkdə yırğalanır
    for (const l of this.leaves.children) {
      const u = l.userData;
      this._q.setFromAxisAngle(this._axis.set(1, 0, 0), Math.sin(time * 1.7 + u.ph) * 0.06 + Math.sin(time * 0.6 + u.ph * 2) * 0.03);
      l.quaternion.copy(u.q0).multiply(this._q);
    }
    const tmp = this._tmp;
    for (const [key, e] of this.live) {
      if (e.delay > 0) { e.delay -= dt; e.obj.visible = !e.removing && e.scale > 0.05; continue; }
      e.obj.visible = true;
      e.hv += ((e.hover ? 1 : 0) - e.hv) * Math.min(1, dt * 12);
      e.sv += ((this.goalScale(e) * (1 + 0.14 * e.hv) - e.scale) * 240 - e.sv * 17) * dt; // yay ilə "pop"
      e.scale += e.sv * dt;
      tmp.copy(e.home).multiplyScalar(this.R).addScaledVector(e.normal, 0.09 * e.hv);
      tmp.x *= this.ox;
      tmp.sub(e.obj.position);
      // yerə dəyəndə əzilib-açılma
      if (!e.landed && tmp.length() < 0.05) { e.landed = true; e.sqv -= 5.5; }
      e.sqv += (-e.sq * 320 - e.sqv * 13) * dt; e.sq += e.sqv * dt;
      const st = e.landed ? 0 : Math.min(0.2, e.vel.length() * 0.035);
      const sc = Math.max(e.scale, 0.0001), sy = 1 + e.sq + st, sxz = 1 - (e.sq + st) * 0.45;
      e.obj.scale.set(sc * sxz, sc * sy, sc * sxz);
      e.vel.addScaledVector(tmp, 70 * dt).multiplyScalar(Math.max(0, 1 - 9 * dt));
      e.obj.position.addScaledVector(e.vel, dt);
      e.qcur.slerp(e.quat, k);
      this._sway.setFromAxisAngle(this._axis.set(Math.cos(e.phase), 0, Math.sin(e.phase)), Math.sin(time * 1.3 + e.phase) * 0.025);
      e.obj.quaternion.copy(e.qcur).multiply(this._sway);
      if (e.removing && e.scale < 0.03) { this.fruitRoot.remove(e.obj); this.live.delete(key); }
    }
  }
  // Klik: meyvə hoppanır
  poke(e) { e.sv += 5; e.sqv -= 4; e.vel.addScaledVector(e.normal, 1.6); this.wob.vx += (Math.random() - 0.5) * 0.15; this.wob.vz += (Math.random() - 0.5) * 0.15; }
  // Kameranın hədəfi və məsafəsi
  framing(aspect, tight = 1, fov = 32, elev = 0.3) {
    const top = this.top, bottom = this.bottom;
    const fit = Math.min(Math.max(1, 1 / Math.min(aspect, 1)), 1.5);
    // dar kadrda en, yuxarıdan baxışda dərinlik də sığmalıdır; kənarda ~8% boşluq qalır
    const r = this.radius, tan = Math.tan((fov * Math.PI) / 360) * 0.92;
    const wide = r / Math.sin(Math.atan(tan * aspect));
    const high = (r * Math.abs(Math.sin(elev)) + ((top - bottom) / 2) * Math.cos(elev)) / tan + r * Math.cos(elev);
    return { mid: (top + bottom) / 2, dist: Math.max(((top - bottom) * 2.15 + 0.8) * fit * tight, wide, high) };
  }
}

// =====================================================================
// SPARKLES: buketin ətrafında uçuşan parıltılar + klikdə şirə damcıları
// =====================================================================
const SPARK_VS = `attribute float aSize; attribute float aAlpha; attribute vec3 aColor; uniform float uScale; varying float vA; varying vec3 vC;
void main(){ vA = aAlpha; vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; }`;
const SPARK_FS = `varying float vA; varying vec3 vC;
void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = pow(smoothstep(0.5, 0.0, d), 2.0);
float star = max(0.0, 1.0 - abs(p.x) * 12.0) * max(0.0, 1.0 - abs(p.y) * 2.2) + max(0.0, 1.0 - abs(p.y) * 12.0) * max(0.0, 1.0 - abs(p.x) * 2.2);
vec3 c = mix(vC, vec3(1.0), star * 0.6 + smoothstep(0.25, 0.0, d) * 0.5);
gl_FragColor = vec4(c, clamp(a + star * 0.8, 0.0, 1.0) * vA); }`;
class Sparkles {
  constructor(ambient = 60, burst = 80) {
    this.na = ambient; this.nb = burst;
    const n = ambient + burst;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n); this.col = new Float32Array(n * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({ vertexShader: SPARK_VS, fragmentShader: SPARK_FS, uniforms: { uScale: { value: 400 } }, transparent: true, depthWrite: false });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.amb = Array.from({ length: ambient }, () => ({ a: Math.random() * 6.28, r: 1.1 + Math.random() * 0.8, y: Math.random(), sp: 0.04 + Math.random() * 0.08, ph: Math.random() * 6.28, s: 0.05 + Math.random() * 0.08 }));
    for (let i = 0; i < ambient; i++) { const w = Math.random(); this.col.set(w < 0.65 ? [0.96, 0.72 + w * 0.15, 0.25 + w * 0.2] : [1, 0.55, 0.6], i * 3); } // qızılı və çəhrayı
    this.bp = Array.from({ length: burst }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    this.bi = 0;
  }
  setScale(heightPx, fov) { this.mat.uniforms.uScale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2))); }
  burst(point, hex) {
    const c = new THREE.Color(hex || '#e63946');
    for (let k = 0; k < 16; k++) {
      this.bi = (this.bi + 1) % this.nb;
      const b = this.bp[this.bi];
      b.life = b.max = 0.6 + Math.random() * 0.5;
      b.p.copy(point);
      b.v.set(Math.random() - 0.5, Math.random() * 0.9 + 0.4, Math.random() - 0.5).multiplyScalar(1.6 + Math.random() * 1.4);
      const m = k % 3 === 0 ? new THREE.Color(1, 1, 0.95) : c.clone().lerp(new THREE.Color(1, 1, 1), 0.25);
      this.col.set([m.r, m.g, m.b], (this.na + this.bi) * 3);
      b.s = 0.035 + Math.random() * 0.05;
    }
    this.geo.attributes.aColor.needsUpdate = true;
  }
  tick(dt, time, R, bottom) {
    const h = R * 2.4 - bottom;
    this.amb.forEach((q, i) => {
      q.y += q.sp * dt;
      if (q.y > 1) { q.y = 0; q.a = Math.random() * 6.28; q.r = 1.1 + Math.random() * 0.8; }
      const a = q.a + time * 0.08, rr = q.r * R;
      this.pos.set([Math.cos(a) * rr, bottom * 0.5 + q.y * h, Math.sin(a) * rr], i * 3);
      const fade = Math.min(1, q.y * 5, (1 - q.y) * 4);
      this.alpha[i] = fade * (0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(time * 1.8 + q.ph)), 3)) * 0.9;
      this.size[i] = q.s * (0.7 + 0.3 * Math.sin(time * 3 + q.ph));
    });
    this.bp.forEach((b, j) => {
      const i = this.na + j;
      if (b.life <= 0) { this.alpha[i] = 0; return; }
      b.life -= dt;
      b.v.y -= 5.5 * dt;
      b.p.addScaledVector(b.v, dt);
      this.pos.set([b.p.x, b.p.y, b.p.z], i * 3);
      this.alpha[i] = Math.max(0, b.life / b.max);
      this.size[i] = b.s;
    });
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }
}
// su damcıları işıqda parıldasın
const shimmer = (time) => { if (KIT) KIT.M.drop.envMapIntensity = 2.6 + Math.sin(time * 2.4) * 0.9; };

// =====================================================================
// Renderer və səhnə köməkçiləri
// =====================================================================
function makeRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}
const envCache = new WeakMap();
function makeScene(renderer, shadowSize = 2048, keyPos = [2.5, 6, 3.5]) {
  if (!envCache.has(renderer)) envCache.set(renderer, new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture);
  const scene = new THREE.Scene();
  scene.environment = envCache.get(renderer);
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xfff4e6, 2.4);
  key.position.set(...keyPos);
  if (shadowSize) {
    key.castShadow = true;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 0.5, far: 20 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
  }
  const fill = new THREE.DirectionalLight(0xffe2cc, 0.6);
  fill.position.set(-4, 2, -2);
  scene.add(key, fill, new THREE.HemisphereLight(0xffffff, 0xd9c2a8, 0.35));
  return scene;
}

// =====================================================================
// STAGE: interaktiv (fırladılan) 3D səhnə
// =====================================================================
class Stage {
  constructor(container, { ao = false, zoom = true, interactive = true, autoRotateSpeed = 1.2, maxItems = MAX_ITEMS, tight = 1, keyPos, sparkles = 50 } = {}) {
    this.container = container;
    this.tight = tight;
    const renderer = (this.renderer = makeRenderer());
    renderer.setPixelRatio(DPR);
    container.appendChild(renderer.domElement);
    const scene = (this.scene = makeScene(renderer, mobile ? 1024 : 2048, keyPos));
    const camera = (this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100));
    camera.position.set(0, 1.8, 6.5);
    this.bouquet = new Bouquet({ maxItems });
    scene.add(this.bouquet.root);
    // parıltılar ayrıca səhnədə (AO keçidinə düşməsin)
    this.fxScene = new THREE.Scene();
    this.sparkles = new Sparkles(sparkles, 80);
    this.fxScene.add(this.sparkles.points);

    if (ao) {
      this.composer = new EffectComposer(renderer); // fon şəffaf qalır — CSS fonu görünür
      this.composer.addPass(new RenderPass(scene, camera));
      const aoPass = new GTAOPass(scene, camera, 512, 512);
      aoPass.output = GTAOPass.OUTPUT.Default;
      aoPass.blendIntensity = 1;
      aoPass.updateGtaoMaterial({ radius: 0.28, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 16, distanceFallOff: 1 });
      aoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
      this.composer.addPass(aoPass);
      this.composer.addPass(new OutputPass());
    }

    const controls = (this.controls = new OrbitControls(camera, renderer.domElement));
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.enableZoom = zoom;
    controls.enabled = interactive;
    controls.autoRotate = true;
    controls.autoRotateSpeed = autoRotateSpeed;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI * 0.6;
    if (!interactive) renderer.domElement.style.touchAction = 'pan-y';
    let idle;
    controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(idle); });
    controls.addEventListener('end', () => { idle = setTimeout(() => (controls.autoRotate = true), 4000); });
    renderer.domElement.addEventListener('wheel', () => (this.userZoomed = true), { passive: true });

    // Meyvəyə toxunuş: üstünə gələndə qalxır, klikdə hoppanır
    const cvs = renderer.domElement;
    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.hovered = null;
    const setNdc = (ev) => { const r = cvs.getBoundingClientRect(); this.ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); };
    let down = null;
    cvs.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && !down) { setNdc(ev); this.wantPick = true; } });
    cvs.addEventListener('pointerleave', () => this.setHover(null));
    cvs.addEventListener('pointerdown', (ev) => { down = [ev.clientX, ev.clientY]; this.setHover(null); });
    cvs.addEventListener('pointerup', (ev) => {
      if (down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 6) {
        setNdc(ev);
        const hit = this.pick();
        if (hit) { this.bouquet.poke(hit.e); this.sparkles.burst(hit.point, hit.e.color); }
      }
      down = null;
    });

    this.visible = true;
    new IntersectionObserver(([en]) => { this.visible = en.isIntersecting; }).observe(container);
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.clock = new THREE.Clock();
    this._goal = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
  }
  update(detail) { this.bouquet.update(detail); }
  // Yığılma animasiyası + addım yazısı
  assemble() {
    const phases = this.bouquet.assemble();
    if (!phases.length) return;
    if (!this.cap) { this.cap = document.createElement('div'); this.cap.className = 'asm-cap'; this.container.appendChild(this.cap); }
    this.cap.classList.add('show');
    this.cap.textContent = phases[0].label;
    this.controls.autoRotate = true;
    this.userZoomed = false;
  }
  pick() {
    this.ray.setFromCamera(this.ndc, this.camera);
    for (const h of this.ray.intersectObject(this.bouquet.fruitRoot, true)) {
      let o = h.object;
      while (o && !o.userData.entry) o = o.parent;
      if (o && !o.userData.entry.removing) return { e: o.userData.entry, point: h.point };
    }
    return null;
  }
  setHover(e) {
    if (this.hovered === e) return;
    if (this.hovered) this.hovered.hover = false;
    this.hovered = e;
    if (e) e.hover = true;
    this.renderer.domElement.style.cursor = e ? 'pointer' : '';
  }
  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.sparkles.setScale(h * this.renderer.getPixelRatio(), this.camera.fov);
  }
  frame() {
    requestAnimationFrame(this.frame);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (!this.visible || document.hidden) return;
    const { camera, controls, bouquet } = this;
    const time = this.clock.elapsedTime;
    bouquet.tick(dt, time);
    if (this.cap) {
      const a = bouquet.asm;
      if (a) { if (this.cap.textContent !== a.label) { this.cap.textContent = a.label; this.cap.classList.remove('pop'); void this.cap.offsetWidth; this.cap.classList.add('pop'); } }
      else this.cap.classList.remove('show');
    }
    this.sparkles.tick(dt, time, bouquet.R, bouquet.bottom);
    this.sparkles.points.visible = bouquet.count > 0;
    shimmer(time);
    if (this.wantPick) { this.wantPick = false; this.setHover(this.pick()?.e || null); }
    const k = 1 - Math.pow(0.0015, dt);
    const elev = Math.asin(THREE.MathUtils.clamp((camera.position.y - controls.target.y) / (camera.position.distanceTo(controls.target) || 1), -1, 1));
    const { mid, dist: want } = bouquet.framing(camera.aspect, this.tight, camera.fov, elev);
    controls.target.lerp(this._goal.set(0, mid, 0), k);
    const dist = camera.position.distanceTo(controls.target);
    if (Math.abs(dist - want) > 0.01 && !this.userZoomed) {
      this._tmp.copy(camera.position).sub(controls.target).setLength(dist + (want - dist) * k);
      camera.position.copy(controls.target).add(this._tmp);
    }
    controls.minDistance = want * 0.5;
    controls.maxDistance = want * 1.6;
    controls.update();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, camera);
    this.renderer.autoClear = false;
    this.renderer.render(this.fxScene, camera);
    this.renderer.autoClear = true;
  }
}

// =====================================================================
// GALLERY: bir renderer — çoxlu məhsul kartı (2D canvas-lara köçürülür)
// + statik 3D ikonlar (meyvə və qab kartları üçün)
// =====================================================================
class Gallery {
  constructor() {
    this.renderer = makeRenderer();
    this.renderer.setPixelRatio(1);
    this.items = [];
    this.io = new IntersectionObserver((ens) => ens.forEach((en) => { const it = this.items.find((i) => i.el === en.target); if (it) it.visible = en.isIntersecting; }));
    this.clock = new THREE.Clock();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }
  clear() {
    this.io.disconnect();
    this.items = [];
  }
  add(el, detail) {
    const canvas = document.createElement('canvas');
    canvas.className = 'p3d-canvas';
    el.prepend(canvas);
    const scene = makeScene(this.renderer, 1024, OVERHEAD);
    const b = new Bouquet();
    b.update(detail);
    scene.add(b.root);
    const it = { el, canvas, ctx: canvas.getContext('2d'), scene, b, camera: new THREE.PerspectiveCamera(30, 1, 0.1, 100), angle: hash(el.dataset.p3d || '') * 6.28, speed: 0.22, visible: false, elev: detail.pattern && detail.pattern.type !== 'mix' ? 0.75 : 0.3 };
    el.addEventListener('pointerenter', () => (it.speed = 0.9));
    el.addEventListener('pointerleave', () => (it.speed = 0.22));
    // kartda sürüşdürərək fırlat
    canvas.style.touchAction = 'pan-y';
    let down = null, moved = false;
    el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, a: it.angle, id: e.pointerId }; moved = false; });
    el.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!moved && Math.abs(dx) > 6) { moved = true; try { el.setPointerCapture(down.id); } catch {} }
      if (moved) it.angle = down.a - dx * 0.012;
    });
    const end = () => { down = null; };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    this.items.push(it);
    this.io.observe(el);
    return it;
  }
  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    if (document.hidden) return;
    const time = this.clock.elapsedTime;
    shimmer(time);
    for (const it of this.items) {
      if (!it.visible) continue;
      const cw = it.canvas.clientWidth, ch = it.canvas.clientHeight;
      if (!cw || !ch) continue;
      const w = Math.round(cw * DPR), h = Math.round(ch * DPR);
      if (it.canvas.width !== w || it.canvas.height !== h) { it.canvas.width = w; it.canvas.height = h; }
      const size = this.renderer.getSize(new THREE.Vector2());
      if (size.x !== w || size.y !== h) this.renderer.setSize(w, h, false);
      it.b.tick(dt, time);
      it.angle += dt * it.speed;
      const cam = it.camera;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      const el = it.elev || 0.3;
      const { mid, dist } = it.b.framing(cam.aspect, 0.98, cam.fov, el);
      cam.position.set(Math.sin(it.angle) * dist * Math.cos(el), mid + dist * Math.sin(el), Math.cos(it.angle) * dist * Math.cos(el));
      cam.lookAt(0, mid, 0);
      this.renderer.render(it.scene, cam);
      it.ctx.clearRect(0, 0, w, h);
      it.ctx.drawImage(this.renderer.domElement, 0, 0, w, h);
    }
  }
  // Bir obyektin statik şəkli (data URL) — boş kənarlar avtomatik kəsilir
  snapshot(scene, camera, w, h, out = 192, pad = 1.06) {
    this.renderer.setSize(w, h, false);
    this.renderer.render(scene, camera);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(this.renderer.domElement, 0, 0);
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return c.toDataURL('image/png');
    const size = Math.max(x1 - x0, y1 - y0) * pad;
    const o = document.createElement('canvas');
    o.width = o.height = out;
    o.getContext('2d').drawImage(c, (x0 + x1) / 2 - size / 2, (y0 + y1) / 2 - size / 2, size, size, 0, 0, out, out);
    return o.toDataURL('image/png');
  }
}

// =====================================================================
// Məhsul tərkibi: "Çiyələk 500" sətirləri və ya təsvirdən avtomatik
// =====================================================================
const lc = (s) => String(s || '').toLocaleLowerCase('az');
function productDetail(p, fruits = []) {
  const K = getKit();
  const lines = [];
  const findFruit = (name) => {
    const n = lc(name).trim();
    if (/şokolad|sokolad|choco/.test(n)) return { id: 'choco', name: 'Şokoladlı çiyələk', color: '#3a1c0d', shape: 'chocoStrawberry' };
    const f = fruits.find((x) => lc(x.name) === n) || fruits.find((x) => { const fn = lc(x.name); return fn.startsWith(n) || n.startsWith(fn); }) || fruits.find((x) => { const fn = lc(x.name); return n.startsWith(fn.slice(0, 4)) || fn.split(/[\s()]+/).some((w) => w.length > 3 && n.includes(w)); });
    return f || { id: 'x-' + n, name, color: '#e63946', shape: 'auto' };
  };
  const comp = String(p.composition || '').split(/\n|;|,(?=\s*\D)/).map((s) => s.trim()).filter(Boolean);
  const decor = [];
  let center = null, pattern = null;
  for (let row of comp) {
    const lrow = lc(row);
    if (/^(kahı|kahi|salat|lettuce)/.test(lrow)) { decor.push('lettuce'); continue; }
    if (/gipsofila|gypsophila|gipsofil/.test(lrow)) { decor.push('gypsophila'); continue; }
    if (/giləmeyvə|gilemeyve|berries/.test(lrow) && !/\d/.test(lrow)) { decor.push('redberries'); continue; }
    if (/^(naxış|naxis|pattern)\s*[:\-]?/.test(lrow)) { pattern = window.FDRecipes?.parsePattern(lrow.replace(/^(naxış|naxis|pattern)\s*[:\-]?\s*/, '')) || null; continue; }
    const isCenter = /\b(mərkəz|merkez|center)\b/.test(lrow) || /mərkəz/.test(lrow);
    row = row.replace(/\s*(mərkəz|merkez|center)\s*/i, ' ').trim();
    const m = row.match(/^(.*?)[\s:–-]*(\d+(?:[.,]\d+)?)\s*(kq|kg|q|qr|g|gr)?\.?$/i);
    if (!m || !m[1].trim()) continue;
    let g = parseFloat(m[2].replace(',', '.'));
    if (/k/i.test(m[3] || '')) g *= 1000;
    const fruit = findFruit(m[1]);
    if (K.shapeOf(fruit) === 'generic' && !fruits.includes(fruit)) continue;
    if (isCenter) center = fruit.id;
    lines.push({ fruit, grams: g });
  }
  const text = `${p.name} ${p.description || ''}`;
  if (!lines.length) {
    // Tərkib yazılmayıbsa — ad və təsvirdəki meyvələrdən təxmin et
    const found = [];
    const t = lc(text);
    if (/şokolad|sokolad/.test(t)) found.push(findFruit('şokolad'));
    fruits.forEach((f) => {
      const shape = K.shapeOf(f);
      const words = lc(f.name).split(/[\s()]+/).filter((w) => w.length > 2).map((w) => w.slice(0, Math.max(4, w.length - 2)));
      if (words.some((w) => t.includes(w)) && !(shape === 'strawberry' && found.some((x) => x.shape === 'chocoStrawberry'))) found.push(f);
    });
    const list = found.length ? found : fruits.filter((f) => ['strawberry', 'grape', 'blueberry', 'kiwi'].includes(K.shapeOf(f)));
    const total = p.weight || 1000;
    list.forEach((fruit) => lines.push({ fruit, grams: total / list.length }));
  }
  const style = K.STYLES.includes(p.style) ? p.style : K.styleFromText(text) || 'kraft';
  if (pattern) {
    // vurğu: "mərkəz" işarəli meyvə, yoxdursa ən az çəkili kontrast meyvə
    const acc = center || [...lines].filter((l) => K.shapeOf(l.fruit) !== 'appleWedge' && K.shapeOf(l.fruit) !== 'orangeWedge').sort((a, b) => a.grams - b.grams)[0]?.fruit.id;
    pattern.accent = acc;
    if (pattern.type !== 'center') center = null;
  }
  return { lines, style, center, decor, pattern };
}

// =====================================================================
// BOOT
// =====================================================================
const demoFruit = (id, name, shape, color) => ({ id, name, shape, color });
const DEMO = {
  s: demoFruit('d-s', 'Çiyələk', 'strawberry', '#e63946'),
  c: demoFruit('d-c', 'Şokoladlı çiyələk', 'chocoStrawberry', '#3a1c0d'),
  gp: demoFruit('d-gp', 'Alça', 'greenPlum', '#9cc43b'),
  ch: demoFruit('d-ch', 'Gilas', 'cherry', '#8d0018'),
  gr: demoFruit('d-gr', 'Qırmızı üzüm', 'grapeBerry', '#9b3b4a'),
  gd: demoFruit('d-gd', 'Qara üzüm', 'grapeBerry', '#2a1630'),
  m: demoFruit('d-m', 'Mandarin', 'mandarin', '#f28a12'),
  mh: demoFruit('d-mh', 'Mandarin (yarım)', 'mandarinHalf', '#f28a12'),
  l: demoFruit('d-l', 'Yaşıl mandarin', 'lime', '#7fae2a'),
  k: demoFruit('d-k', 'Kivi', 'kiwiCrown', '#6a994e'),
  p: demoFruit('d-p', 'Ananas çiçəyi', 'pineapple', '#f4d35e'),
  ar: demoFruit('d-ar', 'Alma dilimi', 'appleWedge', '#c1121f'),
  ag: demoFruit('d-ag', 'Yaşıl alma dilimi', 'appleWedge', '#8fc23a'),
  ow: demoFruit('d-ow', 'Portağal dilimi', 'orangeWedge', '#f77f00'),
  f: demoFruit('d-f', 'Feyxoa', 'feijoa', '#4d6b2a'),
  n: demoFruit('d-n', 'Nar', 'pomegranate', '#a3192c'),
  ap: demoFruit('d-ap', 'Ərik', 'apricot', '#f08a2c'),
};
const L = (arr) => arr.map(([fruit, grams]) => ({ fruit, grams }));
const HERO_SHOW = [
  { style: 'basket', label: 'Klassik meyvə səbəti', decor: ['lettuce'], lines: L([[DEMO.m, 480], [DEMO.l, 350], [DEMO.f, 280], [DEMO.k, 315], [DEMO.p, 200], [DEMO.gd, 96], [DEMO.gr, 96], [DEMO.ar, 400], [DEMO.ag, 400], [DEMO.ow, 400]]) },
  { style: 'wrapPink', label: 'Çiyələk & alça buketi', decor: ['gypsophila'], center: 'd-gp', lines: L([[DEMO.gp, 330], [DEMO.s, 1500]]) },
  { style: 'basketNatural', label: 'Narlı səbət', decor: ['lettuce'], center: 'd-n', lines: L([[DEMO.n, 500], [DEMO.k, 360], [DEMO.f, 280], [DEMO.m, 400], [DEMO.p, 160], [DEMO.gr, 120], [DEMO.ar, 400], [DEMO.ag, 350], [DEMO.ow, 350]]) },
  { style: 'hatbox', label: 'Şokoladlı çiyələk qutusu', decor: ['lettuce'], lines: L([[DEMO.c, 600], [DEMO.s, 150]]) },
  { style: 'basket', label: 'Yay səbəti', decor: ['lettuce'], lines: L([[DEMO.ch, 300], [DEMO.s, 400], [DEMO.ap, 320], [DEMO.mh, 200], [DEMO.p, 200], [DEMO.ar, 380], [DEMO.ag, 330], [DEMO.ow, 380]]) },
];

if (webglOk()) boot();

function boot() {
  const K = getKit();
  let gallery = null;
  const getGallery = () => (gallery ||= new Gallery());

  // ---------- Hero ----------
  const heroArt = document.querySelector('#heroArt');
  if (heroArt) {
    heroArt.classList.add('is-3d');
    const holder = document.createElement('div');
    holder.className = 'hero-stage';
    heroArt.prepend(holder);
    const hero = new Stage(holder, { ao: !mobile, zoom: false, interactive: !mobile, autoRotateSpeed: 1.6, tight: 1.02, keyPos: OVERHEAD, sparkles: 80 });
    let i = 0;
    const label = heroArt.querySelector('.hero-label');
    const show = () => { const d = HERO_SHOW[i % HERO_SHOW.length]; hero.update(d); if (label) label.textContent = d.label; i++; };
    show();
    setInterval(() => { if (hero.visible && !document.hidden) show(); }, 6500);
  }

  // ---------- Konstruktor ----------
  const box = document.querySelector('#preview');
  const stageEl = document.querySelector('#stage3d');
  let builder = null;
  if (stageEl) {
    box.classList.add('is-3d');
    builder = new Stage(stageEl, { ao: !mobile });
    const $empty = document.querySelector('#stageEmpty');
    // ardıcıl +/- klikləri bir kadra yığılır: yalnız sonuncu tərkib hesablanır
    let next = null;
    const apply = (d) => {
      if (!next) requestAnimationFrame(() => { const last = next; next = null; builder.update(last); $empty.hidden = builder.bouquet.count > 0; });
      next = d;
    };
    window.addEventListener('bouquet:change', (e) => apply(e.detail));
    if (window.__fdBouquet) apply(window.__fdBouquet);
    const expandBtn = document.querySelector('#expand3d');
    const toggleExpand = () => {
      box.classList.toggle('expanded');
      expandBtn.textContent = box.classList.contains('expanded') ? '✕' : '⤢';
      document.body.classList.toggle('no-scroll', box.classList.contains('expanded'));
      builder.userZoomed = false;
      setTimeout(() => builder.resize(), 30);
    };
    expandBtn.addEventListener('click', toggleExpand);
    document.querySelector('#mb3d')?.addEventListener('click', toggleExpand);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.classList.contains('expanded')) toggleExpand(); });
  }

  // ---------- 3D ikonlar ----------
  const icons = new Map();
  let iconScene = null, iconSlot = null;
  const iconCam = new THREE.PerspectiveCamera(28, 1, 0.01, 50);
  function fruitIcon(f) {
    const shape = K.shapeOf(f);
    const key = 'f:' + shape + ':' + f.color;
    if (icons.has(key)) return icons.get(key);
    const g = getGallery();
    if (!iconScene) { iconScene = makeScene(g.renderer, 0); iconSlot = new THREE.Group(); iconScene.add(iconSlot); }
    iconSlot.clear();
    const obj = new THREE.Group();
    obj.add(K.builders[shape](f.color, mulberry32(Math.floor(hash(f.id + 'icon') * 1e9))));
    const inner = obj.children[0];
    if (['kiwi', 'orange', 'lemon', 'banana'].includes(shape)) { inner.rotation.y = 0; inner.position.y = 0; inner.children[0].rotation.set(1.15, 0, 0.12); }
    else if (shape === 'grape' || shape === 'blueberry' || shape === 'cherry' || shape === 'apple') obj.rotation.x = 0.25;
    else if (shape === 'strawberry' || shape === 'chocoStrawberry') obj.rotation.set(-0.3, 0.6, 0.15);
    else if (shape === 'pineapple') obj.rotation.x = 0.85;
    else obj.rotation.x = 0.45;
    iconSlot.add(obj);
    obj.updateMatrixWorld(true);
    const sph = new THREE.Box3().setFromObject(obj).getBoundingSphere(new THREE.Sphere());
    const d = sph.radius / Math.sin(THREE.MathUtils.degToRad(iconCam.fov / 2)) * 1.3;
    iconCam.aspect = 1; iconCam.updateProjectionMatrix();
    iconCam.position.set(sph.center.x, sph.center.y + d * 0.38, sph.center.z + d * 0.92);
    iconCam.lookAt(sph.center);
    const url = g.snapshot(iconScene, iconCam, 256, 256, 192, 1.08);
    icons.set(key, url);
    return url;
  }
  const pkgDemo = L([[DEMO.s, 75], [DEMO.m, 320], [DEMO.p, 120], [DEMO.k, 135], [DEMO.gd, 40], [DEMO.ar, 150], [DEMO.ag, 150], [DEMO.ow, 150]]);
  function pkgIcon(p) {
    const style = p ? K.packageStyle(p) : 'paper';
    const key = 'p:' + style;
    if (icons.has(key)) return icons.get(key);
    const g = getGallery();
    const scene = makeScene(g.renderer, 1024, OVERHEAD);
    const b = new Bouquet({ maxItems: 40 });
    b.update({ style, lines: pkgDemo });
    b.settle();
    scene.add(b.root);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const { mid, dist } = b.framing(1, 1.15);
    cam.position.set(dist * 0.45, mid + dist * 0.33, dist * 0.84);
    cam.lookAt(0, mid, 0);
    b.ground.visible = false;
    const url = g.snapshot(scene, cam, 320, 320, 200, 1.04);
    icons.set(key, url);
    return url;
  }

  // ---------- Hazır buketlər: qalereya ----------
  function mountProducts(products, fruits) {
    const g = getGallery();
    g.clear();
    document.querySelectorAll('[data-p3d]').forEach((el) => {
      const p = products.find((x) => x.id === el.dataset.p3d);
      if (!p) return;
      el.classList.add('is-3d');
      g.add(el, productDetail(p, fruits));
    });
  }

  // ---------- Məhsulun 3D baxışı (modal) ----------
  let viewer = null;
  function showProduct(container, p, fruits) {
    if (!viewer || viewer.container !== container) viewer = new Stage(container, { ao: !mobile });
    viewer.bouquet.reset();
    viewer.userZoomed = false;
    viewer.controls.autoRotate = true;
    requestAnimationFrame(() => viewer.resize());
    const d = productDetail(p, fruits);
    viewer.update(d);
    // naxış yuxarıdan daha yaxşı görünür
    viewer.camera.position.set(0, d.pattern && d.pattern.type !== 'mix' ? 6.2 : 1.8, d.pattern && d.pattern.type !== 'mix' ? 3.2 : 6.5);
    return d;
  }

  window.FD3D = {
    icon: (kind, o) => { try { return kind === 'fruit' ? fruitIcon(o) : pkgIcon(o); } catch (e) { console.warn(e); return null; } },
    mountProducts, showProduct, productDetail,
    shapeOf: (f) => K.shapeOf(f),
    styleOf: (pkg) => K.packageStyle(pkg),
    get viewer() { return viewer; },
    assemble: (which) => { const st = which === 'builder' ? builder : viewer; st?.assemble(); },
  };
  window.dispatchEvent(new Event('fd3d:ready'));
}

// avtomatik testlər üçün (tests/)
export { getKit, Bouquet, productDetail };
