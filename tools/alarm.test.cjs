const test = require('node:test');
const assert = require('node:assert/strict');
const {validateProfile, validateAlarm} = require('../web/profile-schema.js');
const {due} = require('../web/alarm.js');

const image = 'data:image/png;base64,AA==';
function profile(overrides = {}) {
  return {
    name:'모카', buddy:'콩', mode:'together', size:1, flip:true,
    lines:{icy:['우편물이 왔어!'], tteru:['삐약!']},
    art:{
      icy:{idle:{src:image, frames:1, fps:6}, walk:{src:image, frames:6, fps:8}},
      tteru:{idle:{src:image, frames:1, fps:6}, jump:{src:image, frames:4, fps:8}},
      duo:{hug:{src:image, frames:4, fps:4}}
    },
    quiet:['23:00','07:00'],
    reminders:[{time:'15:00', days:[1,2,3,4,5], text:'스트레칭할 시간이에요.'}],
    ...overrides
  };
}
const clone = value => JSON.parse(JSON.stringify(value));
const store = initial => {
  const values = new Map(initial);
  return {values, getItem:key => values.get(key), setItem:(key,value) => values.set(key,value)};
};
const at = (day, hour, minute = 0) => new Date(2026, 0, day, hour, minute);

function reminderProfile(time, quiet = ['00:00','00:00'], name = `alarm-${time}`) {
  return profile({name, quiet, reminders:[{time, days:[0,1,2,3,4,5,6], text:'알림'}]});
}

test('validateProfile accepts a generated pair profile and returns the same object', () => {
  const value = profile();
  assert.equal(validateProfile(value), value);
  assert.equal(validateAlarm(value), value);
});

test('profile and alarm validators accept all documented boundary values', () => {
  const low = profile({
    mode:'icy', size:0.5,
    lines:{icy:['x'.repeat(60)]},
    art:{icy:{idle:{src:'data:image/jpeg;base64,AA==', frames:1, fps:1}}},
    reminders:[{time:'00:00', days:[0,1,2,3,4,5,6], text:'x'.repeat(60), enabled:false}],
    quiet:['00:00','23:59']
  });
  const high = profile({
    mode:'icy', size:2,
    art:{icy:{idle:{src:'data:image/webp;base64,AA==', frames:12, fps:30}}},
    reminders:[{time:'23:59', days:[0,6], text:'경계', enabled:true}]
  });
  assert.doesNotThrow(() => validateProfile(low));
  assert.doesNotThrow(() => validateProfile(high));
});

test('validateProfile rejects malformed mode, size, flip, lines, art and solo combinations', async t => {
  const cases = [
    ['mode', value => { value.mode='duo'; }],
    ['size low', value => { value.size=0.49; }],
    ['size high', value => { value.size=2.01; }],
    ['size type', value => { value.size='1'; }],
    ['flip', value => { value.flip=1; }],
    ['lines object', value => { value.lines=[]; }],
    ['line arrays', value => { value.lines={icy:'안녕'}; }],
    ['line item', value => { value.lines={icy:[3]}; }],
    ['line length', value => { value.lines={icy:['x'.repeat(61)]}; }],
    ['art object', value => { value.art=[]; }],
    ['art role', value => { value.art.cat={idle:{src:image,frames:1,fps:1}}; }],
    ['art role rows', value => { value.art.icy={}; }],
    ['art state', value => { value.art.icy.fly={src:image,frames:1,fps:1}; }],
    ['frames low', value => { value.art.icy.idle.frames=0; }],
    ['frames high', value => { value.art.icy.idle.frames=13; }],
    ['fps low', value => { value.art.icy.idle.fps=0; }],
    ['fps high', value => { value.art.icy.idle.fps=31; }],
    ['base64 prefix', value => { value.art.icy.idle.src='https://example.test/pet.png'; }],
    ['base64 body', value => { value.art.icy.idle.src='data:image/png;base64,***'; }],
    ['missing icy idle', value => { delete value.art.icy.idle; }],
    ['missing buddy idle', value => { delete value.art.tteru.idle; }],
    ['duo without buddy', value => { delete value.art.tteru; }],
    ['solo art mode', value => { delete value.art.tteru; delete value.art.duo; value.mode='together'; }]
  ];
  for (const [name, mutate] of cases) {
    await t.test(name, () => {
      const value = clone(profile());
      mutate(value);
      assert.throws(() => validateProfile(value));
    });
  }
});

