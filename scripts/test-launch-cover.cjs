const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

test('returning users keep the welcome until Start; timers do not bypass it or replace the destination', () => {
  let finished = false, hideCalls = 0, firstRender = true;
  const timers = [], cleanups = [];
  const session = { ready: true, completed: true };
  function Welcome() {}
  const modules = {
    '@/hooks/use-theme': { useAppTheme: () => ({ colors: { surface: '#FFFFFF' } }) },
    '@/hooks/use-welcome-session': { useWelcomeSession: () => session },
    './welcome-screen': { __esModule: true, default: Welcome },
    './analytics-welcome-prompt': { __esModule: true, default: function AnalyticsWelcomePrompt() {} },
    react: { useState: () => [finished, value => { finished = value; }], useEffect: run => { if (firstRender) cleanups.push(run()); } },
    'react-native': { View: 'View', StyleSheet: { absoluteFill: { position: 'absolute' } } },
    'expo-splash-screen': { hideAsync: () => { hideCalls++; return Promise.resolve(); } },
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
  };
  const exports = {};
  const js = ts.transpileModule(fs.readFileSync('src/components/launch-cover.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(js, { exports, require: id => { assert.ok(modules[id], id); return modules[id]; }, setTimeout: callback => { timers.push(callback); return timers.length; }, clearTimeout() {} });
  const destination = { route: '/okuyucu', ayah: 3 };
  const render = () => { const tree = exports.default({ children: destination }); firstRender = false; return tree; };
  let tree = render();
  assert.equal(tree.props.children[1].props.children.type, Welcome);
  assert.equal(tree.props.children[0].props.accessibilityElementsHidden, true);
  for (const timer of timers) timer();
  assert.ok(hideCalls > 0);
  tree = render(); assert.ok(tree.props.children[1], 'welcome survives the native splash fallback timer');
  tree.props.children[1].props.children.props.onStarted();
  tree = render(); assert.equal(tree.props.children[1], false);
  assert.equal(tree.props.children[0].props.children, destination);
  assert.equal(tree.props.children[0].props.accessibilityElementsHidden, false);
  assert.equal(session.completed, true, 'saved welcome state is not reset');
  for (const cleanup of cleanups) cleanup?.();
});
