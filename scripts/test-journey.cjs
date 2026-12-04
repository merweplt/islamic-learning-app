const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');const ts=require('typescript');
const root=path.resolve(__dirname,'..');
function environment(initial=new Map(), intl=Intl) {
 const records=new Map(initial);let fail=false;const cache=new Map();
 const storage={async getItem(k){return records.get(k)??null},async setItem(k,v){if(fail)throw Error('disk full');await new Promise(r=>setTimeout(r,1));records.set(k,v)},async removeItem(k){if(fail)throw Error('disk full');records.delete(k)}};
 function load(file){const filename=path.resolve(root,file);if(cache.has(filename))return cache.get(filename);const exports={};cache.set(filename,exports);
 const requireLocal=spec=>{if(spec==='react')return {useEffect(){},useSyncExternalStore(_subscribe,get){return get()}};if(spec==='@react-native-async-storage/async-storage')return {__esModule:true,default:storage};if(/\.(jpg|png)$/.test(spec))return 1;const local=spec.startsWith('@/')?path.join(root,'src',spec.slice(2)):spec.startsWith('.')?path.resolve(path.dirname(filename),spec):null;if(local)return spec.endsWith('.json')?JSON.parse(fs.readFileSync(local,'utf8')):load(local+'.ts');return require(spec)};
 const code=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInNewContext(code,{exports,require:requireLocal,Date,Intl:intl,setTimeout,clearTimeout,console,fetch,AbortSignal},{filename});return exports;}
 return {records,load,setFailure(value){fail=value}};
}
test('activity times render without RelativeTimeFormat on mobile runtimes',()=>{
 const fallback=environment(new Map(),{DateTimeFormat:Intl.DateTimeFormat}).load('src/services/journey-presentation.ts').activityTime;
 const native=environment().load('src/services/journey-presentation.ts').activityTime;
 const now=new Date('2026-10-28T12:00:00Z');
 for(const [minutes,tr,en] of [[0,'Az önce','Just now'],[1,'1 dakika önce','1 minute ago'],[59,'59 dakika önce','59 minutes ago'],[60,'1 saat önce','1 hour ago'],[1439,'23 saat önce','23 hours ago'],[1440,'dün','yesterday'],[2880,'evvelsi gün','2 days ago'],[10079,'6 gün önce','6 days ago']]){
  const at=new Date(+now-minutes*60000).toISOString();assert.equal(fallback(at,now,false),tr);assert.equal(fallback(at,now,true),en);
  assert.equal(fallback(at,now,false),native(at,now,false));assert.equal(fallback(at,now,true),native(at,now,true));
 }
 const old='2026-10-01T12:00:00Z';for(const en of [false,true])assert.equal(fallback(old,now,en),native(old,now,en));
});

