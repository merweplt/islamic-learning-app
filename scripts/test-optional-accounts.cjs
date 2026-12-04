const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const cache = new Map();
function load(name) {
  const filename = path.resolve(root, name);
  if (cache.has(filename)) return cache.get(filename);
  const exports = {}; cache.set(filename, exports);
  const requireLocal = spec => {
    if (spec.endsWith('.json')) return require(path.resolve(path.dirname(filename), spec));
    if (spec === 'react') return { useEffect() {}, useSyncExternalStore() {} };
    if (spec === '@react-native-async-storage/async-storage') return { default: { async getItem() { return null; }, async setItem() {} } };
    if (/\.(jpg|png)$/.test(spec)) return 1;
    if (spec.startsWith('@/')) return load(`src/${spec.slice(2)}.ts`);
    if (spec.startsWith('.')) return load(path.relative(root, path.resolve(path.dirname(filename), spec.endsWith('.ts') ? spec : `${spec}.ts`)));
    return require(spec);
  };
  const code = ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, require: requireLocal, Date, Intl, setTimeout, clearTimeout, console }, { filename });
  return exports;
}

const { chunkedSecureStorage } = load('src/services/chunked-secure-storage.ts');
const { validAccountEmail, validAccountPassword, validEmailCode, accountError } = load('src/services/account-validation.ts');
test('optional accounts validate real email/password/code inputs without leaking provider errors',()=>{
 assert.ok(validAccountEmail('person@example.org'));assert.equal(validAccountEmail('not-an-email'),false);
 assert.ok(validAccountPassword('a strong password'));assert.equal(validAccountPassword('short'),false);assert.equal(validAccountPassword('x'.repeat(129)),false);
 assert.ok(validEmailCode('123456'));assert.equal(validEmailCode('123'),false);assert.equal(validEmailCode('abc123'),false);
 assert.ok(accountError({code:'invalid_credentials',message:'secret token'}).includes('hatalı'));assert.ok(!accountError({message:'secret token'}).includes('secret'));
});
test('large sessions commit atomically and failed writes retain the previous encrypted generation',async()=>{
 const records=new Map();let fail=false;const port={getItemAsync:async k=>records.get(k)??null,setItemAsync:async(k,v)=>{if(fail)throw Error('disk');assert.ok(Buffer.byteLength(v,'utf8')<=1800);assert.equal(Buffer.from(v,'utf8').toString('utf8'),v);records.set(k,v)},deleteItemAsync:async k=>{records.delete(k)}};
 const store=chunkedSecureStorage(port);const original='SESSION🌿ş'.repeat(900);await store.setItem('auth-session',original);assert.equal(await store.getItem('auth-session'),original);
 fail=true;await assert.rejects(store.setItem('auth-session','replacement'));fail=false;assert.equal(await store.getItem('auth-session'),original);
 await Promise.all([store.setItem('auth-session','first'),store.setItem('auth-session','second')]);assert.equal(await store.getItem('auth-session'),'second');
 await store.removeItem('auth-session');assert.equal(await store.getItem('auth-session'),null);assert.equal(records.size,0);
});
