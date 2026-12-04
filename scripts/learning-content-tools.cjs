const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');const ts=require('typescript');
const root=path.resolve(__dirname,'..');
function createLoader(storage={async getItem(){return null},async setItem(){}}){
 const cache=new Map();
 function load(name){const filename=path.resolve(root,name);if(cache.has(filename))return cache.get(filename);const exports={};cache.set(filename,exports);
  const requireLocal=spec=>{
   if(/\.(jpg|png|ttf)$/.test(spec))return 1;
   if(spec==='react')return {useEffect(){},useSyncExternalStore(){}};
   if(spec==='@react-native-async-storage/async-storage')return {__esModule:true,default:storage};
   let resolved=spec.startsWith('@/')?path.join(root,'src',spec.slice(2)):spec.startsWith('.')?path.resolve(path.dirname(filename),spec):null;
   if(resolved){if(spec.endsWith('.json'))return JSON.parse(fs.readFileSync(resolved,'utf8'));if(!resolved.endsWith('.ts'))resolved+='.ts';return load(path.relative(root,resolved));}
   return require(spec);
  };
  const code=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(code,{exports,require:requireLocal,Date,Intl,console,setTimeout,clearTimeout,fetch,AbortSignal},{filename});return exports;
 }
 return load;
}
function courses(load=createLoader()){const {learningCourseCatalog}=load('src/constants/learning-course-catalog.ts');const {getLearningCourse}=load('src/services/learning-library.ts');return learningCourseCatalog.map(item=>getLearningCourse(item.id)).filter(Boolean);}
module.exports={root,createLoader,courses};
if(require.main===module){const load=createLoader();const all=courses(load);const {learningUnitWords}=load('src/services/learning-library.ts');const report=all.map(course=>({id:course.id,title:course.title.tr,units:course.units.length,wordsTr:course.units.reduce((sum,u)=>sum+learningUnitWords(u,'tr'),0),wordsEn:course.units.reduce((sum,u)=>sum+learningUnitWords(u,'en'),0),sources:new Set(course.units.flatMap(u=>u.sources.map(s=>s.url))).size}));console.log(JSON.stringify(report,null,2));if(process.argv.includes('--write'))fs.writeFileSync(path.join(root,'docs/non-quran-content-counts.json'),JSON.stringify(report,null,2));}
