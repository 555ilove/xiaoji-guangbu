const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const appRoot = path.join(root, 'miniprogram');
const appJson = JSON.parse(fs.readFileSync(path.join(appRoot, 'app.json'), 'utf8'));

function validateWxml(file) {
  const source = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const stack = [];
  const tags = source.match(/<\/?[a-zA-Z][^>]*>/g) || [];
  for (const tag of tags) {
    const closing = tag.startsWith('</');
    const selfClosing = /\/\s*>$/.test(tag);
    const name = tag.match(/^<\/?([a-zA-Z0-9-]+)/)[1];
    if (closing) {
      const open = stack.pop();
      assert.equal(open, name, `${path.relative(root, file)} closes ${name} while ${open} is open`);
    } else if (!selfClosing) {
      stack.push(name);
    }
  }
  assert.deepEqual(stack, [], `${path.relative(root, file)} has unclosed tags`);
}

function validateBindings(file) {
  const source = fs.readFileSync(file, 'utf8');
  const bindings = [...source.matchAll(/\b(?:bind|catch)(?:tap|input|change|confirm)="([^"]+)"/g)]
    .map(match => match[1]);
  return [...new Set(bindings)];
}

global.wx = { getStorageSync() { return ''; } };

function assertPageBindings(page) {
  const wxml = path.join(appRoot, `${page}.wxml`);
  const bindings = validateBindings(wxml);
  let definition = null;
  global.Page = value => { definition = value; };
  const modulePath = path.join(appRoot, `${page}.js`);
  delete require.cache[modulePath];
  require(modulePath);
  assert.ok(definition, `Page() not called by ${page}.js`);
  for (const binding of bindings) {
    assert.equal(typeof definition[binding], 'function', `${page}.wxml references missing handler ${binding}`);
  }
}

for (const page of appJson.pages) {
  const base = path.join(appRoot, page);
  for (const extension of ['js', 'json', 'wxml', 'wxss']) {
    assert.equal(fs.existsSync(`${base}.${extension}`), true, `missing ${page}.${extension}`);
  }
  validateWxml(`${base}.wxml`);
  assertPageBindings(page);
}

const componentWxml = path.join(appRoot, 'components/bottom-nav/index.wxml');
validateWxml(componentWxml);
let componentDefinition = null;
global.Component = value => { componentDefinition = value; };
require(path.join(appRoot, 'components/bottom-nav/index.js'));
for (const binding of validateBindings(componentWxml)) {
  assert.equal(typeof componentDefinition.methods[binding], 'function', `bottom-nav references missing handler ${binding}`);
}

const entry = JSON.parse(fs.readFileSync(path.join(root, 'project.config.json'), 'utf8'));
assert.equal(entry.miniprogramRoot, 'miniprogram/');
assert.equal(entry.compileType, 'miniprogram');

const cloudFunctions = ['api', 'login', 'catalog', 'bangumi', 'reminder'];
for (const name of cloudFunctions) {
  const base = path.join(root, 'cloudfunctions', name);
  assert.equal(fs.existsSync(path.join(base, 'index.js')), true);
  assert.equal(fs.existsSync(path.join(base, 'package.json')), true);
}

const expectedAssets = ['river.jpg', 'cinema.jpg', 'anime.jpg', 'gym.jpg', 'food.jpg', 'run.jpg'];
for (const asset of expectedAssets) {
  assert.equal(fs.existsSync(path.join(appRoot, 'assets', asset)), true, `missing asset ${asset}`);
}

console.log('MINIPROGRAM STATIC STRUCTURE PASS');
