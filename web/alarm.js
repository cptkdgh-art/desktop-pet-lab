// Local time. No network, no background service, no catch-up flood after sleep.
(function(root){
 const hhmm=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
 function validate(p){
  if(!Array.isArray(p.quiet)||p.quiet.length!==2||!p.quiet.every(hhmm))throw Error('quiet는 HH:MM 두 개가 필요해요.');
  if(!Array.isArray(p.reminders))throw Error('reminders는 배열이에요.');
  for(const a of p.reminders){
   if(!hhmm(a.time)||!Array.isArray(a.days)||!a.days.length||!a.days.every(n=>Number.isInteger(n)&&n>=0&&n<=6)||typeof a.text!=='string'||!a.text.trim()||a.text.length>60)throw Error('알림 시간, 요일, 문구를 확인하세요.');
  }
 }
 function due(p,now,log){
  const z=n=>String(n).padStart(2,'0'),time=z(now.getHours())+':'+z(now.getMinutes());
  const day=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');
  const [a,b]=p.quiet;
  if(a<b?time>=a&&time<b:time>=a||time<b)if(a!==b)return [];
  const out=[];
  for(const [i,r] of p.reminders.entries()){
   if(r.enabled===false||r.time!==time||!r.days.includes(now.getDay()))continue;
   const key='moka:'+p.name+':'+i+':'+time;
   if(log.getItem(key)===day)continue;
   log.setItem(key,day);out.push(r.text);
  }
  return out;
 }
 if(typeof module!=='undefined')module.exports={due,validate};else root.PetAlarm={due,validate};
})(globalThis);
