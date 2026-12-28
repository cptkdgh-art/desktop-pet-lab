// Shared setup for the offline preview and the native app.
const $=s=>document.querySelector(s);
let meeting=null, inStudio=document.body.classList.contains('preview');
function chooseMode(mode){
 if(!actors.tteru)mode='icy';
 if(actors.duo?.visible)endDuo();
 meeting=null;drag=null;bubble=null;lastInteraction=performance.now();
 settings.mode=mode;
 const pair=Boolean(actors.tteru);
 document.title=(pair?settings.name+' · '+settings.buddy:settings.name)+' · 데스크톱 펫';
 $('h1').textContent=pair?settings.name+' & '+settings.buddy:settings.name;
 $('nav').style.display=pair?'':'none';
 $('#hint').textContent='펫을 클릭하거나 끌어 보세요.'+(mode==='together'&&actors.duo?.sheet.has('hug')?' 주인공을 더블클릭하면 둘이 안아요.':'');
 for(const a of Object.values(actors)){
  a.control='auto';a.y=ground();a.vy=0;
  a.visible=a.id!=='duo'&&(mode==='together'||mode===a.id);
  if(a.visible){a.play('idle',true);a.doTask('idle',2200)}
 }
 if(mode==='together')actors.tteru.x=clampX(actors.icy.x-FOLLOW_GAP*settings.size);
 document.querySelectorAll('[data-mode]').forEach(b=>{
  b.disabled=!actors.tteru&&b.dataset.mode!=='icy';
  b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
 });
 for(const b of document.querySelectorAll('[data-act]')){
  const k=b.dataset.act;
  b.style.display=pair||['alert','walk'].includes(k)?'':'none';
  b.disabled=!['alert','walk'].includes(k)&&!(mode==='together'&&actors.duo?.sheet.has(k==='head'?'head_idle':k));
 }
}
async function loadCast(art){
 const ids=Object.keys(art).length?Object.keys(art):['icy','tteru','duo'];
 const next={};
 for(const id of ids){
  const sheet=new SpriteSheet(id,await buildAtlas(id,art[id]));
  await sheet.ready;next[id]=sheet;
 }
 for(const k of Object.keys(actors)){delete actors[k];delete sheets[k]}
 dirty=[];canvas.width=canvas.width;clickLog.clear();
 for(const id of ids){
  sheets[id]=next[id];
  actors[id]=new Actor(id,sheets[id],clampX(W*.55));
  if(id==='duo')actors[id].visible=false;
 }
 chooseMode(settings.mode);
}
function cancelMeeting(){
 if(meeting&&actors.tteru?.control==='auto')actors.tteru.y=ground();
 meeting=null;
}
function meet(kind){
 if(!actors.duo||settings.mode!=='together'||drag)return;
 if(actors.duo.visible)endDuo();
 cancelMeeting();
 const limit=3000+1000*Math.abs(actors.icy.x-actors.tteru.x)/(SPEED.tteruCatchUp*settings.size);
 lastInteraction=performance.now();meeting={kind,until:lastInteraction+limit};
 actors.icy.doTask('idle',limit);actors.tteru.doTask('idle',limit);
}
function approach(time,dt){
 if(!meeting)return false;
 const {icy,tteru}=actors;
 if(time>=meeting.until||drag||icy.control!=='auto'||tteru.control!=='auto'){
  cancelMeeting();return false;
 }
 icy.play('idle');icy.facing=tteru.x<icy.x?-1:1;
 const offset=icy.facing*FOLLOW_GAP*settings.size*.75;
 if(Math.abs(tteru.x-icy.x)>Math.abs(offset)+5){
  tteru.walkTo(clampX(icy.x+offset),SPEED.tteruCatchUp,dt);return true;
 }
 if(!meeting.lift)meeting.lift=time;
 const t=Math.min(1,(time-meeting.lift)/320);
 tteru.x+=(icy.x-tteru.x)*Math.min(1,dt/90);
 tteru.play('jump');tteru.y=ground()-Math.sin(t*Math.PI/2)*(meeting.kind==='head'?141:60)*settings.size;
 if(t===1){
  const kind=meeting.kind;meeting=null;startDuo(kind,kind==='head'?9000:4000);
 }
 return true;
}
function announce(text){
 const active=Object.values(actors).filter(a=>a.visible);
 for(const a of active)if(a.id!=='duo'&&a.control==='auto')greet(a);
 say(text,active[0],6500);
}
function demo(k){
 if(k==='alert')return announce(settings.reminders[0]?.text||'잠깐, 물 한 잔 마실 시간이에요!');
 if(k==='walk'){
  if(actors.duo?.visible)endDuo();
  cancelMeeting();
  const a=actors.icy.visible?actors.icy:actors.tteru;
  a.doTask('walk',12000,{tx:clampX(W*(a.x>W*.5?.16:.84))});
 }else meet(k);
}
function badge(){
 const o=document.createElement('canvas');o.width=o.height=64;
 const a=actors.icy.sheet,r=a.frames('idle')[0],s=64/Math.max(r.w,r.h);
 o.getContext('2d').drawImage(a.image,r.x,r.y,r.w,r.h,(64-r.w*s)/2,0,r.w*s,r.h*s);
 return o.toDataURL();
}
window.petIcon=badge;
function report(e){
 const message=String(e?.message||e||'알 수 없는 오류');
 $('#error').textContent=message;
 if($('#status'))$('#status').textContent=message;
 console.error(e);
}
let liteSource='default',alarmTimer=null;
async function boot(){
 if(window.pet.loadLocal){
  const result=await window.pet.loadLocal(settings);
  settings=result.profile;liteSource=result.source;
 }
 PetProfile.validateProfile(settings);
 PetAlarm.validate(settings);resize();
 await loadCast(settings.art);
 for(const role of Object.values(settings.art))for(const row of Object.values(role)){
  if(row.src.startsWith('blob:'))URL.revokeObjectURL(row.src);
 }
 window.addEventListener('resize',resize);
 await window.pet.onMode(chooseMode);
 await window.pet.onCursor((x,y)=>{cursor={x,y};if(!drag)setInteractive(Boolean(actorAt(x,y)))});
 await window.pet.onShellError?.(message=>report(new Error(message)));
 for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>chooseMode(b.dataset.mode);
 for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>demo(b.dataset.act);
 if(inStudio){
  $('#status').textContent=settings.reminders.length?'예약은 데스크톱 앱에서만 울려요. 여기서는 알림 시험을 눌러 보세요.':'새 그림은 이 창에서만 시험해요. 새로고침하면 원래대로 돌아와요.';
  $('#upload').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   if(!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>12*1024*1024){$('#status').textContent='12 MiB 이하 PNG, WebP, JPG를 선택하세요.';return}
   const url=URL.createObjectURL(file);
   try{
    await loadCast({icy:{idle:{src:url,frames:1}}});
    $('#status').textContent='한 장 미리보기 · 이 그림은 이 창에서만 사용해요.';
   }catch(err){$('#status').textContent='그림을 확인하세요. '+err.message}
   finally{URL.revokeObjectURL(url);e.target.value=''}
  };
 }else if(settings.reminders.length){
  let storage=null;
  try{storage=window.localStorage}catch(error){report(new Error('알림 중복 기록을 저장할 수 없어요. 이 실행 중에만 중복을 막습니다.'))}
  const check=()=>{const list=PetAlarm.due(settings,new Date(),storage);if(list.length)announce(list.join(' · '))};
  check();alarmTimer=setInterval(check,10000);
 }
 requestAnimationFrame(frame);
}
window.addEventListener('beforeunload',()=>{if(alarmTimer!==null)clearInterval(alarmTimer)});
window.labReady=boot();
window.labReady.catch(report);
window.checkPet=async()=>{
 const assert=(v,m)=>{if(!v)throw Error(m)};
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 await delay(120);
 assert(actors.icy.sheet.frames('idle').length,'idle');
 assert(!actorAt(3,3),'empty pixel captured');
 const a=Object.values(actors).find(a=>a.visible);
 assert(a?.box,'no visible actor');
 let hit=false;
 for(let x=a.box.x;x<a.box.x+a.box.w&&!hit;x+=3)for(let y=a.box.y;y<a.box.y+a.box.h;y+=3)if(actorAt(x,y)){hit=true;break}
 assert(hit,'no opaque pixel');
 demo('alert');assert(bubble?.text,'bubble');
 if(actors.duo?.sheet.has('hug')){
  chooseMode('together');meet('hug');
  for(let k=0;k<160&&!actors.duo.visible;k++)await delay(50);
  assert(actors.duo.visible&&!actors.icy.visible&&!actors.tteru.visible,'pair entry '+JSON.stringify([meeting,actors.icy.x,actors.tteru.x,prev,performance.now()]));
  endDuo();assert(!actors.duo.visible&&actors.tteru.visible&&actors.icy.visible,'pair exit');
 }
 return 'ok';
};
if(window.__TAURI__){
 const invoke=window.__TAURI__.core.invoke;
 invoke('smoke_mode').then(async testing=>{
  if(!testing)return;
  try{
   await window.labReady;
   await window.checkPet();
   await window.pet.setIgnoreMouse(true);
   await invoke('smoke_result',{ok:true,source:liteSource});
  }catch(e){
   report(e);
   await invoke('smoke_result',{ok:false,source:liteSource});
  }
 });
}
