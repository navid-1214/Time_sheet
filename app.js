(() => {
'use strict';
const $=id=>document.getElementById(id), key='daily-mission-log-v1', place='خراسان رضوی، مشهد';
const months=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const fa=s=>String(s).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const latin=s=>String(s??'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const pad=n=>String(n).padStart(2,'0'), dayMs=86400000;
const persian=new Intl.DateTimeFormat('en-u-ca-persian-nu-latn',{timeZone:'Asia/Tehran',year:'numeric',month:'numeric',day:'numeric'});
const longDate=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',weekday:'long',year:'numeric',month:'long',day:'numeric'});
function jalali(date=new Date()){
 const p=Object.fromEntries(persian.formatToParts(date).map(x=>[x.type,Number(x.value)]));
 return {y:p.year,m:p.month,d:p.day};
}
const ym=({y,m})=>y*12+m-1, fromYM=i=>({y:Math.floor(i/12),m:i%12+1});
const dateText=({y,m,d})=>`${y}/${pad(m)}/${pad(d)}`;
const code=({y,m,d})=>y*10000+m*100+d;
const monthCache=new Map();
function monthStart(y,m){
 const i=ym({y,m}); if(monthCache.has(i))return monthCache.get(i);
 const g=y+621, center=Date.UTC(g,2,21)/dayMs;
 let lo=center-7, hi=center+373;
 while(lo<hi){const mid=Math.floor((lo+hi)/2);if(code(jalali(mid*dayMs+dayMs/2))<code({y,m,d:1}))lo=mid+1;else hi=mid;}
 monthCache.set(i,lo);return lo;
}
function daysIn(y,m){const n=fromYM(ym({y,m})+1);return monthStart(n.y,n.m)-monthStart(y,m);}
function parseDate(s){
 const a=/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(latin(s).trim());if(!a)return null;
 const [,y,m,d]=a.map(Number);return y>=1000&&y<=9999&&m>=1&&m<=12&&d>=1&&d<=daysIn(y,m)?{y,m,d}:null;
}
function timeValue(s,def){const a=/^(\d{1,2}):(\d{1,2})(?::\d{2})?$/.exec(latin(s).trim());return a&&+a[1]<24&&+a[2]<60?`${pad(+a[1])}:${pad(+a[2])}`:def;}
function make(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;}
function button(text,cls,onClick){const el=make('button',cls,text);el.type='button';el.onclick=onClick;return el;}
function options(select,values,selected){
 select.replaceChildren(...values.map(([value,text])=>{const o=make('option',null,text);o.value=value;return o;}));select.value=selected;
}
const monthOptions=months.map((m,i)=>[i+1,m]);
let records=[], storageOK=true, today=jalali(), draft=null, step=0, editing=null, readWheel=null;
const steps=[['description','شرح عملیات'],['date','تاریخ مأموریت'],['start','ساعت شروع'],['end','ساعت پایان'],['province','استان و شهر'],['result','نتیجه مراجعه']];
function notice(text,error=false){const el=$('status');el.textContent=text;el.hidden=!text;el.classList.toggle('error',error);}
function load(){
 try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(data)||data.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error();records=data;}
 catch{storageOK=false;notice('خواندن سوابق مرورگر ممکن نیست. برای جلوگیری از بازنویسی داده‌ها، ثبت غیرفعال است.',true);$('newBtn').disabled=true;}
}
function save(next){
 try{if(!storageOK)throw Error();next=next.map((r,i)=>({...r,no:i+1}));localStorage.setItem(key,JSON.stringify(next));records=next;return true;}
 catch{notice('ذخیره نشد. دسترسی مرورگر به حافظه را بررسی کن و دوباره تلاش کن.',true);return false;}
}
function getReport(){return {y:+$('reportYear').value,m:+$('reportMonth').value};}
function scope(){const report=getReport();return records.filter(r=>{const d=parseDate(r.date);return d&&ym(d)===ym(report);});}
function reportYears(selected){
 const years=new Set([selected,today.y]);for(let y=today.y-10;y<=today.y+10;y++)years.add(y);
 records.forEach(r=>{const d=parseDate(r.date);if(d)years.add(d.y);});
 options($('reportYear'),[...years].filter(y=>y>=1000&&y<=9999).sort((a,b)=>b-a).map(y=>[y,fa(y)]),selected);
}
function renderList(id,list,empty,showDate){
 const box=$(id);box.replaceChildren();if(!list.length){if(empty)box.append(make('div','empty',empty));return;}
 const sorted=[...list].sort((a,b)=>{const x=parseDate(a.date),y=parseDate(b.date);return (y?code(y):0)-(x?code(x):0)||records.indexOf(b)-records.indexOf(a);});
 for(const r of sorted){
  const item=make('article','record'), info=make('div','record-info'), title=make('strong','record-title',r.description||'بدون شرح');title.title=title.textContent;
  const meta=make('p','record-meta');if(showDate)meta.append(`${fa(r.date||'بدون تاریخ')} · `);
  const hours=make('bdi',null,`${fa(r.start||'—')} – ${fa(r.end||'—')}`);hours.dir='ltr';meta.append(hours);if(r.province)meta.append(` · ${r.province}`);
  const actions=make('div','record-actions');const edit=button('ویرایش',null,()=>openForm(r));const del=button('حذف','danger',()=>removeRecord(r));
  actions.append(edit,del);info.append(title,meta);item.append(info,actions);box.append(item);
 }
}
function render(){
 const now=new Date();today=jalali(now);$('todayLabel').textContent=longDate.format(now);
 renderList('todayEntries',records.filter(r=>{const d=parseDate(r.date);return d&&code(d)===code(today);}), 'برای امروز مأموریتی ثبت نشده.',false);
 const list=scope();renderList('monthEntries',list,'در این ماه مأموریتی ثبت نشده.',true);
 const legacy=records.filter(r=>!parseDate(r.date));$('legacyDetails').hidden=!legacy.length;renderList('legacyEntries',legacy,'',true);
 $('exportBtn').disabled=!list.length;
 $('deleteMonthBtn').hidden=!(list.length&&ym(getReport())<ym(today));
}
function removeRecord(r){if(!confirm('این مأموریت حذف شود؟'))return;if(save(records.filter(x=>x!==r))){render();notice('مأموریت حذف شد.');}}
function openForm(r=null){
 if(!storageOK)return;today=jalali();editing=r;step=0;
 draft=r?{description:String(r.description??''),date:parseDate(r.date),start:timeValue(r.start,'08:00'),end:timeValue(r.end,'17:00'),province:String(r.province||place),result:String(r.result??'')}:{description:'',date:{...today},start:'08:00',end:'17:00',province:place,result:''};
 notice('');$('formCard').hidden=false;$('dashboard').hidden=true;$('newBtn').hidden=true;showStep();$('formCard').scrollIntoView({block:'nearest'});
}
function closeForm(){draft=null;editing=null;readWheel=null;$('formCard').hidden=true;$('dashboard').hidden=false;$('newBtn').hidden=false;$('newBtn').focus({preventScroll:true});}
function calendar(area){
 let shown=draft.date||today;
 const controls=make('div','calendar-controls');
 const month=make('select'),year=make('input');year.type='text';year.inputMode='numeric';year.maxLength=4;
 const monthLabel=make('label',null,'ماه'),yearLabel=make('label',null,'سال');monthLabel.append(month);yearLabel.append(year);
 const prev=button('‹','cal-arrow',()=>move(-1)),next=button('›','cal-arrow',()=>move(1));prev.setAttribute('aria-label','ماه قبل');next.setAttribute('aria-label','ماه بعد');
 controls.append(prev,monthLabel,yearLabel,next);
 const grid=make('div','calendar-grid'),summary=make('div','calendar-summary'),picked=make('span');picked.setAttribute('aria-live','polite');
 const todayButton=button('امروز','quiet',()=>{today=jalali();draft.date={...today};shown=draft.date;draw();});
 summary.append(picked,todayButton);area.append(controls,grid,summary);
 options(month,monthOptions,shown.m);
 function move(delta){const n=fromYM(ym(shown)+delta);if(n.y<1000||n.y>9999)return;shown=n;draw();}
 function changeYear(){const n=+latin(year.value);if(/^\d{4}$/.test(latin(year.value))&&n>=1000&&n<=9999){shown={y:n,m:shown.m};draw();}else year.value=fa(shown.y);}
 year.onchange=changeYear;year.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();changeYear();grid.querySelector('button')?.focus();}};
 month.onchange=()=>{shown={y:shown.y,m:+month.value};draw();};
 function draw(focusDay){
  const {y,m}=shown;month.value=m;year.value=fa(y);
  prev.disabled=y===1000&&m===1;next.disabled=y===9999&&m===12;
  grid.replaceChildren();for(const w of ['ش','ی','د','س','چ','پ','ج'])grid.append(make('span',null,w));
  const first=new Date(monthStart(y,m)*dayMs).getUTCDay();
  for(let i=0;i<(first+1)%7;i++)grid.append(make('span'));
  for(let d=1,total=daysIn(y,m);d<=total;d++){
   const date={y,m,d};const b=button(fa(d),code(date)===code(today)?'is-today':null,()=>{draft.date=date;draw(d);});
   b.setAttribute('aria-label',`${fa(d)} ${months[m-1]} ${fa(y)}`);b.setAttribute('aria-pressed',String(!!draft.date&&code(date)===code(draft.date)));grid.append(b);if(focusDay===d)b.focus({preventScroll:true});
  }
  picked.textContent=draft.date?`تاریخ انتخابی: ${fa(dateText(draft.date))}`:'یک روز از تقویم انتخاب کن.';
 }
 draw();
}
function wheels(area,k){
 const row=make('div','wheels'),preview=make('p','time-preview'),parts=draft[k].split(':').map(Number),states=[];
 preview.dir='ltr';area.append(row,preview);
 function sync(){draft[k]=states.map(s=>pad(s.read())).join(':');preview.textContent=fa(draft[k]);}
 function wheel(name,max,initial){
  const col=make('div','wheel-col'),frame=make('div','wheel-frame'),list=make('div','wheel');
  list.tabIndex=0;list.setAttribute('role','spinbutton');list.setAttribute('aria-label',name);list.setAttribute('aria-valuemin','0');list.setAttribute('aria-valuemax',String(max));
  const cells=Array.from({length:max+1},(_,i)=>{const c=make('div','wheel-item',fa(pad(i)));c.setAttribute('aria-hidden','true');list.append(c);return c;});
  frame.append(list);col.append(make('div',null,name),frame);row.append(col);
  const height=()=>cells[0].getBoundingClientRect().height||44;
  const read=()=>Math.max(0,Math.min(max,Math.round(list.scrollTop/height())));
  function update(){const i=read();cells.forEach((c,n)=>c.classList.toggle('selected',i===n));list.setAttribute('aria-valuenow',String(i));}
  function go(v){list.scrollTop=Math.max(0,Math.min(max,v))*height();update();if(states.length===2)sync();}
  list.addEventListener('scroll',()=>{if(!draft||!area.contains(row))return;update();sync();});
  list.onkeydown=e=>{const n=read(),v={ArrowDown:n+1,ArrowUp:n-1,PageDown:n+5,PageUp:n-5,Home:0,End:max}[e.key];if(v!=null){e.preventDefault();go(v);}};
  cells.forEach((c,i)=>c.onclick=()=>go(i));states.push({read});go(initial);
 }
 wheel('ساعت',23,parts[0]);row.append(make('span','colon',':'));wheel('دقیقه',59,parts[1]);sync();readWheel=sync;
}
function showStep(){
 const [k,title]=steps[step];$('stepTitle').textContent=title;$('stepCount').textContent=`${editing?'ویرایش · ':''}مرحله ${fa(step+1)} از ${fa(steps.length)}`;
 $('progressBar').value=step+1;$('formError').hidden=true;$('backBtn').disabled=!step;$('nextBtn').textContent=step===steps.length-1?(editing?'ذخیره تغییرات':'ثبت نهایی'):'تأیید و ادامه';
 const area=$('fieldArea');area.replaceChildren();readWheel=null;
 if(k==='date')calendar(area);else if(k==='start'||k==='end')wheels(area,k);else{
  const label=make('label','field-label',title);label.htmlFor='stepInput';const input=make(k==='province'?'input':'textarea');input.id='stepInput';input.value=draft[k];input.oninput=()=>{draft[k]=input.value;$('formError').hidden=true;};area.append(label,input);
 }
 $('stepTitle').focus({preventScroll:true});
}
function formError(text){const el=$('formError');el.textContent=text;el.hidden=false;}
function finish(){
 const r={description:draft.description.trim(),date:dateText(draft.date),start:draft.start,end:draft.end,province:draft.province.trim(),result:draft.result.trim()};
 const next=editing?records.map(x=>x===editing?r:x):[...records,r];if(!save(next)){formError('ذخیره نشد. اطلاعات فرم پاک نشده است؛ دوباره تلاش کن.');return;}
 const edited=!!editing;const date=draft.date;closeForm();reportYears(date.y);$('reportMonth').value=date.m;render();notice(edited?'تغییرات ذخیره شد.':'مأموریت ثبت شد.');
}
$('newBtn').onclick=()=>openForm();
$('cancelBtn').onclick=()=>{if(confirm('بدون ذخیره از فرم خارج می‌شوی؟'))closeForm();};
$('backBtn').onclick=()=>{if(step>0){readWheel?.();step--;showStep();}};
$('nextBtn').onclick=()=>{
 readWheel?.();const [k,label]=steps[step];if(!draft[k]||(typeof draft[k]==='string'&&!draft[k].trim())){formError(k==='date'?'یک روز از تقویم انتخاب کن.':`«${label}» را وارد کن.`);return;}
 if(step===steps.length-1)finish();else{step++;showStep();}
};
$('reportMonth').onchange=$('reportYear').onchange=()=>{notice('');render();};
$('deleteMonthBtn').onclick=()=>{
 const report=getReport(),list=scope();if(!list.length||ym(report)>=ym(jalali()))return;
 if(!confirm(`همهٔ مأموریت‌های ${months[report.m-1]} ${fa(report.y)} حذف شوند؟ این کار قابل بازگشت نیست. اگر نسخهٔ پشتیبان لازم داری، اول خروجی اکسل بگیر.`))return;
 const doomed=new Set(list);if(save(records.filter(r=>!doomed.has(r)))){render();notice('سوابق ماه انتخابی حذف شد.');}
};
$('exportBtn').onclick=()=>{
 const report=getReport(),list=scope();if(!list.length)return;
 try{
  if(!window.XLSX)throw Error();
  const rows=[['ردیف','شرح عملیات','تاریخ','ساعت شروع','ساعت پایان','استان','نتیجه مراجعه'],...list.sort((a,b)=>code(parseDate(a.date))-code(parseDate(b.date))).map((r,i)=>[i+1,r.description,dateText(parseDate(r.date)),r.start,r.end,r.province,r.result])];
  const ws=XLSX.utils.aoa_to_sheet(rows),wb=XLSX.utils.book_new();ws['!cols']=[8,52,16,14,14,26,45].map(wch=>({wch}));wb.Workbook={Views:[{RTL:true}]};
  XLSX.utils.book_append_sheet(wb,ws,'گزارش ماهانه');XLSX.writeFile(wb,`TIME SHEET - ${report.y}-${pad(report.m)}.xlsx`);notice('خروجی اکسل ماه انتخابی آماده شد.');
 }catch{notice('ساخت فایل اکسل انجام نشد. مطمئن شو پوشهٔ vendor کنار فایل برنامه است.',true);}
};
load();options($('reportMonth'),monthOptions,today.m);reportYears(today.y);render();
window.addEventListener('focus',()=>{if(!draft)render();});
setInterval(()=>{if(!draft&&code(today)!==code(jalali()))render();},30000);
})();
