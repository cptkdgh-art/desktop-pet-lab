const test = require('node:test');
const assert = require('node:assert/strict');
const state = require('../web/state-machine.js');

const {
  STATES, CONTROLS, SPEED, GRAVITY, FOLLOW_GAP, ANGRY_CLICKS, ANGRY_WINDOW,
  PROBABILITY, TIMING, DISTANCE, clampX, stepWalk, stepPhysics, isBuddyNear,
  decideIcyAction, decideBuddyFollow, decideBuddySolo, chooseDuoTransition,
  clickReaction
} = state;

const task = (kind = 'idle', until = 0, extra = {}) => ({kind, until, ...extra});
const actor = (id = 'icy', extra = {}) => ({id, x: 300, y: 0, vy: 0, facing: 1, task: task(), ...extra});
const random = value => () => value;
const sequence = (...values) => {
  let index = 0;
  return () => values[Math.min(index++, values.length - 1)];
};

function icyInput(extra = {}) {
  return {
    actor: actor(), now: 1000, dt: 100, size: 1, width: 1000,
    lastInteraction: 1000, animationDone: false, hasDance: true, hasSit: true,
    duoHasSleep: true, duoHasHead: true, buddyNear: true, random: random(0),
    ...extra
  };
}

function buddyInput(extra = {}) {
  return {
    actor: actor('tteru'), now: 1000, dt: 100, size: 1, width: 1000,
    lastInteraction: 1000, animationDone: false, hasSlide: true, hasSleep: true,
    random: random(0), ...extra
  };
}

test('exports stable state, control, movement and timing constants', () => {
  assert.deepEqual(STATES, {
    IDLE:'idle', WALK:'walk', SLEEP:'sleep', WAVE:'wave', JUMP:'jump',
    DANCE:'dance', SIT:'sit', ANGRY:'angry', DRAG:'drag', SLIDE:'slide',
    HEAD_IDLE:'head_idle', HEAD_WALK:'head_walk', HUG:'hug'
  });
  assert.deepEqual(CONTROLS, {AUTO:'auto', DRAG:'drag', FALL:'fall'});
  assert.deepEqual(SPEED, {icy:70, tteru:80, tteruCatchUp:140});
  assert.equal(GRAVITY, 2200);
  assert.equal(FOLLOW_GAP, 95);
  assert.equal(ANGRY_CLICKS, 5);
  assert.equal(ANGRY_WINDOW, 3000);
  assert.equal(PROBABILITY.duoWalk, 0.6);
  assert.equal(TIMING.icyWalk, 12000);
  assert.equal(DISTANCE.buddyFar, 220);
  assert.ok(Object.isFrozen(STATES) && Object.isFrozen(CONTROLS));
});

test('clampX keeps scaled margins and handles narrow windows', () => {
  assert.equal(clampX(-10, 1000, 1), 80);
  assert.equal(clampX(990, 1000, 2), 840);
  assert.equal(clampX(30, 100, 2), 50);
  assert.equal(clampX(500, 1000, 1), 500);
});

test('stepWalk detects arrival, facing, size/dt scale, duo and slide animation rules', () => {
  assert.deepEqual(stepWalk(actor('icy', {x:100}), 103, 70, 100, 1), {arrived:true});
  assert.deepEqual(stepWalk(actor('icy', {x:100}), 200, 70, 500, 2),
    {x:170, facing:1, arrived:false, animation:'walk'});
  assert.deepEqual(stepWalk(actor('icy', {x:100}), 0, 70, 100, 1),
    {x:93, facing:-1, arrived:false, animation:'walk'});
  assert.equal(stepWalk(actor('duo', {x:100}), 200, 70, 100, 1).animation, undefined);
  assert.equal(stepWalk(actor('tteru', {x:100, task:task('slide')}), 200, 70, 100, 1).animation, undefined);
});

test('stepPhysics falls, lands into an idle task, and ignores auto actors', () => {
  assert.deepEqual(stepPhysics({control:'auto', y:0, vy:0}, 100, 100, 500, random(0)), {});
  assert.deepEqual(stepPhysics({control:'fall', y:0, vy:0}, 100, 100, 500, random(0)), {y:22, vy:220});
  assert.deepEqual(stepPhysics({control:'fall', y:90, vy:0}, 100, 100, 500, random(0)), {
    y:100, vy:0, control:'auto', animation:'idle', forceAnimation:true,
    task:{kind:'idle', until:1300}
  });
});

test('isBuddyNear requires a visible automatic buddy inside the scaled gap', () => {
  const icy = {x:100};
  assert.equal(isBuddyNear(icy, {x:251, visible:true, control:'auto'}, 1), true);
  assert.equal(isBuddyNear(icy, {x:252, visible:true, control:'auto'}, 1), false);
  assert.equal(isBuddyNear(icy, {x:120, visible:false, control:'auto'}, 1), false);
  assert.equal(isBuddyNear(icy, {x:120, visible:true, control:'drag'}, 1), false);
  assert.equal(isBuddyNear(icy, null, 1), false);
});

