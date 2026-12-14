const $=id=>document.getElementById(id);
const KEY='study-scheduler-v1';
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const add=n=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+n);return d};
const date=s=>new Date(s+'T12:00');
const daysTo=s=>Math.round((date(s)-add(0))/864e5);
const fmt=(s,o)=>date(s).toLocaleDateString('en-IN',o);
const esc=t=>t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function example(){return{sample:true,perDay:3,rest:0,log:{},next:4,subjects:[
 {id:0,name:'Data Structures',exam:iso(add(9)),hours:10,level:3},
 {id:1,name:'Java Programming',exam:iso(add(12)),hours:8,level:2},
 {id:2,name:'Software Engineering',exam:iso(add(15)),hours:9,level:2},
 {id:3,name:'Research Paper Writing',exam:iso(add(18)),hours:5,level:1}]}}
let S;try{S=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!S||!Array.isArray(S.subjects))S=example();
let editing=null;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const color=s=>'var(--s'+(s.id%6)+')';
const doneBefore=(s,day)=>Object.entries(S.log).reduce((t,[d,v])=>t+(d<day?v[s.id]||0:0),0);
const doneAll=s=>Object.values(S.log).reduce((t,v)=>t+(v[s.id]||0),0);

/* Greedy plan: every 1-hour slot goes to the subject with the highest
   (hours left / study days left) x difficulty weight. */
function makePlan(){
  const today=iso(add(0));
  const left=new Map(S.subjects.map(s=>[s.id,Math.max(0,s.hours-doneBefore(s,today))]));
  const last=Math.max(0,...S.subjects.map(s=>daysTo(s.exam)));
  const isRest=n=>add(n).getDay()===S.rest;
  const days=[];
  for(let n=0;n<=last;n++){
    const day=iso(add(n)),exams=S.subjects.filter(s=>s.exam===day),slots=[],used={};
    if(!isRest(n))for(let h=0;h<S.perDay;h++){
      let best=null,score=0;
      for(const s of S.subjects){
        const end=daysTo(s.exam);
        if(end<=n||!left.get(s.id))continue;
        let free=0;for(let k=n;k<end;k++)if(!isRest(k))free++;
        const v=left.get(s.id)/free*(1+(s.level-1)*.25)/(1+(used[s.id]||0)*.7);
        if(v>score){score=v;best=s}
      }
      if(!best)break;
      slots.push(best);used[best.id]=(used[best.id]||0)+1;left.set(best.id,left.get(best.id)-1);
    }
    days.push({n,day,slots,exams,rest:isRest(n)});
  }
  const short=S.subjects.filter(s=>daysTo(s.exam)>=0&&left.get(s.id)>0).map(s=>({s,h:left.get(s.id)}));
  return{days,short};
}

function render(){
  const today=iso(add(0)),{days,short}=makePlan();
  $('sample').hidden=!S.sample;
  $('perDay').value=S.perDay;$('rest').value=S.rest;
  const sorted=[...S.subjects].sort((a,b)=>a.exam.localeCompare(b.exam));
  $('counts').innerHTML=sorted.filter(s=>daysTo(s.exam)>=0).map(s=>{const n=daysTo(s.exam);
    return `<div class="count" style="--c:${color(s)}"><b>${n||'Today'}</b> ${n?(n===1?'day':'days'):''}<div>${esc(s.name)}</div><div class="mute">${fmt(s.exam,{day:'numeric',month:'short'})}</div></div>`}).join('');
  $('list').innerHTML=sorted.map(s=>{const d=Math.min(s.hours,doneAll(s));
    return `<div class="subj" style="--c:${color(s)}"><div class="top"><strong><span class="dot"></span>${esc(s.name)}</strong><span class="mute">${d}/${s.hours} h</span></div><div class="bar"><i style="width:${d/s.hours*100}%"></i></div><button class="link" data-edit="${s.id}">Edit</button><button class="link" data-del="${s.id}">Remove</button></div>`}).join('')||'<p class="mute">No subjects yet. Add your first exam above.</p>';
  $('warn').innerHTML=short.map(x=>`Not enough time for ${esc(x.s.name)}: ${x.h} h will not fit. Raise your daily hours or change the rest day.`).join('<br>');
  const ticked=S.log[today]||{},seen={};
  $('plan').innerHTML=S.subjects.length?days.map(d=>{
    let items=d.slots.map(s=>{
      const i=seen[s.id+d.day]=(seen[s.id+d.day]||0)+1;
      if(d.n)return `<div class="slot" style="--c:${color(s)}"><span>${esc(s.name)}</span></div>`;
      const on=i<=(ticked[s.id]||0);
      return `<label class="slot${on?' done':''}" style="--c:${color(s)};margin:0"><input type="checkbox" id="t${s.id}-${i}" data-tick="${s.id}" ${on?'checked':''}><span>${esc(s.name)}</span></label>`}).join('');
    items+=d.exams.map(s=>`<div class="exam" style="--c:${color(s)}">Exam: ${esc(s.name)}</div>`).join('');
    return `<div class="day"><div><h3>${d.n===0?'Today':d.n===1?'Tomorrow':fmt(d.day,{weekday:'short'})}</h3><div class="mute">${fmt(d.day,{day:'numeric',month:'short'})}</div></div><div class="slots">${items||`<span class="mute">${d.rest?'Rest day':'Free: revise or relax'}</span>`}</div></div>`}).join(''):'<p class="mute">Your day-by-day plan appears here once you add a subject.</p>';
  save();
}

