const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createLoader } = require('./learning-content-tools.cjs');
const load = createLoader();
const { dailyWelcomeMessages: messages } = load('src/constants/daily-welcome-messages.ts');
const { localCalendarDay, welcomeForDate, welcomeForDay, watchLocalCalendarDay, MAX_CALENDAR_CHECK_MS } = load('src/services/daily-welcome.ts');
const approved = [
  'Bugün öğrendiğin bir dinî bilgiyi hayatına yansıtmaya çalış.',
  'Her yeni gün, imanımızı güçlendirmek ve güzel ahlakımızı geliştirmek için bir fırsattır.',
  "Kur'an'ın rehberliğinde bugün yeni bir şey öğren.",
  'Rabbini tanımaya, dinini öğrenmeye bugün bir adım daha yaklaş.',
  'Her gün bir dua, bir bilgi ve bir güzel davranışla yolculuğuna devam et.',
  'Namazı öğren, duanın anlamını keşfet, kalbini güzel bilgilerle besle.',
  'Her yeni gün, Rabbimize yakınlaşmak ve dinimizi daha iyi öğrenmek için yeni bir fırsattır.',
];

test('60 complete bilingual messages, unique stable IDs/texts, 12 balanced topics and approved copy', () => {
  assert.equal(messages.length,60);
  for (const field of ['id','tr','en']) {
    assert.ok(messages.every(message => typeof message[field]==='string' && message[field].trim()));
    assert.equal(new Set(messages.map(message=>message[field])).size,60,field+' unique');
  }
  for (const text of approved) assert.equal(messages.filter(message=>message.tr===text).length,1);
  assert.ok(!messages.some(message=>message.tr==="Bugün, Allah'ın rızasına giden yolda yeni bir adım at."));
  const topics=new Map();for (const message of messages) topics.set(message.topic,(topics.get(message.topic)||0)+1);
  assert.equal(topics.size,12);assert.ok([...topics.values()].every(count=>count===5));
});

test('same local day, fresh load and language changes preserve the message ID', () => {
  const first=new Date(2026,9,28,0,0,1);const last=new Date(2026,9,28,23,59,59);
  assert.equal(welcomeForDate(first).id,welcomeForDate(last).id);
  const fresh=createLoader()('src/services/daily-welcome.ts');
  assert.equal(fresh.welcomeForDate(last).id,welcomeForDate(first).id);
  const message=welcomeForDate(first);for(const language of ['tr','en','tr']) {
    assert.ok(message[language]);assert.equal(welcomeForDate(first).id,message.id);
  }
});

test('every consecutive 60-day window is unique; day 61 restarts even before the epoch', () => {
  for(const start of [new Date(2026,0,1),new Date(2026,11,15),new Date(2028,1,20),new Date(2025,10,25)]) {
    const ids=Array.from({length:61},(_,i)=>welcomeForDate(new Date(start.getFullYear(),start.getMonth(),start.getDate()+i,12)).id);
    assert.equal(new Set(ids.slice(0,60)).size,60);assert.equal(ids[0],ids[60]);
  }
});

test('month, year and leap boundaries advance by calendar days without resetting the cycle', () => {
  for(const [y,m,d]of [[2026,0,31],[2026,11,31],[2028,1,28],[2028,1,29],[2027,1,28]]) {
    const a=new Date(y,m,d,12);const b=new Date(y,m,d+1,12);
    assert.equal(localCalendarDay(b)-localCalendarDay(a),1);assert.notEqual(welcomeForDate(a).id,welcomeForDate(b).id);
  }
  assert.equal(welcomeForDate(new Date(2026,0,1)).id,'welcome-01');
  assert.throws(()=>welcomeForDate(new Date(NaN)),{ name: 'RangeError' });
  assert.throws(()=>welcomeForDay(1,[]),{ name: 'RangeError' });
  // A larger future pool does not require changing the selection algorithm.
  const extended=Array.from({length:90},(_,i)=>({id:String(i),tr:'tr'+i,en:'en'+i}));
  assert.equal(new Set(Array.from({length:90},(_,i)=>welcomeForDay(i,extended).id)).size,90);
});

