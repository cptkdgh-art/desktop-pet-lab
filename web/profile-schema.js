// Shared, DOM-free validation for generated profiles and local reminders.
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.PetProfile=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const states={
  icy:new Set(['idle','walk','wave','dance','sit','drag','angry']),
  tteru:new Set(['idle','walk','slide','jump','sleep','drag','angry']),
  duo:new Set(['head_idle','head_walk','hug','sleep'])
 };
 const own=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
 const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 const hhmm=value=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
 function fail(message){throw new Error(message)}
 function validateAlarm(profile){
  if(!record(profile))fail('프로필은 JSON 객체여야 해요.');
  if(!Array.isArray(profile.quiet)||profile.quiet.length!==2||!profile.quiet.every(hhmm))
   fail('quiet는 HH:MM 두 개가 필요해요.');
  if(!Array.isArray(profile.reminders))fail('reminders는 배열이어야 해요.');
  for(const reminder of profile.reminders){
   if(!record(reminder)||!hhmm(reminder.time)||!Array.isArray(reminder.days)||!reminder.days.length||
    !reminder.days.every(day=>Number.isInteger(day)&&day>=0&&day<=6)||
    typeof reminder.text!=='string'||!reminder.text.trim()||reminder.text.length>60||
    (own(reminder,'enabled')&&typeof reminder.enabled!=='boolean'))
    fail('알림 시간, 요일, 문구와 enabled 값을 확인하세요.');
  }
  return profile;
 }
 function validateProfile(profile){
  if(!record(profile))fail('pet.json은 JSON 객체여야 해요.');
  if(typeof profile.name!=='string'||!profile.name.trim()||profile.name.length>24||
   typeof profile.buddy!=='string'||!profile.buddy.trim()||profile.buddy.length>24)
   fail('이름은 비어 있지 않은 24자 이하 문자열이어야 해요.');
  if(!['icy','tteru','together'].includes(profile.mode))fail('mode는 icy, tteru, together 중 하나여야 해요.');
  if(!Number.isFinite(profile.size)||profile.size<.5||profile.size>2)fail('size는 0.5~2 사이여야 해요.');
  if(typeof profile.flip!=='boolean')fail('flip은 true 또는 false여야 해요.');
  if(!record(profile.lines))fail('lines는 대사 배열을 담은 객체여야 해요.');
  for(const line of Object.values(profile.lines)){
   if(!Array.isArray(line)||line.some(text=>typeof text!=='string'||text.length>60))
    fail('대사는 60자 이하 문자열 배열이어야 해요.');
  }
  if(!record(profile.art))fail('art는 그림 역할을 담은 객체여야 해요.');
  const roles=Object.keys(profile.art);
  for(const role of roles){
   const rows=profile.art[role];
   if(!own(states,role)||!record(rows)||!Object.keys(rows).length)fail('art 역할과 동작을 확인하세요.');
   for(const [state,row] of Object.entries(rows)){
    if(!states[role].has(state)||!record(row)||
     !Number.isInteger(row.frames)||row.frames<1||row.frames>12||
     !Number.isFinite(row.fps)||row.fps<1||row.fps>30||
     typeof row.src!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(row.src))
     fail('pet.json에는 생성기로 만든 PNG, JPEG, WebP 동작만 넣을 수 있어요.');
   }
  }
  if(roles.length&&!profile.art.icy?.idle)fail('사용자 그림에는 icy.idle이 필요해요.');
  if(profile.art.tteru&&!profile.art.tteru.idle)fail('친구 그림에는 tteru.idle이 필요해요.');
  if(profile.art.duo&&!profile.art.tteru)fail('합본 그림에는 친구 역할도 필요해요.');
  if(profile.art.icy&&!profile.art.tteru&&(profile.mode!=='icy'||profile.art.duo))
   fail('단독 그림의 mode는 icy여야 해요.');
  validateAlarm(profile);
  return profile;
 }
 return {hhmm,validateAlarm,validateProfile};
});
