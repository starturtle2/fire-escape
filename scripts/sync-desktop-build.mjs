import fs from 'node:fs';
import path from 'node:path';
import {brotliDecompressSync} from 'node:zlib';
import {createHash} from 'node:crypto';

const desktop = 'desktop';
const pages = 'docs';
const sourceHTML = fs.readFileSync(path.join(desktop, 'fire-escape.html'), 'utf8');
const script = sourceHTML.match(/src="\/(assets\/[^"]+\.js)(?:\?v=[a-f0-9]+)?"/)?.[1];
const styles = sourceHTML.match(/href="\/(assets\/[^"]+\.css)"/)?.[1];
if (!script || !styles) throw Error('Desktop entry assets missing.');

const original = fs.readFileSync(path.join(desktop, script), 'utf8');
const modelLoad = /([\w$]+)\.loadAsync\(new URL\("render\.glb",([\w$]+)\)\.href,([\w$]+)=>\{\3\.lengthComputable&&([\w$]+)\("학교 모델을 불러오는 중 · "\+Math\.round\(100\*\3\.loaded\/\3\.total\)\+"%"\)\}\)/;
if (!modelLoad.test(original)) throw Error('Desktop model loader was not recognized.');
const updated = original.replace(modelLoad, 'loadDesktopSchool($1,$2.href,$4)')
  .replace(/new URL\("\/assets\//g, 'new URL("./');
const entries = [...original.matchAll(/new URL\("\/(assets\/[^"]+)",import\.meta\.url\)/g)].map(match => match[1]);
const version = createHash('sha256').update(updated).digest('hex').slice(0, 12);
const bundle = 'assets/fire-escape-pages-' + version + '.js';
fs.copyFileSync(path.join(desktop, styles), path.join(pages, styles));
for (const asset of entries) fs.copyFileSync(path.join(desktop, asset), path.join(pages, asset));
fs.writeFileSync(path.join(pages, bundle), 'import {loadPackedModel as loadDesktopSchool} from "./desktop-school-loader.js";\n' + updated);

// Cached Pages entry documents can still request a previous bundle.
for (const name of fs.readdirSync(path.join(pages, 'assets'))) {
  if (/^fire-escape-(?:BtRHRrI1-pages|pages-[a-f0-9]{12})[.]js$/.test(name) && name !== path.basename(bundle)) {
    fs.writeFileSync(path.join(pages, 'assets', name), 'import "./' + path.basename(bundle) + '";\n');
  }
}

const hashedWorker = fs.readdirSync(path.join(pages, 'assets')).find(name => /^model-decode\.worker-.*\.js$/.test(name));
if (!hashedWorker) throw Error('School decoder worker missing. Run the Vite build first.');
const packedLoader = fs.readFileSync('src/explore/loadPackedModel.js', 'utf8')
  .replace('./model-decode.worker.js', './' + hashedWorker);
fs.writeFileSync(path.join(pages, 'assets/desktop-school-loader.js'), packedLoader);

const deployedHTML = sourceHTML.replace(/src="\/assets\/[^"]+\.js(?:\?v=[a-f0-9]+)?"/, 'src="./' + bundle + '"')
  .replace('/' + styles, './' + styles)
  .replace('href="./">학교 탐색으로', 'href="./school.html">학교 탐색으로');
const school = path.join(pages, 'school.html');
const index = path.join(pages, 'index.html');
const priorIndex = fs.readFileSync(index, 'utf8');
if (priorIndex.includes('id="pc"')) fs.writeFileSync(school, priorIndex);
if (!fs.existsSync(school)) throw Error('School exploration page missing.');
for (const name of ['fire-escape.html', 'index.html'])
  fs.writeFileSync(path.join(pages, name), deployedHTML);

for (const dir of ['audio', 'models/unified'])
  fs.cpSync(path.join(desktop, dir), path.join(pages, dir), {recursive: true});
const sourceModels = path.join(desktop, 'models/explore');
const models = path.join(pages, 'models/explore');
for (const name of ['collision.bin.gz', 'doors.json', 'navigation.json', 'elevator.json'])
  fs.copyFileSync(path.join(sourceModels, name), path.join(models, name));
const compressed = fs.readFileSync(path.join(sourceModels, 'render.glb.br'));
const model = brotliDecompressSync(compressed);
const parts = [];
for (let offset = 0; offset < compressed.length; offset += 20_000_000) {
  const file = 'model-' + String(parts.length + 1).padStart(2, '0') + '.bin';
  const bytes = compressed.subarray(offset, offset + 20_000_000);
  fs.writeFileSync(path.join(models, file), bytes);
  parts.push({file, bytes: bytes.length});
}
fs.writeFileSync(path.join(models, 'model-parts.json'), JSON.stringify({
  encoding: 'brotli',
  modelBytes: model.length,
  compressedBytes: compressed.length,
  sha256: createHash('sha256').update(model).digest('hex'),
  parts,
}) + '\n');
fs.copyFileSync(path.join(desktop, 'pai-emotion-preview.html'), path.join(pages, 'pai-emotion-preview.html'));
console.log('Pages entry from current desktop bundle:', script);