function fakeClock(date) {
  let time=+date,active=true,sequence=0,listener;const timers=new Map();let created=0;
  const clock={now:()=>new Date(time),isActive:()=>active,setTimer(callback,delay){const id=++sequence;timers.set(id,{callback,at:time+delay,delay});created++;return id;},clearTimer:id=>timers.delete(id),subscribeActivity(callback){listener=callback;return()=>{listener=undefined;};}};
  return {clock,timers,get created(){return created;},setTime(date){time=+date;},signal(){listener?.();},active(value){active=value;listener?.();},advance(ms){const end=time+ms;for(;;){const next=[...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;time=next[1].at;timers.delete(next[0]);next[1].callback();}time=end;}};
}

test('midnight refreshes the visible day once; same-day checks do not emit extra updates', () => {
  const clock=fakeClock(new Date(2026,9,28,23,59,59));const seen=[];
  const stop=watchLocalCalendarDay(day=>seen.push(welcomeForDay(day).id),clock.clock);
  assert.equal(seen.length,1);assert.equal([...clock.timers.values()][0].delay,1000);
  clock.advance(1000);assert.equal(seen.length,2);assert.notEqual(seen[0],seen[1]);
  clock.advance(60*60*1000);assert.equal(seen.length,2);
  assert.ok(clock.created<=15,'no second-by-second polling');assert.equal(clock.timers.size,1);
  stop();assert.equal(clock.timers.size,0);
});

test('background pauses the timer; resume and web focus recheck the current date immediately', () => {
  const clock=fakeClock(new Date(2026,9,28,12));const seen=[];
  const stop=watchLocalCalendarDay(day=>seen.push(day),clock.clock);
  clock.active(false);assert.equal(clock.timers.size,0);
  clock.setTime(new Date(2026,9,29,10));clock.active(true);
  assert.equal(seen.length,2);assert.equal(seen[1],localCalendarDay(new Date(2026,9,29)));
  clock.setTime(new Date(2026,9,30,10));clock.signal();assert.equal(seen.length,3);
  clock.signal();assert.equal(seen.length,3);stop();clock.signal();assert.equal(seen.length,3);
});

test('manual clock changes recover at the bounded guard, including a backward date change', () => {
  const clock=fakeClock(new Date(2026,9,28,12));const seen=[];const stop=watchLocalCalendarDay(day=>seen.push(day),clock.clock);
  clock.setTime(new Date(2026,9,29,10));clock.advance(MAX_CALENDAR_CHECK_MS);
  assert.equal(seen.at(-1),localCalendarDay(new Date(2026,9,29)));
  clock.setTime(new Date(2026,9,27,10));clock.signal();assert.equal(seen.at(-1),localCalendarDay(new Date(2026,9,27)));
  stop();
});

test('device-local calendar survives DST changes and follows different device time zones', () => {
  const code=`const assert=require('node:assert/strict');const load=require('./scripts/learning-content-tools.cjs').createLoader();const s=load('src/services/daily-welcome.ts');const pairs=[[2026,2,7],[2026,2,8],[2026,9,24],[2026,10,1],[2028,1,28]];for(const [y,m,d]of pairs){const a=new Date(y,m,d,12),b=new Date(y,m,d+1,12);assert.equal(s.localCalendarDay(b)-s.localCalendarDay(a),1);assert.notEqual(s.welcomeForDate(a).id,s.welcomeForDate(b).id);}const instant=new Date('2026-01-01T01:00:00Z');console.log(JSON.stringify({day:s.localCalendarDay(instant),id:s.welcomeForDate(instant).id,hours:(new Date(2026,2,8,12)-new Date(2026,2,7,12))/3600000}));`;
  const run=zone=>JSON.parse(execFileSync(process.execPath,['-e',code],{cwd:require('node:path').resolve(__dirname,'..'),env:{...process.env,TZ:zone},encoding:'utf8'}));
  const istanbul=run('Europe/Istanbul'),newYork=run('America/New_York'),berlin=run('Europe/Berlin'),kiritimati=run('Pacific/Kiritimati');
  assert.equal(istanbul.day-newYork.day,1);assert.notEqual(istanbul.id,newYork.id);
  assert.equal(newYork.hours,23);assert.equal(istanbul.day,kiritimati.day);assert.ok(berlin.id);
});
