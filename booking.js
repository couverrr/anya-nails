'use strict';
const services=[
 {name:'Маникюр без покрытия',minutes:30,price:700},
 {name:'Маникюр с гель-лаком',minutes:120,price:800},
 {name:'Наращивание ногтей',minutes:180,price:900}
];
const removalPrice=150, legacyMinutes=[60,90,120,30];
const duration=m=>m<60?m+' мин.':m/60+' ч';
const tz='Asia/Yekaterinburg',key='anya-nails-demo.v1';
const ru=(opts={})=>new Intl.DateTimeFormat('ru-RU',{timeZone:tz,...opts}), local=ru({year:'numeric',month:'2-digit',day:'2-digit'});
const now=()=>new Date();
function parts(d){return Object.fromEntries(local.formatToParts(d).map(p=>[p.type,p.value]));}
function dateKey(d){const {year,month,day}=parts(d);return year+'-'+month+'-'+day;}
function windowDays(d){const {year,month,day}=parts(d);return Array.from({length:7},(_,i)=>new Date(Date.UTC(+year,+month-1,+day+i,9)));}
function minutesOfDay(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
const cost=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₽';
const shortDate=d=>ru({weekday:'short',day:'numeric',month:'long'}).format(d);
const weekday=d=>new Intl.DateTimeFormat('en',{timeZone:tz,weekday:'short'}).format(d);
const getDate=k=>new Date(k+'T09:00:00Z');
const overlap=(a,b,c,d)=>a<d&&b>c;
const demoBusy=[[660,750],[900,960],[690,750],[780,870],[630,720],[870,960],[750,840]];
const availableStarts=[600,660,720,780,840,900,960,1020];
const $=id=>document.getElementById(id);
let bookings=[];
try{const a=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(a))bookings=a.filter(x=>x&&typeof x.id==='string'&&typeof x.day==='string'&&legacyMinutes[x.s]&&Number.isInteger(x.start));}catch{}
const state={s:1,day:null,time:null,confirmation:null};
$('removal').checked=false;
$('removal').addEventListener('change',summary);
const zoneClock=new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function isFree(d,start,s,clock=now()){
 if(weekday(d)==='Mon')return false;
 if(dateKey(d)<dateKey(clock))return false;
 const [h,m]=zoneClock.format(clock).split(':').map(Number);
 if(dateKey(d)===dateKey(clock)&&start<=h*60+m)return false;
 const end=start+services[s].minutes;
 if(end>1140)return false;
 if(overlap(start,end,...demoBusy[d.getUTCDay()]))return false;
 return !bookings.some(b=>b.day===dateKey(d)&&overlap(start,end,b.start,b.start+(b.minutes??legacyMinutes[b.s])));
}
function save(){try{localStorage.setItem(key,JSON.stringify(bookings));}catch{}}
function label(name,id,checked,disabled,children,change,accessible){
 const root=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span');
 input.type='radio';input.name=name;input.value=id;input.checked=checked;input.disabled=disabled;
 if(accessible)input.setAttribute('aria-label',accessible);
 span.append(...children);input.addEventListener('change',change);root.append(input,span);return root;
}
function el(tag,txt){const e=document.createElement(tag);e.textContent=txt;return e;}
function renderServices(){
 $('services').replaceChildren(...services.map((s,i)=>{
  const left=document.createElement('span');left.append(el('strong',s.name),el('small',duration(s.minutes)));
  const price=el('span',cost(s.price));price.className='cost';
  return label('service',i,i===state.s,false,[left,price],()=>{state.s=i;state.time=null;renderDays();renderSlots();summary();});
 }));
}
function renderDays(){
 const days=windowDays(now()),good=days.filter(d=>availableStarts.some(t=>isFree(d,t,state.s)));
 if(!good.some(d=>dateKey(d)===state.day)){state.day=good[0]?dateKey(good[0]):null;state.time=null;}
 $('days').replaceChildren(...days.map(d=>{
  const k=dateKey(d),disabled=!good.some(x=>dateKey(x)===k);
  return label('date',k,k===state.day,disabled,[el('small',ru({weekday:'short'}).format(d)),el('strong',parts(d).day)],()=>{
   state.day=k;state.time=null;renderSlots();summary();
  },shortDate(d)+(disabled?', нет свободного времени':''));
 }));
}
function renderSlots(){
 const d=state.day?getDate(state.day):null;
 $('times').replaceChildren(...(d?availableStarts:[]).map(t=>{
  const free=isFree(d,t,state.s);return label('time',t,t===state.time,!free,[minutesOfDay(t)],()=>{state.time=t;summary();},minutesOfDay(t)+(free?'':', недоступно'));
 }));
 $('availability').textContent=d?'Зачёркнутое время недоступно.':'На этой неделе свободных окон нет.';
}
function summary(){
 const s=services[state.s];
 $('service-summary').textContent=s.name;$('duration-summary').textContent=duration(s.minutes);$('removal-summary').hidden=!$('removal').checked;$('price-summary').textContent=cost(s.price+($('removal').checked?removalPrice:0));
 $('date-summary').textContent=state.day?shortDate(getDate(state.day))+(state.time===null?', выберите время':', '+minutesOfDay(state.time)):'Выберите день';
 $('submit').disabled=state.time===null;
}
function review(){state.confirmation=null;$('done').hidden=true;$('review').hidden=false;renderDays();renderSlots();summary();}
$('form').addEventListener('submit',e=>{
 e.preventDefault();
 if(state.confirmation||state.time===null||!state.day)return;
 const d=getDate(state.day);
 if(!isFree(d,state.time,state.s)){state.time=null;renderDays();renderSlots();summary();$('availability').textContent='Это время уже недоступно. Выберите другое.';return;}
 const x={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),day:state.day,start:state.time,s:state.s,minutes:services[state.s].minutes,removal:$('removal').checked};
 bookings.push(x);save();state.confirmation=x.id;state.time=null;renderDays();renderSlots();summary();
 $('receipt').textContent=services[x.s].name+(x.removal?' со снятием':'')+' · '+shortDate(d)+', '+minutesOfDay(x.start)+' · '+cost(services[x.s].price+(x.removal?removalPrice:0))+'.';
 $('review').hidden=true;$('done').hidden=false;$('done').focus();
});
$('again').onclick=()=>{review();$('days').querySelector('input:checked')?.focus();};
$('cancel').onclick=()=>{bookings=bookings.filter(b=>b.id!==state.confirmation);save();review();$('availability').textContent='Пробная запись отменена. Можно выбрать время снова.';};
renderServices();renderDays();renderSlots();summary();
