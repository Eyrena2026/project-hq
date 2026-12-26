import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

test('the app header keeps the brand name without duplicating the mascot', () => {
  const app = read('src/App.tsx');
  assert.match(app, /brand-title">Hornys <span>Azure<\\/span> Manager/);
  assert.doesNotMatch(app, /brand-mascot|hornys-mascot\\.png/);
  assert.match(app, /eyebrow='HORNYS AZURE MANAGER'/);
  assert.doesNotMatch(app, /Project HQ/);
});

test('web and Android metadata use the official product name', () => {
  const html = read('index.html');
  const capacitor = read('capacitor.config.ts');
  const pkg = JSON.parse(read('package.json'));
  assert.match(html, /<title>Hornys Azure Manager<\\/title>/);
  assert.ok(capacitor.includes("appId: 'com.personal.projecthq'"));
  assert.equal(pkg.name, 'hornys-azure-manager');
  assert.equal(pkg.version, '1.2.8');
});

test('the brand mascot is a square transparent PNG asset', () => {
  const path = 'public/hornys-mascot.png';
  assert.equal(existsSync(path), true);
  const png = readFileSync(path);
  assert.deepEqual([...png.subarray(0, 8)], [137,80,78,71,13,10,26,10]);
  assert.equal(png.readUInt32BE(16), 256);
  assert.equal(png.readUInt32BE(20), 256);
  assert.equal(png[25], 3);
  assert.notEqual(png.indexOf(Buffer.from('tRNS')), -1);
});

test('Android launcher foreground is written after Capacitor sync without extra inset', () => {
  const script = read('scripts/generate-android-icon.py');
  const workflow = read('.github/workflows/android-apk.yml');
  assert.match(script, /getchannel\("A"\)\.getbbox\(\)/);
  assert.match(script, /target_width = round\(size \* 0\.60\)/);
  assert.match(script, /--android-resources/);
  assert.match(workflow, /@capacitor\\/assets generate --android/);
  assert.match(workflow, /versionCode 116/);
  assert.match(workflow, /versionName "1.2.8"/);
  assert.match(workflow, /Apply full-size adaptive launcher foreground/);
});

test('dark system controls remain enabled', () => {
  const css = read('src/styles.css');
  assert.match(css, /color-scheme:dark/);
});