test('decideIcyAction walks until arrival or timeout and completes one-shots', () => {
  let decision = decideIcyAction(icyInput({actor:actor('icy', {x:100, task:task('walk', 900, {tx:500})}), random:random(0)}));
  assert.equal(decision.x, 107);
  assert.deepEqual(decision.task, {kind:'idle', until:2500});
  decision = decideIcyAction(icyInput({actor:actor('icy', {x:498, task:task('walk', 9999, {tx:500})}), random:random(1)}));
  assert.equal(decision.arrived, true);
  assert.deepEqual(decision.task, {kind:'idle', until:5000});
  for (const kind of ['wave', 'angry']) {
    const waiting = decideIcyAction(icyInput({actor:actor('icy', {task:task(kind, 0)}), animationDone:false}));
    assert.equal(waiting.animation, kind);
    const done = decideIcyAction(icyInput({actor:actor('icy', {task:task(kind, 0)}), animationDone:true, random:random(0)}));
    assert.deepEqual(done.task, {kind:'idle', until:2000});
  }
});

test('decideIcyAction merges sleepers after inactivity and covers every random branch', () => {
  const sleeping = decideIcyAction(icyInput({now:121001, lastInteraction:1000, actor:actor('icy', {task:task('idle', 0)})}));
  assert.deepEqual(sleeping, {event:'start-duo', duoKind:'sleep', duration:0});

  const pick = (roll, extra = {}) => decideIcyAction(icyInput({
    actor:actor('icy', {x:500, task:task('idle', 0)}), random:random(roll), ...extra
  }));
  assert.deepEqual(pick(0.1).task, {kind:'walk', until:13000, tx:100});
  assert.deepEqual(pick(0.55).task, {kind:'dance', until:5875});
  assert.deepEqual(pick(0.7).task, {kind:'sit', until:8800});
  assert.deepEqual(pick(0.82), {event:'start-duo', duoKind:'head', duration:23200});
  assert.deepEqual(pick(0.95).task, {kind:'idle', until:5850});
  assert.equal(pick(0.6, {hasDance:false}).task.kind, 'sit');
  assert.equal(pick(0.7, {hasSit:false}).event, 'start-duo');
  assert.equal(pick(0.82, {duoHasHead:false}).task.kind, 'idle');
});

test('decideBuddyFollow delays, follows, catches up, and rests facing icy', () => {
  const base = {
    actor:actor('tteru', {x:500, task:task('idle', 9999)}), icy:{x:300, facing:1},
    icyAnimation:'idle', now:1000, dt:100, size:1, width:1000,
    animationDone:false, hasSleep:true, random:random(0)
  };
  const delayed = decideBuddyFollow(base);
  assert.equal(delayed.animation, 'idle');
  assert.equal(delayed.task.lagUntil, 1400);

  const following = decideBuddyFollow({...base, actor:actor('tteru', {x:300, task:task('idle', 9999, {lagUntil:900})})});
  assert.equal(following.x, 292);
  assert.equal(following.animation, 'walk');

  const catchUp = decideBuddyFollow({...base, actor:actor('tteru', {x:600, task:task('idle', 9999, {lagUntil:900})})});
  assert.equal(catchUp.x, 586);

  const stopped = decideBuddyFollow({...base, actor:actor('tteru', {x:210, task:task('idle', 9999, {lagUntil:900})}), icyAnimation:'sit'});
  assert.equal(stopped.facing, 1);
  assert.equal(stopped.animation, 'sleep');
  assert.equal(stopped.task.lagUntil, 0);
  assert.equal(decideBuddyFollow({...base, actor:actor('tteru', {x:210, task:task()}), icyAnimation:'sit', hasSleep:false}).animation, 'idle');
});

test('decideBuddyFollow completes jump and angry one-shots', () => {
  for (const kind of ['jump', 'angry']) {
    const input = {
      actor:actor('tteru', {task:task(kind)}), icy:{x:300, facing:1}, icyAnimation:'idle',
      now:1000, dt:100, size:1, width:1000, hasSleep:true, random:random(0)
    };
    assert.equal(decideBuddyFollow({...input, animationDone:false}).animation, kind);
    assert.deepEqual(decideBuddyFollow({...input, animationDone:true}).task, {kind:'idle', until:1800});
  }
});

test('decideBuddySolo applies walk and slide speed, arrival, timeout and one-shot completion', () => {
  const walking = decideBuddySolo(buddyInput({actor:actor('tteru', {x:100, task:task('walk', 9999, {tx:300})})}));
  assert.equal(walking.x, 108);
  const sliding = decideBuddySolo(buddyInput({actor:actor('tteru', {x:100, task:task('slide', 9999, {tx:300})})}));
  assert.equal(sliding.x, 119.2);
  assert.equal(sliding.animation, 'slide');
  const arrived = decideBuddySolo(buddyInput({actor:actor('tteru', {x:298, task:task('slide', 9999, {tx:300})}), random:random(0)}));
  assert.equal(arrived.arrived, true);
  assert.deepEqual(arrived.task, {kind:'idle', until:2500});
  const timedOut = decideBuddySolo(buddyInput({actor:actor('tteru', {x:100, task:task('walk', 900, {tx:300})}), random:random(1)}));
  assert.deepEqual(timedOut.task, {kind:'idle', until:4500});
  for (const kind of ['jump', 'angry']) {
    assert.equal(decideBuddySolo(buddyInput({actor:actor('tteru', {task:task(kind)}), animationDone:false})).animation, kind);
    assert.deepEqual(decideBuddySolo(buddyInput({actor:actor('tteru', {task:task(kind)}), animationDone:true, random:random(1)})).task,
      {kind:'idle', until:2500});
  }
});

