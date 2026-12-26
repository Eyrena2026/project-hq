import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path: string) => readFileSync(path, 'utf8');

test('the app header uses the approved full brand and mascot', () => {
  const app = read('src/App.tsx');
  assert.match(app, /brand-title">Hornys <span>Azure<\/span> Manager/);
  assert.match(app, /className="brand-mascot" src="\/hornys-mascot\.png"/);
  assert.match(app, /eyebrow='HORNYS AZURE MANAGER'/);
  assert.doesNotMatch(app, /Project HQ/);
});

test('web and Android metadata use the official product name', () => {
  const html = read('index.html');
  const capacitor = read('capacitor.config.ts');
  const pkg = JSON.parse(read('package.json'));
  assert.match(html, /<title>Hornys Azure Manager<\/title>/);
  assert.match(capacitor, /appName: 'Hornys Azure Manager'/);
  assert.match(capacitor, /appId: 'com\.personal\.projecthq'/);
  assert.equal(pkg.name, 'hornys-azure-manager');
  assert.equal(pkg.version, '1.2.0');
});

test('the brand mascot is a transparent PNG asset', () => {
  const path = 'public/hornys-mascot.png';
  assert.equal(existsSync(path), true);
  const png = readFileSync(path);
  assert.deepEqual([...png.subarray(0, 8)], [137,80,78,71,13,10,26,10]);
  assert.equal(png.readUInt32BE(16), 240);
  assert.equal(png.readUInt32BE(20), 174);
  assert.equal(png[25], 3);
  assert.notEqual(png.indexOf(Buffer.from('tRNS')), -1);
});

test('mascot sizing and narrow-screen typography are defined', () => {
  const css = read('src/styles.css');
  assert.match(css, /\.azure-header-composition \.brand-mascot/);
  assert.match(css, /@media\(max-width:420px\)/);
  assert.match(css, /@media\(max-width:350px\)/);
  assert.match(css, /color-scheme:dark/);
});
