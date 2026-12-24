// Brauzersiz yükləmə: public/js və vendor müvəqqəti qovluğa köçürülür, canvas/DOM əvəzlənir.
// Heç nə quraşdırılmır və data/ qovluğuna toxunulmur.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const ctx = () => new Proxy({}, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'getImageData' || k === 'createImageData') return (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4) });
    return () => ({ addColorStop() {} });
  },
});

export async function load() {
  const dir = mkdtempSync(path.join(tmpdir(), 'fd-test-'));
  cpSync(path.join(root, 'public', 'js'), path.join(dir, 'js'), { recursive: true });
  cpSync(path.join(root, 'public', 'vendor'), path.join(dir, 'vendor'), { recursive: true });
  writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
  mkdirSync(path.join(dir, 'node_modules', 'three'), { recursive: true });
  writeFileSync(path.join(dir, 'node_modules', 'three', 'package.json'), '{"type":"module","main":"index.js"}');
  writeFileSync(path.join(dir, 'node_modules', 'three', 'index.js'), "export * from '../../vendor/three.module.min.js';\n");

  globalThis.window = { devicePixelRatio: 1 };
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: (kind) => (kind === '2d' ? ctx() : null) }) };
  new Function('window', readFileSync(path.join(root, 'public', 'js', 'recipes.js'), 'utf8'))(globalThis.window);

  const imp = (f) => import(pathToFileURL(path.join(dir, f)).href);
  const app = await imp('js/bouquet3d.js');
  const layout = await imp('js/layout.js');
  const THREE = await imp('node_modules/three/index.js');
  const { catalog } = createRequire(import.meta.url)(path.join(root, 'catalog.js'));
  rmSync(dir, { recursive: true, force: true });
  return { ...app, layout, THREE, catalog: catalog() };
}
