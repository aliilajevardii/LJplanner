'use strict';
const $ = id => document.getElementById(id);
const days = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
const months = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const palette = [['سبز','#50765b','#d7e6d5'],['آبی','#4f758c','#d9e8ef'],['یاسی','#806989','#e8dfee'],['هلویی','#956b53','#f2dfd2'],['خردلی','#8d773c','#eee6c8']];
const fa = value => String(value).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const pad = n => String(n).padStart(2,'0');
const clock = n => pad(Math.floor(n/60))+':'+pad(n%60);
const key = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const date = k => new Date(k+'T12:00:00');
const today = () => key(new Date());
const weekday = k => (date(k).getDay()+1)%7;
const dateLabel = k => new Intl.DateTimeFormat('fa-IR-u-ca-persian',{day:'numeric',month:'long'}).format(date(k));
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
const style = i => '--accent:'+data.colors[i][1]+';--tint:'+data.colors[i][2];
function readData(){
 const saved=JSON.parse(Phone.read());
 return Object.assign({colors:palette.map(p=>p.slice()),dailyTasks:[],routines:[]},saved);
}
let data=readData(), page='home', selected=today(), editor=null, toastTimer;
function message(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3200);}
function persist(){if(Phone.save(JSON.stringify(data)))return true;data=readData();message('ذخیره انجام نشد. دوباره تلاش کنید.');return false;}
function matches(e,k){return e.week<0?e.date===k:e.week===weekday(k)&&!(e.skip||[]).includes(k);}
function agenda(k){return data.events.filter(e=>matches(e,k)).sort((a,b)=>a.start-b.start||a.end-b.end||a.title.localeCompare(b.title,'fa'));}
let landscape = false, fullscreen = false;
function displayWeek(wide, full) {
 landscape = wide; fullscreen = full;
 document.body.classList.toggle('week-full', full);
 Phone.weekDisplay(wide, full);
}
function changeMode(wide, full) {
 const scroll = document.querySelector('.scroll');
 const x = scroll.scrollLeft, y = scroll.scrollTop;
 displayWeek(wide, full); render();
 const next = document.querySelector('.scroll');
 next.scrollLeft = x; next.scrollTop = y;
}
function go(p){if(landscape||fullscreen)displayWeek(false,false);page=p;selected=today();closeSheet();render();window.scrollTo(0,0);}
function hero(label,title,info){return '<section class="hero"><small>'+label+'</small><h1>'+title+'</h1><span>'+info+'</span></section>';}
function addBar(title,label){return '<div class="bar"><h2>'+title+'</h2><button class="add" id="new">＋ '+label+'</button></div>';}
function agendaHTML(k){
 const items=agenda(k),now=new Date(), minute=now.getHours()*60+now.getMinutes();
 if(!items.length)return '<div class="empty">برای این روز هنوز برنامه‌ای ثبت نشده است.</div>';
 return items.map(e=>{
 const live=k===today()&&minute>=e.start&&minute<e.end;
 return '<button class="event '+(live?'live':'')+'" style="'+style(e.color)+'" data-id="'+e.id+'"><span><strong>'+esc(e.title)+'</strong><small><bdi>'+fa(clock(e.start))+'</bdi> تا <bdi>'+fa(clock(e.end))+'</bdi> · '+(e.week<0?'همین روز':'هر '+days[e.week])+'</small></span>'+(live?'<em>در حال انجام</em>':'')+'</button>';
 }).join('');
}
function home(){
 const k=today(),n=new Date();
 return hero('برنامه امروز',days[weekday(k)]+'، '+dateLabel(k),fa(agenda(k).length)+' برنامه · ساعت '+fa(clock(n.getHours()*60+n.getMinutes())))+addBar('برنامه‌های امروز','افزودن')+agendaHTML(k)+dayList(k);
}
function week(){
 let axis='';
 for(let h=6;h<=24;h++)axis+='<span style="right:'+((h-6)*60)+'px">'+fa(h)+'</span>';
 let rows='';
 days.forEach((day,d)=>{
 const ends=[];let cells='';
 data.events.filter(e=>e.week===d).sort((a,b)=>a.start-b.start).forEach(e=>{
 let lane=ends.findIndex(end=>end<=e.start);if(lane<0)lane=ends.length;ends[lane]=e.end;
 cells+='<button class="block" data-id="'+e.id+'" aria-label="'+esc(e.title)+' '+fa(clock(e.start))+' تا '+fa(clock(e.end))+'" style="'+style(e.color)+';right:'+(e.start-360)+'px;width:'+(e.end-e.start)+'px;top:'+(7+lane*37)+'px">'+esc(e.title)+'</button>';
 });
 rows+='<div class="wrow"><button class="wday" data-week="'+d+'">'+day+'</button><div class="track" data-track="'+d+'" style="height:'+Math.max(54,ends.length*37+14)+'px">'+cells+'</div></div>';
 });
 const controls = fullscreen
  ? '<div class="week-tools"><strong>برنامه هفتگی</strong><button id="full">خروج از تمام‌صفحه</button></div>'
  : '<div class="week-tools"><button id="wide" aria-pressed="'+landscape+'">'+(landscape?'چرخش خودکار':'نمای افقی')+'</button><button id="full">تمام‌صفحه · فقط نمایش</button></div>';
 const heading = fullscreen ? '' : addBar('برنامه هفتگی','برنامه ثابت');
 return controls+heading+'<p class="muted week-help">برای افزودن برنامه روی زمان دلخواه بزنید. برای بزرگ‌نمایی یا کوچک‌نمایی، دو انگشت را روی جدول باز یا جمع کنید.</p><div class="scroll"><div class="week" style="zoom:'+weekZoom+'"><div class="wrow"><div class="wday">ساعت</div><div class="track axis">'+axis+'</div></div>'+rows+'</div></div>';
}
function calendar(){
 const m=JSON.parse(Phone.month(selected,0));let cells=days.map(d=>'<small>'+d[0]+'</small>').join('');cells+='<i></i>'.repeat(weekday(m.first));
 const d=date(m.first);
 for(let i=1;i<=m.length;i++,d.setDate(d.getDate()+1)){let k=key(d);cells+='<button data-date="'+k+'" class="'+(selected===k?'chosen ':'')+(k===today()?'now ':'')+((data.events.some(e=>matches(e,k))||dayItems(k).length)?'dot':'')+'" aria-label="'+days[weekday(k)]+' '+fa(i)+' '+months[m.index]+'">'+fa(i)+'</button>';}
 return '<div class="card"><div class="months"><button aria-label="ماه قبل" data-month="-1">‹</button><h2>'+months[m.index]+' '+fa(m.year)+'</h2><button aria-label="ماه بعد" data-month="1">›</button></div><div class="grid">'+cells+'</div></div>'+addBar(days[weekday(selected)]+' '+dateLabel(selected),'افزودن')+agendaHTML(selected)+dayList(selected);
}
function tasks(){
 return hero('پیگیری کارها','کارهای باز',fa(data.tasks.length)+' کار باقی مانده')+'<form class="taskform" id="taskForm"><input id="taskText" required maxlength="180" aria-label="عنوان کار" placeholder="چه کاری باید انجام شود؟"><button class="primary">افزودن</button></form>'+ (data.tasks.length?data.tasks.map(t=>'<button class="task" data-task="'+t.id+'" aria-label="انجام شد، '+esc(t.title)+'"><span></span>'+esc(t.title)+'</button>').join(''):'<div class="empty">کار بازی برای پیگیری ندارید.</div>');
}
function render(){
 document.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('selected',b.dataset.page===page);b.setAttribute('aria-pressed',b.dataset.page===page);});
 $('main').innerHTML=({home,week,calendar,routines,tasks}[page])();
 if(fullscreen)document.querySelectorAll('.week button').forEach(button=>button.disabled=true);
 if(!fullscreen&&data.events.some(e=>e.alarm)&&(!Phone.notifications()||!Phone.exact()))$('main').insertAdjacentHTML('beforeend','<button class="notice" id="allow">'+(!Phone.notifications()?'فعال‌کردن اعلان برنامه‌ها':'اجازهٔ یادآوری دقیق در زمان شروع')+'</button>');
}
function closeSheet(){editor=null;$('sheet').hidden=true;}
function back(){if(fullscreen){changeMode(landscape,false);return true;}if(editor){closeSheet();return true;}if(page!=='home'){go('home');return true;}return false;}
function openEditor(e,day,start){
 if(fullscreen)return;
 const k=page==='calendar'?selected:today(),weekly=page==='week';
 editor={existing:e||null,k,weekly,color:e?e.color:firstColor()};
 const a=e?e.start:(start??540),b=e?e.end:Math.min(1440,a+60);
 const opts=days.map((v,i)=>'<option value="'+i+'" '+(i===(e?e.week:(day??weekday(k)))?'selected':'')+'>'+v+'</option>').join('');
 $('panel').innerHTML='<div class="row"><h2 id="sheetTitle">'+(e?'ویرایش برنامه':weekly?'برنامه ثابت جدید':'برنامه جدید')+'</h2><button id="cancel" aria-label="بستن">✕</button></div><form id="edit"><label>عنوان برنامه<input id="title" maxlength="180" required value="'+esc(e?e.title:'')+'" placeholder="مثلاً کلاس فیزیک"></label>'+(weekly?'<label>روز هفته<select id="day">'+opts+'</select></label>':'<p class="muted">'+days[weekday(k)]+' '+dateLabel(k)+(e&&e.week>=0?' · تغییر فقط برای همین روز':'')+'</p>')+'<div class="pair"><label>شروع<input id="start" type="time" required min="06:00" value="'+clock(a)+'"></label><label>پایان<input id="end" type="time" required value="'+(b===1440?'00:00':clock(b))+'"></label></div><p class="hint">۰۰:۰۰ برای پایان در نیمه‌شب</p><label>رنگ برنامه</label><div class="swatches" id="swatches">'+colorButtons()+'</div><div id="colorTools" hidden><label>رنگ جدید<input type="color" id="customColor" value="#528975"></label><button type="button" class="soft" id="addColor">افزودن رنگ</button><button type="button" class="danger" id="deleteColor">حذف رنگ انتخابی</button></div><label class="switch"><input id="alarm" type="checkbox" '+(!e||e.alarm?'checked':'')+'>یادآوری در زمان شروع</label><div class="row actions"><button class="primary">ذخیره برنامه</button>'+(e?'<button type="button" id="remove" class="danger">'+(weekly?'حذف از همهٔ هفته‌ها':'حذف از این روز')+'</button>':'')+'</div></form>';
 $('sheet').hidden=false;
}
function detach(e){if(e.week>=0&&!editor.weekly){e.skip=[...new Set([...(e.skip||[]),editor.k])];}else data.events=data.events.filter(v=>v.id!==e.id);}
function saveEditor(){
 const toMin=s=>{const [h,m]=s.split(':').map(Number);return h*60+m;};
 const start=toMin($('start').value),end=toMin($('end').value)||1440,title=$('title').value.trim();
 if(!title||start<360||start>=end){message('عنوان و بازهٔ بین ۶ صبح و نیمه‌شب را بررسی کنید.');return;}
 const old=editor.existing, single=old&&old.week>=0&&!editor.weekly;
 const item={id:old&&!single?old.id:uid(),title,start,end,color:editor.color,week:editor.weekly?Number($('day').value):-1,date:editor.k,alarm:$('alarm').checked,skip:editor.weekly&&old?old.skip||[]:[]};
 if(old)detach(old);data.events.push(item);
 if(persist()){closeSheet();render();message('برنامه ذخیره شد');if(item.alarm&&!Phone.notifications())Phone.allow();}
}
document.addEventListener('submit',ev=>{
 ev.preventDefault();if(ev.target.id==='dayEdit')return saveTaskSheet();if(ev.target.id==='edit')return saveEditor();
 if(ev.target.id==='taskForm'){const title=$('taskText').value.trim();if(!title)return;data.tasks.push({id:uid(),title});if(persist()){render();$('taskText').focus();}}
});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button'), d=b?b.dataset:{};
 if(b && b.id==='full')return changeMode(landscape,!fullscreen);
 if(fullscreen)return;
 if(b && b.id==='wide')return changeMode(!landscape,false);
 if(ev.target===$('sheet')||b?.id==='cancel')return closeSheet();
 if(b && featureClick(b,d))return;
 if(d.page)return go(d.page);
 if(b?.id==='brand'||b?.id==='todayBtn')return go('home');
 if(b?.id==='new')return openEditor(null);
 if(b?.id==='allow')return Phone.allow();
 if(d.id)return openEditor(data.events.find(e=>e.id===d.id));
 if(d.week!==undefined)return openEditor(null,+d.week);
 const track=ev.target.closest('[data-track]');if(track){const offset=(track.getBoundingClientRect().right-ev.clientX)/weekZoom;return openEditor(null,+track.dataset.track,Math.min(1425,360+Math.floor(offset/15)*15));}
 if(d.month){selected=JSON.parse(Phone.month(selected,+d.month)).first;return render();}
 if(d.date){selected=d.date;return render();}
 if(d.task){data.tasks=data.tasks.filter(t=>t.id!==d.task);if(persist()){render();message('کار انجام شد');}return;}
 if(d.color!==undefined){editor.color=+d.color;refreshColors();return;}
 if(b?.id==='remove'){if(!b.dataset.confirm){b.dataset.confirm='yes';b.textContent='تأیید حذف';return;}detach(editor.existing);if(persist()){closeSheet();render();}}
});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')back();});
setInterval(()=>{if(!document.hidden&&!editor&&(page==='home'||page==='calendar'))render();},15000);
render();