$('rest').innerHTML='<option value="-1">None</option>'+['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((d,i)=>`<option value="${i}">${d}</option>`).join('');
$('exam').min=iso(add(1));
function stopEdit(){editing=null;$('form').reset();$('formTitle').textContent='Add a subject';$('save').textContent='Add subject';$('cancel').hidden=true}
$('cancel').onclick=stopEdit;
$('form').onsubmit=e=>{e.preventDefault();
  const v={name:$('name').value.trim(),exam:$('exam').value,hours:Math.round(+$('hours').value),level:+$('level').value};
  if(!v.name)return;
  if(S.sample&&editing===null){S.subjects=[];S.log={}}
  S.sample=false;
  if(editing===null)S.subjects.push({id:S.next++,...v});else Object.assign(S.subjects.find(s=>s.id===editing),v);
  stopEdit();render()};
$('list').onclick=e=>{const b=e.target.dataset;
  if(b.del!==undefined){S.subjects=S.subjects.filter(s=>s.id!==+b.del);if(editing===+b.del)stopEdit();render()}
  if(b.edit!==undefined){const s=S.subjects.find(s=>s.id===+b.edit);editing=s.id;
    for(const k of['name','exam','hours','level'])$(k).value=s[k];
    $('formTitle').textContent='Edit subject';$('save').textContent='Save changes';$('cancel').hidden=false;$('name').focus()}};
$('plan').onchange=e=>{const id=e.target.dataset.tick;if(id===undefined)return;
  const t=iso(add(0)),v=S.log[t]=S.log[t]||{};
  v[id]=Math.max(0,(v[id]||0)+(e.target.checked?1:-1));const f=e.target.id;render();$(f)?.focus()};
$('perDay').onchange=e=>{S.perDay=Math.min(12,Math.max(1,Math.round(+e.target.value)||1));render()};
$('rest').onchange=e=>{S.rest=+e.target.value;render()};
$('clear').onclick=()=>{S.sample=false;S.subjects=[];S.log={};render();$('name').focus()};

let brk=false,left=1500,end=0,timer=null;
const show=()=>$('clock').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
const pause=()=>{clearInterval(timer);timer=null;$('start').textContent='Start'};
$('start').onclick=()=>{if(timer)return pause();
  end=Date.now()+left*1000;$('start').textContent='Pause';
  timer=setInterval(()=>{left=Math.max(0,Math.round((end-Date.now())/1000));show();
    if(!left){pause();brk=!brk;left=brk?300:1500;show();$('mode').textContent=brk?'Session done. Take a 5 minute break.':'Break over. Start the next session.'}},250)};
$('reset').onclick=()=>{pause();brk=false;left=1500;show();$('mode').textContent='25 minutes study, then 5 minutes break'};
render();