test('calendar month uses Istanbul boundaries and never dates legacy completions',()=>{
 const env=environment();const j=env.load('src/services/journey.ts');const data={journal:[{id:'old',createdAt:'2026-09-30T20:59:59Z'},{id:'new',createdAt:'2026-09-30T21:00:00Z'}],completedContent:['tajwid:med']};
 assert.equal(j.monthlyJourney(data,[],new Date('2026-10-01T12:00:00Z')).note,1);assert.equal(j.monthlyJourney(data,[],new Date('2026-10-01T12:00:00Z')).lesson,0);
 const one=j.addJourneyEvent(data,'reading',{kind:'verse',id:'112',position:1},new Date('2026-10-01T01:00:00Z'));
 const twice=j.addJourneyEvent(one,'reading',{kind:'verse',id:'112',position:2},new Date('2026-10-01T02:00:00Z'));assert.equal(twice.journeyEvents.length,1);
 const tomorrow=j.addJourneyEvent(twice,'reading',{kind:'verse',id:'112'},new Date('2026-10-02T01:00:00Z'));assert.equal(tomorrow.journeyEvents.length,2);
});
test('real saves persist dates, deduplicate concurrent completion and preserve existing records',async()=>{
 const env=environment();const learning=env.load('src/hooks/use-learning.ts');await learning.learningStore.load();
 await learning.addJournalEntry('Existing note','test');
 const outcomes=await Promise.all([learning.completeContent('tajwid:med'),learning.completeContent('tajwid:med')]);
 assert.deepEqual(outcomes,[true,false]);
 await learning.saveReadingPosition({surah:112,ayah:2,seconds:4,reciter:'ar.alafasy',updatedAt:new Date().toISOString()});await learning.saveReadingPosition({surah:112,ayah:3,seconds:8,reciter:'ar.alafasy',updatedAt:new Date().toISOString()});
 const data=learning.learningStore.getSnapshot().data;assert.equal(data.completedContent.length,1);assert.equal(data.journeyEvents.length,2);assert.equal(data.journeyResume.position,3);assert.equal(data.journal[0].text,'Existing note');
 const reopened=environment(env.records).load('src/hooks/use-learning.ts');await reopened.learningStore.load();assert.equal(reopened.learningStore.getSnapshot().data.journeyResume.position,3);
 assert.equal(await reopened.completeContent('tajwid:med'),false);
 const previous=JSON.stringify(data);env.setFailure(true);await assert.rejects(learning.completeContent('tajwid:gunne'));assert.equal(JSON.stringify(learning.learningStore.getSnapshot().data),previous);
});
test('resume resolves the precise real verse, page, chapter and lesson routes',()=>{
 const env=environment();const {journeyDestination}=env.load('src/services/journey-presentation.ts');
 for(const [target,route,param,value] of [[{kind:'verse',id:'112',position:3},'/okuyucu','ayet',3],[{kind:'book',id:'42'},'/oku','sayfa',42],[{kind:'siyer',id:'cocukluk'},'/siyer','bolum','cocukluk'],[{kind:'story',id:'yusuf'},'/kissalar','bolum','yusuf'],[{kind:'elifba',id:'harekeler'},'/elifba','bolum','harekeler'],[{kind:'tajwid',id:'med'},'/tecvid','bolum','med']]){const item=journeyDestination(target,false);assert.equal(item.href.pathname,route);assert.equal(item.href.params[param],value)}
 assert.equal(journeyDestination({kind:'tajwid',id:'invented'},false),null);assert.equal(journeyDestination({kind:'verse',id:'112',position:5},false),null);
});
test('photo and profile writes serialize, survive reload, reject unsafe URLs and keep learning on sign-out',async()=>{
 const env=environment(new Map([['@ayetiz/learning/v1','preserved']]));const profile=env.load('src/hooks/use-local-profile.ts');
 const image='data:image/png;base64,iVBORw0KGgo=';await Promise.all([profile.saveLocalProfile('Elif','elif@example.org'),profile.saveProfilePhoto(image)]);assert.equal(profile.useLocalProfile().profile.photoUri,image);
 await profile.saveLocalProfile('Elif Yılmaz','elif@example.org');assert.equal(profile.useLocalProfile().profile.photoUri,image);
 const reopened=environment(env.records).load('src/hooks/use-local-profile.ts');await reopened.loadLocalProfile();assert.equal(reopened.useLocalProfile().profile.name,'Elif Yılmaz');assert.equal(reopened.useLocalProfile().profile.photoUri,image);
 await assert.rejects(profile.saveProfilePhoto('https://untrusted.invalid/image.jpg'));await assert.rejects(profile.saveProfilePhoto('data:image/svg+xml;base64,PHN2Zz4='));
 env.setFailure(true);await assert.rejects(profile.saveProfilePhoto(null));assert.equal(profile.useLocalProfile().profile.photoUri,image);env.setFailure(false);
 await profile.signOutLocalProfile();assert.equal(env.records.get('@ayetiz/learning/v1'),'preserved');assert.equal(profile.useLocalProfile().profile,null);
});
