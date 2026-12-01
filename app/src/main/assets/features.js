'use strict';

function dayItems(k) {
 const singles=data.dailyTasks.filter(t=>t.date===k);
 const repeating=data.routines.filter(t=>k>=t.from && t.days.includes(weekday(k)) && !t.done.includes(k));
 return singles.concat(repeating);
}
function dayList(k) {
 const items=dayItems(k);
 return '<section><div class="bar"><h2>کارهای این روز</h2><button class="soft" data-add-day="'+k+'">＋ افزودن کار</button></div>'+
 (items.length?items.map(t=>'<button class="task" data-check="'+t.id+'" data-on="'+k+'" aria-label="انجام شد، '+esc(t.title)+'"><span></span>'+esc(t.title)+(t.days?'<small>تکراری</small>':'')+'</button>').join(''):'<div class="empty">کاری برای این روز باقی نمانده است.</div>')+'</section>';
}
function routineSummary(t){return t.days.length===7?'هر روز':t.days.map(i=>days[i]).join('، ');}
function routines(){
 return hero('کارهای ثابت','کارهای تکرارشونده',fa(data.routines.length)+' کار ثابت')+
 '<div class="bar"><h2>فهرست کارهای ثابت</h2><button class="add" id="newRoutine">＋ افزودن کار</button></div>'+
 (data.routines.length?data.routines.map(t=>'<button class="event" data-routine="'+t.id+'" style="--accent:#68866b"><div><strong>'+esc(t.title)+'</strong><small>'+routineSummary(t)+'</small></div></button>').join(''):'<div class="empty">کار ثابتی مثل مسواک زدن اضافه کنید و روزهای تکرار آن را انتخاب کنید.</div>');
}
function taskSheet(k, routine, existing){
 editor={kind:'task',k,routine,existing};
 const chosen=existing?existing.days:[0,1,2,3,4,5,6];
 const fields=routine?'<fieldset><legend>روزهای تکرار</legend><button type="button" class="soft" id="everyDay">هر روز</button><div class="day-picks">'+days.map((d,i)=>'<label><input type="checkbox" value="'+i+'" '+(chosen.includes(i)?'checked':'')+'> '+d+'</label>').join('')+'</div></fieldset>':'<p class="muted">'+days[weekday(k)]+' '+dateLabel(k)+'</p>';
 $('panel').innerHTML='<div class="row"><h2 id="sheetTitle">'+(routine?'کار ثابت':'کار این روز')+'</h2><button id="cancel" aria-label="بستن">✕</button></div><form id="dayEdit"><label>عنوان کار<input id="dayTitle" maxlength="180" required value="'+esc(existing?existing.title:'')+'"></label>'+fields+'<div class="row actions"><button class="primary">ذخیره کار</button>'+(existing?'<button type="button" id="deleteRoutine" class="danger">حذف کار ثابت</button>':'')+'</div></form>';
 $('sheet').hidden=false;
}
function saveTaskSheet(){
 const title=$('dayTitle').value.trim();if(!title)return;
 if(editor.routine){
  const picked=Array.from(document.querySelectorAll('.day-picks input:checked'),i=>+i.value);
  if(!picked.length){message('حداقل یک روز را انتخاب کنید');return;}
  if(editor.existing)Object.assign(editor.existing,{title,days:picked});
  else data.routines.push({id:uid(),title,days:picked,done:[],from:today()});
 }else data.dailyTasks.push({id:uid(),title,date:editor.k});
 if(persist()){closeSheet();render();}
}
function completeDay(id,k){
 const routine=data.routines.find(t=>t.id===id);
 if(routine){if(!routine.done.includes(k))routine.done.push(k);}
 else data.dailyTasks=data.dailyTasks.filter(t=>t.id!==id || t.date!==k);
 if(persist()){render();message('کار انجام شد');}
}

