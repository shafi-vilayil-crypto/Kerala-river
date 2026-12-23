// Checks the team server. Start it first (npm run team), then: npm test
import { newCode, BLOOM } from '../src/rules.js';
const base=process.env.PONMAN||'127.0.0.1:8787', nap=(ms)=>new Promise(r=>setTimeout(r,ms)), open=new Set(), key=(n)=>String(n).repeat(32).slice(0,32);
const code=newCode(); let ok=0,bad=0; const t=(n,c,x='')=>{c?ok++:bad++; console.log(c?'ok  ':'FAIL',n,c?'':JSON.stringify(x))};
// Waits, and then until the server has answered every bird, so that a busy computer does not fail the test.
let turn=Promise.resolve(); const wait=async(ms)=>{ await nap(ms); await (turn=turn.then(settle)); await nap(60); };
async function settle(){ for(const b of open){ const end=Date.now()+8000, till=async(f)=>{while(!f()&&b.closed===undefined&&Date.now()<end) await nap(10)}; await till(()=>b.last.ok||b.last.no); if(!b.last.ok||b.w.readyState!==1){ if(b.closed!==undefined) open.delete(b); continue; } const n=b.whos; b.w.send(JSON.stringify({t:'away',v:!!b.away})); await till(()=>b.whos>n); } }
function join(k,name,make,c=code){const w=new WebSocket(`ws://${base}/api/room/${c}`), b={w,log:[],last:{},whos:0}; open.add(b); w.onopen=()=>w.send(JSON.stringify({t:'hi',key:key(k),name,team:'Test Otters',make})); w.onmessage=e=>{const m=JSON.parse(e.data); b.log.push(m); b.last[m.t]=m; if(m.t==='who') b.whos++}; w.onclose=e=>{b.closed=e.code}; b.send=m=>{ if(m.t==='away') b.away=m.v; w.send(JSON.stringify(m)); }; return b;}
const r=await fetch(`http://${base}/api/board`); t('board answers',r.ok);
const no=join('9','X',false); await wait(700); t('unknown team refused',no.last.no?.why==='none',no.log);
const a=join('1','Anu',true); await wait(500); t('create',a.last.ok?.team==='Test Otters',a.log);
const b=join('2','<b>Balu</b>',false); await wait(400); t('friend joins, name cleaned',b.last.who?.on.length===2&&!/[<>]/.test(b.last.who.on[1][1]),b.last.who);
t('first bird hosts',a.last.who.host===a.last.ok.me);
b.send({t:'p',p:[1,2,3,0,0,0,1,4,-1]}); await wait(150); t('position relayed',a.last.p?.i===b.last.ok.me&&!b.last.p);
b.send({t:'v',to:a.last.ok.me,d:{ice:[1]}}); a.send({t:'v',d:{on:'abc'}}); await wait(150); t('voice introductions reach the friend',a.last.v?.i===b.last.ok.me&&a.last.v.d.ice[0]===1&&b.last.v?.d.on==='abc',[a.last.v,b.last.v]); a.last.v=null; b.send({t:'v',d:{sdp:'x'}}); b.send({t:'v',to:'nobody',d:{on:'x'}}); b.send({t:'v',d:'x'}); await wait(150); t('and nobody else',!a.last.v,a.last.v);
b.send({t:'p',p:['x']}); b.send({t:'w',f:[]}); b.send({t:'s',s:{stage:3}}); await wait(150); t('guest cannot move animals or the season',!a.last.w&&!a.last.s);
a.send({t:'s',s:{stage:1,got:0,eggs:3},keep:true}); await wait(150); t('season shared',b.last.s?.s.stage===1);
b.send({t:'a',a:'feed',d:{k:'kuyil',planned:true}}); await wait(400); const s1=a.last.score.score; t('feed scored on server',s1>=20&&s1<=22,a.last.score);
b.send({t:'a',a:'feed',d:{k:'kuyil'}}); b.send({t:'a',a:'feed',d:{k:'gold'}}); b.send({t:'a',a:'safe',d:{}}); await wait(300); t('no spam, fake fish or early rescue points',a.last.score.score===s1,a.last.score);
const c=join('3','Chithra',false), d=join('4','Dev',false); await wait(500); const e=join('5','Extra',false); await wait(500); t('fifth bird told full',e.last.no?.why==='full',e.log);
a.send({t:'away',v:true}); await wait(200); t('sleeping host hands over',b.last.who.host===b.last.ok.me,b.last.who); a.send({t:'away',v:false}); await wait(200); t('and takes back',b.last.who.host===a.last.ok.me);
a.w.close(); await wait(500); t('host leaving hands over',b.last.who.host===b.last.ok.me&&b.last.who.on.length===3,b.last.who);
const a2=join('1','Anu',false); await wait(500); t('coming back keeps season and score',a2.last.ok?.season.stage===1&&a2.last.score.members.length>=2,a2.last.ok);
const twin=join('1','Anu',false); await wait(500); t('second tab replaces the first',a2.closed===4001&&twin.last.ok?.me===a2.last.ok.me,a2.closed);
const bd=await (await fetch(`http://${base}/api/board?me=${a.last.score.id}`)).json(); t('on the board',bd.mine?.score===s1&&bd.teams.some(x=>x.name==='Test Otters'&&x.members[0][0].includes('Balu')),bd);
const ab=await (await fetch(`http://${base}/api/team/${code}`)).json(); t('invite page shows team',ab.name==='Test Otters',ab);
b.w.send('x'.repeat(7000)); await wait(300); t('huge message closes line',b.closed===1009,b.closed);
const own=await fetch(`http://${base}/upsc-flow-inventory.md`), sv=await fetch(`http://${base}/server/worker.js`); t('private files not served',own.status===404&&sv.status===404,[own.status,sv.status]);
b.w.close?.(); const litter=async()=>{ const q=join('7','Liju',true,newCode()); await wait(500); const r0=q.last.river.r, z=3, c0=r0.clean[z]; q.send({t:'a',a:'litter',d:{z}}); await wait(300); const r1=q.last.river.r; t('litter cleans and pays',r1.clean[z]>c0&&r1.purse===2&&q.last.score.score===2,r1); q.send({t:'a',a:'litter',d:{z}}); q.send({t:'a',a:'work',d:{w:'day',z}}); q.send({t:'a',a:'work',d:{w:'__proto__',z}}); await wait(300); t('no spam, no spending without coins',q.last.river.r.purse===2,q.last.river.r); for(const k of ['kuyil','kuyil','kuyil']){await wait(2600); q.send({t:'a',a:'feed',d:{k}})} await wait(400); const p=q.last.river.r.purse, c1=q.last.river.r.clean[z]; q.send({t:'a',a:'work',d:{w:'day',z}}); await wait(400); t('team buys a clean-up',q.last.river.r.purse===p-30&&q.last.river.r.clean[z]>c1+.3&&q.last.score.score===p,q.last.river.r); };
const weeds=async()=>{ const q=join('8','Mini',true,newCode()); await wait(500); const r0=q.last.river.r, z=BLOOM[1], w0=r0.weed[z]; t('weeds grow where they should',w0>.5&&r0.weed.filter(v=>v>0).length===BLOOM.length,r0.weed);
  q.send({t:'a',a:'feed',d:{k:'kuyil',weak:true}}); await wait(300); t('a starved fish earns nothing',q.last.river.r.purse===0&&!q.last.score.score,q.last.score);
  q.send({t:'a',a:'free',d:{}}); q.send({t:'a',a:'free',d:{}}); await wait(300); t('letting one go earns one, once',q.last.river.r.purse===1,q.last.river.r); q.send({t:'a',a:'work',d:{w:'weed',z}}); await wait(200); t('no boats without coins',q.last.river.r.weed[z]>=w0,q.last.river.r);
  for(let i=0;i<4;i++){q.send({t:'a',a:'feed',d:{k:'kuyil'}}); await wait(2600)} const p=q.last.river.r.purse; q.send({t:'a',a:'work',d:{w:'weed',z:0}}); await wait(200); t('nothing to pull where none grows',q.last.river.r.purse===p,q.last.river.r); q.send({t:'a',a:'work',d:{w:'weed',z}}); await wait(300); t('boats pull the weeds out',q.last.river.r.purse===p-35&&q.last.river.r.weed[z]<w0-.4,q.last.river.r); };