test('decideBuddySolo sleeps after inactivity and covers all random choices', () => {
  const pick = (roll, extra = {}) => decideBuddySolo(buddyInput({
    actor:actor('tteru', {x:500, task:task('idle', 0)}), random:random(roll), ...extra
  }));
  assert.deepEqual(pick(0.2, {now:92001, lastInteraction:1000}).task, {kind:'sleep', until:116001});
  assert.deepEqual(pick(0.1).task, {kind:'walk', until:13000, tx:180});
  assert.deepEqual(pick(0.6).task, {kind:'slide', until:7000, tx:620});
  assert.deepEqual(pick(0.8).task, {kind:'sleep', until:14600});
  assert.deepEqual(pick(0.9).task, {kind:'idle', until:5700});
  assert.equal(pick(0.6, {hasSlide:false}).task.kind, 'sleep');
  assert.equal(pick(0.8, {hasSleep:false}).task.kind, 'idle');
});

test('chooseDuoTransition times out head and finishes head walking at its target', () => {
  const common = {now:1000, dt:100, size:1, width:1000, hasHeadWalk:true, hasTaskAnimation:true, random:random(0)};
  assert.deepEqual(chooseDuoTransition({...common, actor:actor('duo', {task:task('head', 999)})}), {event:'end-duo'});
  const moving = chooseDuoTransition({...common, actor:actor('duo', {x:100, task:task('head', 9999, {tx:200})})});
  assert.equal(moving.x, 107);
  assert.equal(moving.animation, 'head_walk');
  const arrived = chooseDuoTransition({...common, actor:actor('duo', {x:198, task:task('head', 9999, {tx:200})})});
  assert.equal(arrived.animation, 'head_idle');
  assert.equal(arrived.task.tx, undefined);
});

test('chooseDuoTransition schedules head walks and handles hug/sleep fallback and exit', () => {
  const scheduled = chooseDuoTransition({
    actor:actor('duo', {x:500, task:task('head', 9999)}), now:1000, dt:100,
    size:1, width:1000, hasHeadWalk:true, hasTaskAnimation:true,
    random:sequence(0.5, 0.2, 0.75)
  });
  assert.equal(scheduled.animation, 'head_idle');
  assert.equal(scheduled.task.next, 4750);
  assert.equal(scheduled.task.tx, 700);
  const noWalk = chooseDuoTransition({
    actor:actor('duo', {task:task('head', 9999)}), now:1000, dt:100, size:1,
    width:1000, hasHeadWalk:false, hasTaskAnimation:true, random:random(0)
  });
  assert.equal(noWalk.task.tx, undefined);
  for (const kind of ['hug', 'sleep']) {
    const active = chooseDuoTransition({actor:actor('duo', {task:task(kind, 2000)}), now:1000, dt:0, size:1, width:1000, hasHeadWalk:true, hasTaskAnimation:true, random:random(0)});
    assert.equal(active.animation, kind);
    assert.equal(active.event, undefined);
    const fallback = chooseDuoTransition({actor:actor('duo', {task:task(kind, 999)}), now:1000, dt:0, size:1, width:1000, hasHeadWalk:true, hasTaskAnimation:false, random:random(0)});
    assert.equal(fallback.animation, 'head_idle');
    assert.equal(fallback.event, 'end-duo');
  }
});

test('clickReaction filters the three-second window and angers on the fifth click', () => {
  const first = clickReaction({clicks:[0, 1, 2999, 3000], now:3000, isAngry:false, animationDone:false, supportsAngry:true});
  assert.deepEqual(first, {reaction:'greet', clicks:[1, 2999, 3000, 3000]});
  const fifth = clickReaction({clicks:[1, 2, 3, 4], now:5, isAngry:false, animationDone:false, supportsAngry:true});
  assert.deepEqual(fifth, {reaction:'angry', clicks:[], animation:'angry'});
});

test('clickReaction ignores an unfinished angry animation and supports angry fallback', () => {
  assert.deepEqual(clickReaction({clicks:[1,2], now:3, isAngry:true, animationDone:false, supportsAngry:true}),
    {reaction:'ignore', clicks:[1,2]});
  assert.deepEqual(clickReaction({clicks:[1,2,3,4], now:5, isAngry:false, animationDone:false, supportsAngry:false}),
    {reaction:'angry', clicks:[], animation:undefined});
});
