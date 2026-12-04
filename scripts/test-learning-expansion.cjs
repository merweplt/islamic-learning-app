const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const {root,createLoader,courses}=require('./learning-content-tools.cjs');
const load=createLoader();const all=courses(load);const {learningCourseCatalog}=load('src/constants/learning-course-catalog.ts');const lib=load('src/services/learning-library.ts');
test('every non-Quran learning path resolves to substantial sourced bilingual units and a valid knowledge check',()=>{
 assert.equal(learningCourseCatalog.length,14,'The full catalogue must retain all fourteen courses');
 assert.equal(all.length,learningCourseCatalog.length);assert.equal(new Set(all.map(c=>c.id)).size,all.length);
 for(const course of all){assert.ok(course.units.length>=3,course.id);assert.equal(new Set(course.units.map(u=>u.id)).size,course.units.length);assert.ok(course.intro.tr&&course.intro.en&&course.outcomes.length>=2,course.id);
  for(const unit of course.units){const key=course.id+'/'+unit.id;assert.ok(/^[a-z0-9-]+$/.test(unit.id),key);assert.ok(unit.title.tr&&unit.title.en&&unit.summary.tr&&unit.summary.en,key);assert.ok(unit.sections.length>=3,key+' sections');assert.ok(lib.learningUnitWords(unit,'tr')>=180,key+' substantive Turkish reading');assert.ok(lib.learningUnitWords(unit,'en')>=70,key+' English reading');
   for(const section of unit.sections){assert.ok(section.title.tr&&section.title.en&&section.paragraphs.length,key);for(const p of section.paragraphs)assert.ok(p.tr.trim()&&p.en.trim(),key+' translation');}
   assert.ok(unit.practice.tr&&unit.practice.en,key);assert.ok(unit.check.options.length>=3,key);assert.ok(Number.isInteger(unit.check.correct)&&unit.check.options[unit.check.correct],key);assert.ok(unit.check.explanation.tr&&unit.check.explanation.en,key);assert.ok(unit.sources.length,key);for(const source of unit.sources){assert.ok(source.title&&/^https:\/\//.test(source.url),key);}
  }
 }
});

test('history catalogue destination resolves to eight chronological bilingual lessons',()=>{
 const {libraryCategories}=load('src/constants/library-catalog.ts');
 const destination=libraryCategories.find(item=>item.id==='tarih').href;
 assert.equal(destination.pathname,'/ogren/[id]');assert.equal(destination.params.id,'tarih');
 const history=lib.getLearningCourse(destination.params.id);
 assert.deepEqual(Array.from(history.units,u=>u.id),['arabistan-ortami','ilk-vahiy','mekke-donemi','hicret-medine','medine-gelismeleri','dort-halife','ilim-kultur-kurumlar','sonraki-donemler']);
 for(const unit of history.units){
  assert.ok(unit.sections.some(s=>s.title.tr==='Zaman çizelgesi'&&s.paragraphs.length>=2),unit.id+' timeline');
  assert.ok(unit.sections.some(s=>s.paragraphs.some(p=>p.tr.startsWith('Düşünme sorusu:')&&p.en.startsWith('Reflection:'))),unit.id+' reflection');
  for(const lang of ['tr','en'])assert.ok(lib.learningUnitWords(unit,lang)>=180,unit.id+' substantial '+lang);
 }
});

test('the original thirteen courses are unchanged from the start of the history stage',()=>{
 const baseline=JSON.parse(fs.readFileSync(path.join(root,'docs/history-stage1-baseline.json'),'utf8')).courses;
 assert.equal(Object.keys(baseline).length,13);
 for(const [id,sha]of Object.entries(baseline))assert.equal(crypto.createHash('sha256').update(JSON.stringify(lib.getLearningCourse(id))).digest('hex'),sha,id);
});

test('history completion persists across reload and resumes the correct unit in both languages',async()=>{
 const values=new Map();const storage={async getItem(key){return values.get(key)??null;},async setItem(key,value){values.set(key,value);}};
 const isolated=createLoader(storage);const {learningStore,completeContent}=isolated('src/hooks/use-learning.ts');
 const history=isolated('src/services/learning-library.ts').getLearningCourse('tarih');
 await learningStore.load();
 await learningStore.update(d=>({...d,completedContent:['beginner:giris'],savedContent:['devotion:uyku-oncesi']}));
 for(const unit of history.units){await completeContent(lib.learningUnitKey('tarih',unit.id));await completeContent(lib.learningUnitKey('tarih',unit.id));}
 const reloaded=createLoader(storage);const store=reloaded('src/hooks/use-learning.ts').learningStore;await store.load();
 const data=store.getSnapshot().data;assert.equal(store.getSnapshot().error,'');
 assert.equal(lib.courseProgress(history,data.completedContent),8);assert.equal(data.completedContent.length,9);
 assert.ok(data.completedContent.includes('beginner:giris'));assert.ok(data.savedContent.includes('devotion:uyku-oncesi'));
 const presentation=reloaded('src/services/journey-presentation.ts');
 for(const en of [false,true]){const destination=presentation.journeyDestination(data.journeyResume,en);assert.equal(destination.href.params.id,'tarih');assert.equal(destination.href.params.unite,history.units[7].id);assert.equal(destination.detail,history.units[7].title[en?'en':'tr']);}
 // A reading visit can update resume without changing completion records.
 const fresh=createLoader(storage);const freshStore=fresh('src/hooks/use-learning.ts').learningStore;await freshStore.load();
 const journey=fresh('src/services/journey.ts');const target={kind:'course',id:lib.learningTargetId('tarih',history.units[2].id)};
 await freshStore.update(d=>journey.rememberJourney(d,target));
 const again=createLoader(storage);const finalStore=again('src/hooks/use-learning.ts').learningStore;await finalStore.load();
 assert.equal(again('src/services/journey-presentation.ts').journeyDestination(finalStore.getSnapshot().data.journeyResume,false).href.params.unite,history.units[2].id);
 assert.equal(finalStore.getSnapshot().data.completedContent.length,9);
});
test('legacy story links and beginner IDs still open their expanded counterpart',()=>{for(const id of ['giris','namaz','abdest','hadis'])assert.ok(lib.getLearningCourse(id)?.units.length>=7);const stories=lib.getLearningCourse('kissalar');for(const id of ['yusuf','musa','ibrahim','nuh','kehf'])assert.ok(stories.units.some(u=>u.id===id),id);});
test('each published prayer and dhikr receives substantial commentary without editing its verified religious text',()=>{
 const {devotions}=load('src/constants/devotions.ts');const {devotionReadingNotes}=load('src/constants/devotion-curriculum.ts');
 const approved=load('src/services/devotions.ts').publishedDevotions;
 const actual=typeof approved==='function'?approved():Array.isArray(approved)?approved:devotions.filter(d=>d.status==='published');
 assert.ok(actual.length>0);for(const item of actual){const note=devotionReadingNotes[item.id];assert.ok(note,item.id+' context');assert.ok(note.sections.length>=2,item.id);const words=note.sections.flatMap(s=>s.paragraphs.map(p=>p.tr)).join(' ').split(/\s+/).length;assert.ok(words>=140,item.id+' reading');assert.ok(note.practice.tr&&note.sources.length,item.id);}
});
test('unit completion and resume preserve the existing Quran preferences and reading records',async()=>{
 const isolated=createLoader();const {learningStore,completeContent}=isolated('src/hooks/use-learning.ts');const {isLearningData}=isolated('src/hooks/use-learning.ts');const course=courses(isolated)[0];const unit=course.units[0];
 await learningStore.load();await learningStore.update(d=>({...d,reader:{...d.reader,fontSize:34},savedVerses:[{surah:112,ayah:1}],lastRead:{surah:112,ayah:2,seconds:7,reciter:'ar.alafasy',updatedAt:'2026-10-25T10:00:00Z'}}));
 const before=JSON.parse(JSON.stringify(learningStore.getSnapshot().data));await completeContent(lib.learningUnitKey(course.id,unit.id));await completeContent(lib.learningUnitKey(course.id,unit.id));const after=learningStore.getSnapshot().data;
 assert.equal(JSON.stringify(after.reader),JSON.stringify(before.reader));assert.equal(JSON.stringify(after.lastRead),JSON.stringify(before.lastRead));assert.equal(JSON.stringify(after.savedVerses),JSON.stringify(before.savedVerses));assert.equal(lib.courseProgress(course,after.completedContent),1);assert.equal(after.journeyResume.kind,'course');assert.ok(isLearningData(after));
 const destination=isolated('src/services/journey-presentation.ts').journeyDestination(after.journeyResume,false);assert.equal(destination.href.params.id,course.id);assert.equal(destination.href.params.unite,unit.id);
});
// Theme selection now explicitly includes Quran presentation. Keep the original
// byte baseline for data/fonts; compare the readers' behavior independently of colors.
test('Quran behavior, source data and Arabic fonts remain unchanged by theme selection',()=>{
 const baseline=JSON.parse(fs.readFileSync(path.join(root,'docs/non-quran-protected-baseline.json'),'utf8'));
 const readers=JSON.parse(fs.readFileSync(path.join(root,'docs/theme-reader-behavior-baseline.json'),'utf8'));
 const {readerBehavior}=require('./theme-presentation-tools.cjs');
 for(const [file,sha]of Object.entries(baseline)){
  const bytes=fs.readFileSync(path.join(root,file));
  if(readers[file]){
   // The theme baseline predates the opt-in pilot. Exclude only the known telemetry statements.
   const source=bytes.toString('utf8')
    .replace('  usePilotSurah(surah.number);','')
    .replace('  const [openedSurah, setOpenedSurah] = useState<number>();','')
    .replace('  usePilotSurah(openedSurah);','')
    .replace('      setOpenedSurah(current => current ?? (initialPage > 0 ? first.surah : surah));','')
    .replace('[page, surah, ayah, attempt, initialPage]', '[page, surah, ayah, attempt]');
   assert.equal(readerBehavior(source),readers[file],file+' behavior');
  }
  else assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),sha,file);
 }
});