const risks=async()=>{ const c=newCode(), q=join('a','Raju',true,c); await wait(500); const m=join('b','Sini',false,c); await wait(500); const score=()=>q.last.score.score;
  q.send({t:'a',a:'feed',d:{k:'chemmeen'}}); await wait(300); const v=score(); t('chemmeen is worth a lot',v>=12&&v<=14,q.last.score); await wait(2400);
  q.send({t:'a',a:'feed',d:{k:'varaal',stolen:true}}); await wait(300); const w=score(); t('no stolen bonus without a theft',w-v<15,[v,w]); q.send({t:'a',a:'steal',d:{m:0}}); await wait(2500);
  q.send({t:'a',a:'feed',d:{k:'varaal',stolen:true}}); await wait(300); const x=score(); t('a stolen fish pays 15 more',x-w>=20,[w,x]); await wait(2400); q.send({t:'a',a:'feed',d:{k:'varaal',stolen:true}}); await wait(300); t('but only once',score()-x<15,[x,score()]);
  m.send({t:'a',a:'cut',d:{who:q.last.ok.me}}); await wait(200); const y=score(); t('no points for freeing a free bird',y===score()&&!(m.last.score.members.find(z=>z[0].includes('Sini'))||[])[1],m.last.score); q.send({t:'a',a:'trap',d:{}}); await wait(150); t('friends hear of the net',m.last.a?.a==='trap',m.last.a); m.send({t:'a',a:'cut',d:{who:q.last.ok.me}}); await wait(300); t('freeing a friend pays 10',score()-y===10,[y,score()]);
  const z0=score(); q.send({t:'a',a:'trap',d:{}}); q.send({t:'a',a:'lost',d:{n:9999}}); await wait(400); t('a lost flight takes your points, not your friend’s',score()===10&&q.last.lost?.n===z0-10,[z0,score(),q.last.lost]); q.send({t:'a',a:'lost',d:{}}); await wait(300); t('and only once',score()===10,score());
  q.send({t:'a',a:'mark',d:{b:2}}); await wait(200); t('a prawn mark reaches friends',m.last.a?.a==='mark'&&m.last.a.d.b===2,m.last.a); };
const run=async()=>{ const c=newCode(), q=join('a','Raju',true,c); await wait(500); const m=join('b','Sini',false,c); await wait(500); const score=()=>q.last.score.score;
  q.send({t:'a',a:'feed',d:{k:'thilapia'}}); await wait(300); const v=score(); t('thilapia counts',v>=3&&v<=5,q.last.score); m.send({t:'a',a:'feed',d:{k:'thilapia',planned:true}}); await wait(300); t('with a lookout it counts double',score()-v===v*2,[v,score()]);
  q.send({t:'a',a:'gnaw',d:{}}); await wait(200); t('a bite in the trap reaches friends',m.last.a?.a==='gnaw',m.last.a); const w=score(); m.send({t:'a',a:'open',d:{}}); await wait(300); t('opening the trap pays 8 and brings young fish',score()-w===8&&q.last.river.r.fry>Date.now(),[w,score(),q.last.river.r]);
  q.send({t:'a',a:'open',d:{}}); await wait(300); t('but not twice',score()-w===8,score()); };
await Promise.all([litter(),weeds(),risks(),run()]);
console.log(ok,'ok',bad,'bad'); process.exit(bad ? 1 : 0);
