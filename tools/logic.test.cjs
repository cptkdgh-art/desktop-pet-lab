const test=require('node:test'),assert=require('node:assert/strict');
const {due,validate}=require('../web/alarm.js');
const {advanceReminder,getDueReminders}=require('../reference/esky/reminders.js');
test('v27 one-shot and overdue weekly reminders',()=>{
 const now=new Date(2026,0,21,15), r={at:new Date(2026,0,5,15).toISOString(),enabled:true,repeat:'weekly'};
 assert.equal(getDueReminders([r],now).length,1);
 assert.equal(advanceReminder(r,now).at,new Date(2026,0,26,15).toISOString());
 assert.equal(advanceReminder({...r,repeat:'none'},now).enabled,false);
});
test('weekday reminder once a day across all 10080 minutes of a week',()=>{
 const log=new Map(),store={getItem:k=>log.get(k),setItem:(k,v)=>log.set(k,v)};
 const p={name:'demo',quiet:['23:00','07:00'],reminders:[{text:'물',days:[1,2,3,4,5],time:'15:00'}]};
 validate(p);
 for(let i=0;i<10080;i++){
  const now=new Date(2026,0,5,0,i);
  assert.equal(due(p,now,store).length,Number(i<7200&&i%1440===900));
  assert.equal(due(p,now,store).length,0);
 }
});
const {getWalkPixelStep}=require('../reference/esky/walk-physics.js');
const {chooseAutoAction}=require('../reference/esky/behavior-policy.js');
const {getPetWindowShape}=require('../reference/esky/pointer-hit-test.js');
test('48px in 896ms including fractional carry',()=>{
 let carry=0,total=0;
 for(let i=0;i<28;i++){const r=getWalkPixelStep(carry,32);carry=r.carry;total+=r.pixels}
 assert.equal(total,48);
});
test('day, night and speech hit area',()=>{
 assert.equal(chooseAutoAction(23,0),'sleep');assert.equal(chooseAutoAction(7,0),'idle');
 assert.equal(getPetWindowShape(340,380,160,true).length,2);
});
test('local schedule, repeat, midnight and duplicate check',()=>{
 const log=new Map(),store={getItem:k=>log.get(k),setItem:(k,v)=>log.set(k,v)};
 const p={name:'demo',quiet:['23:00','07:00'],reminders:[{text:'물',days:[1],time:'15:00'}]};
 validate(p);
 const at=(day,h,m=0)=>due(p,new Date(2026,0,day,h,m),store);
 assert.deepEqual(at(5,15),['물']);assert.deepEqual(at(5,15),[]);assert.deepEqual(at(6,15),[]);
 assert.deepEqual(at(12,15),['물']);p.reminders[0].time='02:00';assert.deepEqual(at(5,2),[]);
 p.quiet=['00:00','00:00'];assert.deepEqual(at(5,2),['물']);
 p.reminders[0].time='24:00';assert.throws(()=>validate(p));
});