test('validateAlarm rejects malformed quiet, reminders, enabled and text values', async t => {
  const cases = [
    ['quiet type', value => { value.quiet='23:00'; }],
    ['quiet count', value => { value.quiet=['23:00']; }],
    ['quiet format', value => { value.quiet=['24:00','07:00']; }],
    ['reminders type', value => { value.reminders={}; }],
    ['reminder record', value => { value.reminders=[null]; }],
    ['time', value => { value.reminders[0].time='9:00'; }],
    ['days type', value => { value.reminders[0].days='1'; }],
    ['days empty', value => { value.reminders[0].days=[]; }],
    ['day low', value => { value.reminders[0].days=[-1]; }],
    ['day high', value => { value.reminders[0].days=[7]; }],
    ['day integer', value => { value.reminders[0].days=[1.5]; }],
    ['text type', value => { value.reminders[0].text=3; }],
    ['text blank', value => { value.reminders[0].text='   '; }],
    ['text length', value => { value.reminders[0].text='x'.repeat(61); }],
    ['enabled type', value => { value.reminders[0].enabled='false'; }]
  ];
  for (const [name, mutate] of cases) {
    await t.test(name, () => {
      const value = clone(profile());
      mutate(value);
      assert.throws(() => validateAlarm(value));
      assert.throws(() => validateProfile(value));
    });
  }
});

test('due honors same-day quiet start and permits the quiet end', () => {
  assert.deepEqual(due(reminderProfile('12:00', ['12:00','13:00'], 'day-start'), at(5,12), store()), []);
  assert.deepEqual(due(reminderProfile('13:00', ['12:00','13:00'], 'day-end'), at(5,13), store()), ['알림']);
});

test('due handles overnight quiet boundaries and equal times as unrestricted', () => {
  assert.deepEqual(due(reminderProfile('23:00', ['23:00','07:00'], 'night-start'), at(5,23), store()), []);
  assert.deepEqual(due(reminderProfile('02:00', ['23:00','07:00'], 'night-middle'), at(5,2), store()), []);
  assert.deepEqual(due(reminderProfile('07:00', ['23:00','07:00'], 'night-end'), at(5,7), store()), ['알림']);
  assert.deepEqual(due(reminderProfile('02:00', ['02:00','02:00'], 'equal'), at(5,2), store()), ['알림']);
});

test('due skips disabled reminders and weekday mismatches', () => {
  const disabled = reminderProfile('15:00', ['00:00','00:00'], 'disabled');
  disabled.reminders[0].enabled = false;
  assert.deepEqual(due(disabled, at(5,15), store()), []);
  const wrongDay = reminderProfile('15:00', ['00:00','00:00'], 'wrong-day');
  wrongDay.reminders[0].days = [0];
  assert.deepEqual(due(wrongDay, at(5,15), store()), []);
});

test('due prevents same-day duplicates and permits the next matching day', () => {
  const value = reminderProfile('15:00', ['00:00','00:00'], 'repeat');
  const log = store();
  assert.deepEqual(due(value, at(5,15), log), ['알림']);
  assert.deepEqual(due(value, at(5,15), log), []);
  assert.deepEqual(due(value, at(6,15), log), ['알림']);
});

test('due returns no reminders for invalid dates or invalid profiles', () => {
  assert.deepEqual(due(profile(), new Date('invalid'), store()), []);
  assert.deepEqual(due(profile(), '2026-01-05', store()), []);
  assert.deepEqual(due({...profile(), quiet:['bad','07:00']}, at(5,15), store()), []);
  assert.deepEqual(due(null, at(5,15), store()), []);
});

test('due uses per-storage fallback when getItem and setItem throw', () => {
  const value = reminderProfile('15:00', ['00:00','00:00'], 'throwing');
  const broken = {getItem(){throw new Error('read');}, setItem(){throw new Error('write');}};
  assert.deepEqual(due(value, at(5,15), broken), ['알림']);
  assert.deepEqual(due(value, at(5,15), broken), []);
  const anotherBroken = {getItem(){throw new Error('read');}, setItem(){throw new Error('write');}};
  assert.deepEqual(due(value, at(5,15), anotherBroken), ['알림']);
});

test('due keeps successful storage objects independent', () => {
  const value = reminderProfile('15:00', ['00:00','00:00'], 'independent');
  const first = store(), second = store();
  assert.deepEqual(due(value, at(5,15), first), ['알림']);
  assert.deepEqual(due(value, at(5,15), second), ['알림']);
  assert.deepEqual(due(value, at(5,15), first), []);
  assert.deepEqual(due(value, at(5,15), second), []);
});

test('due preserves the legacy unpadded date key format', () => {
  const value = reminderProfile('15:00', ['00:00','00:00'], 'legacy');
  const key = 'moka:legacy:0:15:00';
  const existing = store([[key, '2026-1-5']]);
  assert.deepEqual(due(value, at(5,15), existing), []);
  assert.equal(existing.values.get(key), '2026-1-5');

  const fresh = store();
  assert.deepEqual(due(value, at(5,15), fresh), ['알림']);
  assert.equal(fresh.values.get(key), '2026-1-5');
});
