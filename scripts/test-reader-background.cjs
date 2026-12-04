const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

test('slideshow advances with reduced motion, survives audio rerenders and pauses in background', () => {
  const states = [], refs = [], effects = [], intervals = new Map();
  let stateIndex = 0, refIndex = 0, effectIndex = 0, nextId = 0, appStateChanged;
  const react = {
    useState(initial) { const i = stateIndex++; if (!(i in states)) states[i] = initial; return [states[i], value => { states[i] = value; }]; },
    useRef(initial) { const i = refIndex++; return refs[i] ??= { current: initial }; },
    useEffect(run, deps) {
      const i = effectIndex++, prev = effects[i];
      if (prev && deps.every((v, n) => Object.is(v, prev.deps[n]))) return;
      prev?.cleanup?.(); effects[i] = { deps, cleanup: run() };
    },
  };
  const modules = {
    react,
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    'react-native': {
      View: 'View', StyleSheet: { absoluteFill: { position: 'absolute' } },
      AccessibilityInfo: { isReduceMotionEnabled: async () => true, addEventListener: () => ({ remove() {} }) },
      AppState: { addEventListener: (_event, callback) => { appStateChanged = callback; return { remove() {} }; } },
    },
    'expo-image': { Image: 'Image' },
    'expo-asset': { Asset: { fromModule: () => ({ downloadAsync: () => new Promise(() => {}) }) } },
    'expo-linear-gradient': { LinearGradient: 'Gradient' },
    '@/constants/reader': { landscapes: [0, 1, 2, 3].map(source => ({ source, id: String(source), colors: ['#000000', '#FFFFFF'] })) },
  };
  const exports = {};
  const source = fs.readFileSync('src/components/reader-background.tsx', 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(js, {
    exports, require: id => { assert.ok(modules[id], id); return modules[id]; },
    setInterval: (fn, ms) => { const id = ++nextId; intervals.set(id, { fn, ms }); return id; },
    clearInterval: id => intervals.delete(id), setTimeout, clearTimeout, console,
  });
  const render = (scene, onScene, automatic = true) => {
    stateIndex = refIndex = effectIndex = 0;
    return exports.default({ scene, onScene, automatic });
  };
  const changes = [];
  const tree = render(3, value => changes.push(value));
  assert.equal(intervals.size, 1);
  const timer = [...intervals.values()][0]; assert.equal(timer.ms, 20000);
  timer.fn(); assert.deepEqual(changes, [0]);
  const image = tree.props.children.find(child => child?.type === 'Image');
  assert.equal(image.props.transition, 0, 'reduced motion removes animated fading');
  render(1, value => changes.push(value));
  assert.equal([...intervals.values()][0], timer, 'audio rerenders do not restart the countdown');
  timer.fn(); assert.deepEqual(changes, [0, 2], 'timer uses current scene/callback');
  appStateChanged('background'); render(1, value => changes.push(value)); assert.equal(intervals.size, 0);
  appStateChanged('active'); render(1, value => changes.push(value)); assert.equal(intervals.size, 1);
  render(1, value => changes.push(value), false); assert.equal(intervals.size, 0, 'explicit off stops the slideshow');
  for (const effect of effects) effect.cleanup?.();
});
