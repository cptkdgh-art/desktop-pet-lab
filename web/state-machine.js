// @ts-check
// DOM이나 canvas 없이 펫의 행동과 물리 상태 전이를 계산한다.
/** @param {any} root @param {() => any} factory */
(function (root, factory) {
  const api = factory();
  // @ts-ignore CommonJS의 module은 브라우저에는 없다.
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PetState = api;
})(/** @type {any} */ (globalThis), function () {
  "use strict";

  /** @typedef {"icy" | "tteru" | "duo"} ActorId */
  /** @typedef {"auto" | "drag" | "fall"} ControlState */
  /** @typedef {"idle" | "walk" | "sleep" | "wave" | "jump" | "dance" | "sit" | "angry" | "drag" | "slide" | "head_idle" | "head_walk" | "hug"} StateName */
  /** @typedef {StateName | "head"} TaskKind */
  /** @typedef {() => number} RandomSource */

  /**
   * @typedef {Object} Task
   * @property {TaskKind} kind
   * @property {number} until
   * @property {number=} tx
   * @property {number=} lagUntil
   * @property {number=} next
   * @property {number=} started
   */

  /**
   * State-machine이 사용하는 Actor의 런타임 독립 부분이다.
   * @typedef {Object} ActorState
   * @property {ActorId} id
   * @property {number} x
   * @property {number} y
   * @property {number} vy
   * @property {1 | -1} facing
   * @property {boolean} visible
   * @property {ControlState} control
   * @property {Task} task
   */

  /**
   * 행동 계산에 필요한 설정의 최소 형태다.
   * @typedef {Object} Settings
   * @property {number} size
   * @property {"icy" | "tteru" | "together"=} mode
   * @property {boolean=} flip
   */

  /**
   * 순수 함수가 Actor에 적용하라고 돌려주는 변경 사항이다.
   * @typedef {Object} Decision
   * @property {number=} x
   * @property {number=} y
   * @property {number=} vy
   * @property {1 | -1=} facing
   * @property {ControlState=} control
   * @property {Task=} task
   * @property {StateName=} animation
   * @property {boolean=} forceAnimation
   * @property {boolean=} arrived
   * @property {"start-duo" | "end-duo"=} event
   * @property {"head" | "hug" | "sleep"=} duoKind
   * @property {number=} duration
   */

  /**
   * @typedef {Object} ClickDecision
   * @property {"ignore" | "greet" | "angry"} reaction
   * @property {number[]} clicks
   * @property {StateName=} animation
   */

  /** @type {Readonly<Record<string, StateName>>} */
  const STATES = Object.freeze({
    IDLE: "idle", WALK: "walk", SLEEP: "sleep", WAVE: "wave",
    JUMP: "jump", DANCE: "dance", SIT: "sit", ANGRY: "angry",
    DRAG: "drag", SLIDE: "slide", HEAD_IDLE: "head_idle",
    HEAD_WALK: "head_walk", HUG: "hug"
  });

  /** @type {Readonly<{AUTO: "auto", DRAG: "drag", FALL: "fall"}>} */
  const CONTROLS = Object.freeze({ AUTO: "auto", DRAG: "drag", FALL: "fall" });
  const SPEED = Object.freeze({ icy: 70, tteru: 80, tteruCatchUp: 140 });
  const GRAVITY = 2200;
  const FOLLOW_GAP = 95;
  const ANGRY_CLICKS = 5;
  const ANGRY_WINDOW = 3000;

  // 선택 확률과 시간은 원래 행동 루프의 값을 그대로 모아 둔다.
  const PROBABILITY = Object.freeze({
    icyWalk: 0.5,
    icyDance: 0.65,
    icySit: 0.8,
    icyHead: 0.88,
    buddyWalk: 0.55,
    buddySlide: 0.75,
    buddySleep: 0.85,
    duoWalk: 0.6
  });
  const TIMING = Object.freeze({
    initialIdle: Object.freeze([1500, 3500]),
    landingIdle: Object.freeze([800, 1600]),
    icyWalk: 12000,
    icyAfterWalk: Object.freeze([1500, 4000]),
    icyAfterOneShot: Object.freeze([1000, 2500]),
    icyInactive: 120000,
    icyDance: Object.freeze([3500, 6000]),
    icySit: Object.freeze([5000, 9000]),
    icyHead: Object.freeze([15000, 25000]),
    icyIdle: Object.freeze([2000, 5000]),
    buddyAfterMove: Object.freeze([1500, 3500]),
    buddyAfterOneShot: Object.freeze([800, 1500]),
    buddyFollowLag: Object.freeze([400, 1100]),
    buddyInactive: 90000,
    buddyWalk: 12000,
    buddyLongSleep: Object.freeze([20000, 40000]),
    buddySlide: 6000,
    buddySleep: Object.freeze([8000, 15000]),
    buddyIdle: Object.freeze([2000, 5000]),
    duoNextWalk: Object.freeze([2500, 5000]),
    duoDefault: 600000,
    splitIcyIdle: Object.freeze([1500, 3000])
  });
  const DISTANCE = Object.freeze({
    icyWalk: 500,
    buddyWalk: 400,
    buddySlide: 600,
    buddyFar: 220,
    buddyMove: 30,
    nearFactor: 1.6
  });

  /** @param {number} min @param {number} max @param {RandomSource} random */
  function randomBetween(min, max, random) {
    return min + random() * (max - min);
  }

  /**
   * @param {TaskKind} kind
   * @param {number} duration
   * @param {number} now
   * @param {Partial<Task>=} extra
   * @returns {Task}
   */
  function createTask(kind, duration, now, extra) {
    return Object.assign({ kind, until: now + duration }, extra || {});
  }

  /** @param {number} value @param {number} width @param {number} size */
  function clampX(value, width, size) {
    const margin = Math.min(width / 2, 80 * size);
    return Math.max(margin, Math.min(width - margin, value));
  }

  /**
   * @param {Pick<ActorState, "id" | "x" | "facing" | "task">} actor
   * @param {number} targetX
   * @param {number} speed
   * @param {number} dt
   * @param {number} size
   * @returns {Decision}
   */
  function stepWalk(actor, targetX, speed, dt, size) {
    const dx = targetX - actor.x;
    if (Math.abs(dx) < 4) return { arrived: true };
    /** @type {1 | -1} */
    const facing = dx > 0 ? 1 : -1;
    const step = Math.min(Math.abs(dx), speed * size * dt / 1000);
    /** @type {Decision} */
    const decision = { x: actor.x + step * facing, facing, arrived: false };
    if (actor.id !== "duo" && actor.task.kind !== STATES.SLIDE) decision.animation = STATES.WALK;
    return decision;
  }

  /**
   * @param {Pick<ActorState, "control" | "y" | "vy">} actor
   * @param {number} dt
   * @param {number} groundY
   * @param {number} now
   * @param {RandomSource} random
   * @returns {Decision}
   */
  function stepPhysics(actor, dt, groundY, now, random) {
    if (actor.control !== CONTROLS.FALL) return {};
    const vy = actor.vy + GRAVITY * dt / 1000;
    const y = actor.y + vy * dt / 1000;
    if (y < groundY) return { y, vy };
    return {
      y: groundY,
      vy: 0,
      control: CONTROLS.AUTO,
      animation: STATES.IDLE,
      forceAnimation: true,
      task: createTask(STATES.IDLE, randomBetween(TIMING.landingIdle[0], TIMING.landingIdle[1], random), now)
    };
  }

  /**
   * @param {Pick<ActorState, "x">} icy
   * @param {Pick<ActorState, "x" | "visible" | "control"> | null | undefined} buddy
   * @param {number} size
   */
  function isBuddyNear(icy, buddy, size) {
    return Boolean(buddy && buddy.visible && buddy.control === CONTROLS.AUTO &&
      Math.abs(buddy.x - icy.x) < FOLLOW_GAP * DISTANCE.nearFactor * size);
  }

  /**
   * @param {Object} input
   * @param {Pick<ActorState, "id" | "x" | "facing" | "task">} input.actor
   * @param {number} input.now
   * @param {number} input.dt
   * @param {number} input.size
   * @param {number} input.width
   * @param {number} input.lastInteraction
   * @param {boolean} input.animationDone
   * @param {boolean} input.hasDance
   * @param {boolean} input.hasSit
   * @param {boolean} input.duoHasSleep
   * @param {boolean} input.duoHasHead
   * @param {boolean} input.buddyNear
   * @param {RandomSource} input.random
   * @returns {Decision}
   */
  function decideIcyAction(input) {
    const { actor, now, dt, size, width, random } = input;
    const task = actor.task;
    if (task.kind === STATES.WALK) {
      const move = stepWalk(actor, /** @type {number} */ (task.tx), SPEED.icy, dt, size);
      if (move.arrived || now > task.until) {
        move.task = createTask(STATES.IDLE, randomBetween(TIMING.icyAfterWalk[0], TIMING.icyAfterWalk[1], random), now);
      }
      return move;
    }
    if (task.kind === STATES.WAVE || task.kind === STATES.ANGRY) {
      if (input.animationDone) {
        return { task: createTask(STATES.IDLE, randomBetween(TIMING.icyAfterOneShot[0], TIMING.icyAfterOneShot[1], random), now) };
      }
      return { animation: task.kind };
    }
    if (now < task.until) return { animation: task.kind === STATES.IDLE ? STATES.IDLE : /** @type {StateName} */ (task.kind) };

    if (now - input.lastInteraction > TIMING.icyInactive && input.duoHasSleep && input.buddyNear) {
      return { event: "start-duo", duoKind: "sleep", duration: 0 };
    }
    const roll = random();
    if (roll < PROBABILITY.icyWalk) {
      const tx = clampX(actor.x + randomBetween(-DISTANCE.icyWalk, DISTANCE.icyWalk, random), width, size);
      return { task: createTask(STATES.WALK, TIMING.icyWalk, now, { tx }) };
    }
    if (roll < PROBABILITY.icyDance && input.hasDance) {
      return { task: createTask(STATES.DANCE, randomBetween(TIMING.icyDance[0], TIMING.icyDance[1], random), now) };
    }
    if (roll < PROBABILITY.icySit && input.hasSit) {
      return { task: createTask(STATES.SIT, randomBetween(TIMING.icySit[0], TIMING.icySit[1], random), now) };
    }
    if (roll < PROBABILITY.icyHead && input.duoHasHead && input.buddyNear) {
      return { event: "start-duo", duoKind: "head", duration: randomBetween(TIMING.icyHead[0], TIMING.icyHead[1], random) };
    }
    return { task: createTask(STATES.IDLE, randomBetween(TIMING.icyIdle[0], TIMING.icyIdle[1], random), now) };
  }

  /**
   * @param {Object} input
   * @param {Pick<ActorState, "id" | "x" | "facing" | "task">} input.actor
   * @param {Pick<ActorState, "x" | "facing">} input.icy
   * @param {StateName} input.icyAnimation
   * @param {number} input.now
   * @param {number} input.dt
   * @param {number} input.size
   * @param {number} input.width
   * @param {boolean} input.animationDone
   * @param {boolean} input.hasSleep
   * @param {RandomSource} input.random
   * @returns {Decision}
   */
  function decideBuddyFollow(input) {
    const { actor, icy, now, dt, size, width, random } = input;
    const task = actor.task;
    if (task.kind === STATES.JUMP || task.kind === STATES.ANGRY) {
      if (input.animationDone) {
        return { task: createTask(STATES.IDLE, randomBetween(TIMING.buddyAfterOneShot[0], TIMING.buddyAfterOneShot[1], random), now) };
      }
      return { animation: task.kind };
    }
    const behind = clampX(icy.x - icy.facing * FOLLOW_GAP * size, width, size);
    const distance = Math.abs(behind - actor.x);
    const far = distance > DISTANCE.buddyFar * size;
    if (distance > DISTANCE.buddyMove * size || far) {
      let nextTask = task;
      if (!task.lagUntil) {
        nextTask = Object.assign({}, task, {
          lagUntil: now + randomBetween(TIMING.buddyFollowLag[0], TIMING.buddyFollowLag[1], random)
        });
      }
      if (now < /** @type {number} */ (nextTask.lagUntil)) return { task: nextTask, animation: STATES.IDLE };
      const move = stepWalk(Object.assign({}, actor, { task: nextTask }), behind, far ? SPEED.tteruCatchUp : SPEED.tteru, dt, size);
      if (nextTask !== task) move.task = nextTask;
      return move;
    }
    return {
      task: Object.assign({}, task, { lagUntil: 0 }),
      facing: icy.x >= actor.x ? 1 : -1,
      animation: input.icyAnimation === STATES.SIT && input.hasSleep ? STATES.SLEEP : STATES.IDLE
    };
  }

  /**
   * @param {Object} input
   * @param {Pick<ActorState, "id" | "x" | "facing" | "task">} input.actor
   * @param {number} input.now
   * @param {number} input.dt
   * @param {number} input.size
   * @param {number} input.width
   * @param {number} input.lastInteraction
   * @param {boolean} input.animationDone
   * @param {boolean} input.hasSlide
   * @param {boolean} input.hasSleep
   * @param {RandomSource} input.random
   * @returns {Decision}
   */
  function decideBuddySolo(input) {
    const { actor, now, dt, size, width, random } = input;
    const task = actor.task;
    if (task.kind === STATES.WALK || task.kind === STATES.SLIDE) {
      const speed = task.kind === STATES.SLIDE ? SPEED.tteru * 2.4 : SPEED.tteru;
      const move = stepWalk(actor, /** @type {number} */ (task.tx), speed, dt, size);
      if (task.kind === STATES.SLIDE) move.animation = STATES.SLIDE;
      if (move.arrived || now > task.until) {
        move.task = createTask(STATES.IDLE, randomBetween(TIMING.buddyAfterMove[0], TIMING.buddyAfterMove[1], random), now);
      }
      return move;
    }
    if (task.kind === STATES.JUMP || task.kind === STATES.ANGRY) {
      if (input.animationDone) {
        return { task: createTask(STATES.IDLE, randomBetween(TIMING.buddyAfterOneShot[0], TIMING.buddyAfterOneShot[1], random), now) };
      }
      return { animation: task.kind };
    }
    if (now < task.until) return { animation: task.kind === STATES.IDLE ? STATES.IDLE : /** @type {StateName} */ (task.kind) };

    const idleLong = now - input.lastInteraction > TIMING.buddyInactive;
    const roll = random();
    if (idleLong && input.hasSleep) {
      return { task: createTask(STATES.SLEEP, randomBetween(TIMING.buddyLongSleep[0], TIMING.buddyLongSleep[1], random), now) };
    }
    if (roll < PROBABILITY.buddyWalk) {
      const tx = clampX(actor.x + randomBetween(-DISTANCE.buddyWalk, DISTANCE.buddyWalk, random), width, size);
      return { task: createTask(STATES.WALK, TIMING.buddyWalk, now, { tx }) };
    }
    if (roll < PROBABILITY.buddySlide && input.hasSlide) {
      const tx = clampX(actor.x + randomBetween(-DISTANCE.buddySlide, DISTANCE.buddySlide, random), width, size);
      return { task: createTask(STATES.SLIDE, TIMING.buddySlide, now, { tx }) };
    }
    if (roll < PROBABILITY.buddySleep && input.hasSleep) {
      return { task: createTask(STATES.SLEEP, randomBetween(TIMING.buddySleep[0], TIMING.buddySleep[1], random), now) };
    }
    return { task: createTask(STATES.IDLE, randomBetween(TIMING.buddyIdle[0], TIMING.buddyIdle[1], random), now) };
  }

  /**
   * @param {Object} input
   * @param {"follow" | "solo"} input.mode
   * @param {Pick<ActorState, "id" | "x" | "facing" | "task">} input.actor
   * @param {Pick<ActorState, "x" | "facing">=} input.icy
   * @param {StateName=} input.icyAnimation
   * @param {number} input.now
   * @param {number} input.dt
   * @param {number} input.size
   * @param {number} input.width
   * @param {number} input.lastInteraction
   * @param {boolean} input.animationDone
   * @param {boolean} input.hasSlide
   * @param {boolean} input.hasSleep
   * @param {RandomSource} input.random
   * @returns {Decision}
   */
  function decideBuddyAction(input) {
    if (input.mode === "follow") {
      return decideBuddyFollow({
        actor: input.actor,
        icy: /** @type {Pick<ActorState, "x" | "facing">} */ (input.icy),
        icyAnimation: /** @type {StateName} */ (input.icyAnimation),
        now: input.now,
        dt: input.dt,
        size: input.size,
        width: input.width,
        animationDone: input.animationDone,
        hasSleep: input.hasSleep,
        random: input.random
      });
    }
    return decideBuddySolo(input);
  }

  /**
   * @param {Object} input
   * @param {Pick<ActorState, "id" | "x" | "facing" | "task">} input.actor
   * @param {number} input.now
   * @param {number} input.dt
   * @param {number} input.size
   * @param {number} input.width
   * @param {boolean} input.hasHeadWalk
   * @param {boolean} input.hasTaskAnimation
   * @param {RandomSource} input.random
   * @returns {Decision}
   */
  function chooseDuoTransition(input) {
    const { actor, now, dt, size, width, random } = input;
    const task = actor.task;
    if (task.kind === "head") {
      if (now > task.until) return { event: "end-duo" };
      if (task.tx != null) {
        const move = stepWalk(actor, task.tx, SPEED.icy, dt, size);
        const nextTask = move.arrived ? Object.assign({}, task, { tx: undefined }) : task;
        if (nextTask !== task) move.task = nextTask;
        move.animation = nextTask.tx != null ? STATES.HEAD_WALK : STATES.HEAD_IDLE;
        return move;
      }
      /** @type {Decision} */
      const decision = { animation: STATES.HEAD_IDLE };
      if (!task.next || now > task.next) {
        const nextTask = Object.assign({}, task, {
          next: now + randomBetween(TIMING.duoNextWalk[0], TIMING.duoNextWalk[1], random)
        });
        if (random() < PROBABILITY.duoWalk && input.hasHeadWalk) {
          nextTask.tx = clampX(actor.x + randomBetween(-DISTANCE.buddyWalk, DISTANCE.buddyWalk, random), width, size);
        }
        decision.task = nextTask;
      }
      return decision;
    }
    if (task.kind === STATES.HUG || task.kind === STATES.SLEEP) {
      return {
        animation: input.hasTaskAnimation ? task.kind : STATES.HEAD_IDLE,
        event: now > task.until ? "end-duo" : undefined
      };
    }
    return {};
  }

  /**
   * @param {Object} input
   * @param {number[]} input.clicks
   * @param {number} input.now
   * @param {boolean} input.isAngry
   * @param {boolean} input.animationDone
   * @param {boolean} input.supportsAngry
   * @returns {ClickDecision}
   */
  function clickReaction(input) {
    if (input.isAngry && !input.animationDone) {
      return { reaction: "ignore", clicks: input.clicks.slice() };
    }
    const clicks = input.clicks.filter((time) => input.now - time < ANGRY_WINDOW);
    clicks.push(input.now);
    if (clicks.length >= ANGRY_CLICKS) {
      return {
        reaction: "angry",
        clicks: [],
        animation: input.supportsAngry ? STATES.ANGRY : undefined
      };
    }
    return { reaction: "greet", clicks };
  }

  return Object.freeze({
    STATES,
    CONTROLS,
    SPEED,
    GRAVITY,
    FOLLOW_GAP,
    ANGRY_CLICKS,
    ANGRY_WINDOW,
    PROBABILITY,
    TIMING,
    DISTANCE,
    randomBetween,
    createTask,
    clampX,
    stepWalk,
    stepPhysics,
    isBuddyNear,
    decideIcyAction,
    decideBuddyAction,
    decideBuddyFollow,
    decideBuddySolo,
    chooseDuoTransition,
    clickReaction
  });
});