function firstColor(){return data.colors.findIndex(p=>!p[3]);}
function colorButtons(){
 return data.colors.map((p,i)=>p[3]?'':'<button type="button" aria-label="'+esc(p[0])+'" aria-pressed="'+(editor.color===i)+'" class="swatch '+(editor.color===i?'active':'')+'" style="'+style(i)+'" data-color="'+i+'"></button>').join('')+
 '<button type="button" class="soft" id="manageColors" aria-label="مدیریت رنگ‌ها">＋</button>';
}
function tint(hex){
 return '#'+[1,3,5].map(i=>Math.round(220+parseInt(hex.slice(i,i+2),16)*35/255).toString(16)).join('');
}
function refreshColors(){
 $('swatches').innerHTML=colorButtons();
 $('deleteColor').disabled=data.colors.filter(p=>!p[3]).length<=1 || data.colors[editor.color][3];
}
function featureClick(b,d){
 if(d.addDay){taskSheet(d.addDay,false,null);return true;}
 if(d.check){completeDay(d.check,d.on);return true;}
 if(b.id==='newRoutine'||d.routine){taskSheet(today(),true,data.routines.find(t=>t.id===d.routine));return true;}
 if(b.id==='everyDay'){document.querySelectorAll('.day-picks input').forEach(i=>i.checked=true);return true;}
 if(b.id==='deleteRoutine'){
  if(!b.dataset.confirm){b.dataset.confirm='1';b.textContent='تأیید حذف';return true;}
  data.routines=data.routines.filter(t=>t.id!==editor.existing.id);
  if(persist()){closeSheet();render();}return true;
 }
 if(b.id==='manageColors'){$('colorTools').hidden=!$('colorTools').hidden;refreshColors();return true;}
 if(b.id==='addColor'){
  const hex=$('customColor').value;
  data.colors.push(['رنگ '+fa(data.colors.length+1),hex,tint(hex)]);
  const index=data.colors.length-1;
  if(persist()){editor.color=index;refreshColors();}return true;
 }
 if(b.id==='deleteColor'){
  if(data.colors.filter(p=>!p[3]).length>1){
   data.colors[editor.color][3]=true;
   if(persist()){editor.color=firstColor();refreshColors();}
  }return true;
 }
 return false;
}

let weekZoom=1, pinch=null, suppressClickUntil=0;
function spread(a,b){return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);}
document.addEventListener('touchstart',ev=>{
 if(ev.touches.length!==2)return;
 const [a,b]=ev.touches;
 const box=a.target.closest('.scroll');
 if(!box || !box.contains(b.target))return;
 const bounds=box.getBoundingClientRect();
 const x=bounds.right-(a.clientX+b.clientX)/2, y=(a.clientY+b.clientY)/2-bounds.top;
 pinch={box, distance:Math.max(1,spread(a,b)),zoom:weekZoom,x:(x-box.scrollLeft)/weekZoom,y:(y+box.scrollTop)/weekZoom};
 ev.preventDefault();
},{passive:false});
document.addEventListener('touchmove',ev=>{
 if(!pinch||ev.touches.length!==2)return;
 ev.preventDefault();
 const [a,b]=ev.touches,box=pinch.box, bounds=box.getBoundingClientRect();
 weekZoom=Math.min(2.75,Math.max(.4,pinch.zoom*spread(a,b)/pinch.distance));
 box.querySelector('.week').style.zoom=weekZoom;
 box.scrollLeft=bounds.right-(a.clientX+b.clientX)/2-pinch.x*weekZoom;
 box.scrollTop=pinch.y*weekZoom-((a.clientY+b.clientY)/2-bounds.top);
},{passive:false});
function finishPinch(ev){if(pinch && ev.touches.length<2){pinch=null;suppressClickUntil=Date.now()+450;}}
document.addEventListener('touchend',finishPinch);
document.addEventListener('touchcancel',finishPinch);
document.addEventListener('click',ev=>{
 if(Date.now()<suppressClickUntil && ev.target.closest('.scroll')){ev.preventDefault();ev.stopImmediatePropagation();}
},true);
