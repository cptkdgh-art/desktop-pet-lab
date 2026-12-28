// Local time. No network, no background service, no catch-up flood after sleep.
(function(root,factory){
 const schema=typeof module==='object'&&module.exports?require('./profile-schema.js'):root.PetProfile;
 const api=factory(schema);
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PetAlarm=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(schema){
 'use strict';
 const noStorageFallback=new Map();
 const storageFallback=new WeakMap();
 function fallbackFor(log){
  if(log&&(typeof log==='object'||typeof log==='function')){
   let remembered=storageFallback.get(log);
   if(!remembered){remembered=new Map();storageFallback.set(log,remembered)}
   return remembered;
  }
  return noStorageFallback;
 }
 function validate(profile){
  if(!schema?.validateAlarm)throw new Error('프로필 검증 모듈을 불러오지 못했어요.');
  schema.validateAlarm(profile);
 }
 function due(profile,now,log){
  try{validate(profile)}catch(_error){return []}
  if(!(now instanceof Date)||!Number.isFinite(now.getTime()))return [];
  const z=n=>String(n).padStart(2,'0');
  const time=z(now.getHours())+':'+z(now.getMinutes());
  const day=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
  const [start,end]=profile.quiet;
  const quiet=start!==end&&(start<end?time>=start&&time<end:time>=start||time<end);
  if(quiet)return [];
  const out=[];
  for(const [index,reminder] of profile.reminders.entries()){
   if(reminder.enabled===false||reminder.time!==time||!reminder.days.includes(now.getDay()))continue;
   const key='moka:'+profile.name+':'+index+':'+time;
   const fallback=fallbackFor(log);
   let stored,readFailed=false;
   try{stored=log&&typeof log.getItem==='function'?log.getItem(key):undefined}
   catch(_error){readFailed=true}
   if(stored===day||fallback.get(key)===day)continue;
   let writeFailed=true;
   try{
    if(log&&typeof log.setItem==='function'){
     log.setItem(key,day);
     writeFailed=false;
    }
   }catch(_error){}
   if(readFailed||writeFailed)fallback.set(key,day);
   else fallback.delete(key);
   out.push(reminder.text);
  }
  return out;
 }
 return {due,validate};
});
