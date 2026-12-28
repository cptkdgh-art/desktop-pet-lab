// @ts-check
// 아이씨 x 떼루의 행동 루프를 이식했다. icy는 주인공, tteru는 친구, duo는 합본이다.
/** @typedef {"icy" | "tteru" | "duo"} ActorId */
/** @typedef {"idle" | "walk" | "sleep" | "wave" | "jump" | "dance" | "sit" | "angry" | "drag" | "slide" | "head_idle" | "head_walk" | "hug"} StateName */
/** @typedef {{kind: StateName | "head", until: number, tx?: number, lagUntil?: number, next?: number, started?: number}} Task */
/** @typedef {{name: string, buddy: string, size: number, mode: "icy" | "tteru" | "together", flip: boolean, lines: Record<string, string[]>, reminders: Array<{text: string, time: string, days: number[]}>, quiet: string[], art: Record<string, unknown>}} PetSettings */

const StateMachine = /** @type {any} */ (window).PetState;
const { STATES, CONTROLS, SPEED, FOLLOW_GAP, TIMING } = StateMachine;
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById("stage"));
const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d", { willReadFrequently: true }));

// 셀 높이 대비 화면 표시 배율 (크기 메뉴가 여기에 곱해진다)
const BASE_SCALE = { icy: 0.5, tteru: 0.38, duo: 0.5 };
const BUBBLE_MS = 4500;

let W = 0, H = 0, dpr = 1;
let settings = /** @type {PetSettings} */ ((/** @type {any} */ (window)).PET_PROFILE);
/** @param {string[] | undefined} list */
const pick = (list) => (list && list.length ? list[Math.floor(Math.random() * list.length)] : null);
/** @type {Record<string, any>} */
const sheets = {};
/** @type {Partial<Record<ActorId, Actor>>} */
const actors = {};
let lastInteraction = performance.now();

function resize() {
  dpr = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  for(const a of Object.values(actors)){a.x=clampX(a.x);a.y=ground();a.control=CONTROLS.AUTO}
  dirty=[];drag=null;
}
const ground = () => H - 2;

class Actor {
  /** @param {ActorId} id @param {any} sheet @param {number} x */
  constructor(id, sheet, x) {
    this.id = id;
    this.sheet = sheet;
    this.player = new Player(sheet, STATES.IDLE);
    this.x = x;
    this.y = ground();
    this.vy = 0;
    /** @type {1 | -1} */
    this.facing = 1;
    this.visible = true;
    /** @type {"auto" | "drag" | "fall"} */
    this.control = CONTROLS.AUTO;
    /** @type {Task} */
    this.task = StateMachine.createTask(
      STATES.IDLE,
      StateMachine.randomBetween(TIMING.initialIdle[0], TIMING.initialIdle[1], Math.random),
      performance.now()
    );
    /** @type {{x: number, y: number, w: number, h: number} | null} */
    this.box = null;
  }

  get scale() { return BASE_SCALE[this.id] * settings.size; }

  /** @param {StateName} state @param {boolean=} force */
  play(state, force) { this.player.set(state, force); }

  /** @param {Task["kind"]} kind @param {number} ms @param {Partial<Task>=} extra */
  doTask(kind, ms, extra) {
    this.task = StateMachine.createTask(kind, ms, performance.now(), extra);
  }

  // 목표 x 로 걷기. 도착하면 true
  /** @param {number} tx @param {number} speed @param {number} dt */
  walkTo(tx, speed, dt) {
    const decision = StateMachine.stepWalk(this, tx, speed, dt, settings.size);
    applyActorDecision(this, decision);
    return Boolean(decision.arrived);
  }

  /** @param {number} dt @param {number} now */
  physics(dt, now) {
    applyActorDecision(this, StateMachine.stepPhysics(this, dt, ground(), now, Math.random));
  }

  draw() {
    if (!this.visible) { this.box = null; return; }
    // 스프라이트는 오른쪽을 보고 그려져 있다
    this.box = this.player.draw(ctx, this.x, this.y, this.scale, settings.flip && this.facing < 0);
  }
}

/** @param {Actor} actor @param {any} decision */
function applyActorDecision(actor, decision) {
  if (decision.x !== undefined) actor.x = decision.x;
  if (decision.y !== undefined) actor.y = decision.y;
  if (decision.vy !== undefined) actor.vy = decision.vy;
  if (decision.facing !== undefined) actor.facing = decision.facing;
  if (decision.control !== undefined) actor.control = decision.control;
  if (decision.animation) actor.play(decision.animation, decision.forceAnimation);
  if (decision.task) actor.task = decision.task;
}

// ---------- 행동 ----------

/** @param {number} x */
function clampX(x) {
  return StateMachine.clampX(x, W, settings.size);
}

/** @param {Actor} icy @param {number} now @param {number} dt */
function icyAI(icy, now, dt) {
  const buddyNear = StateMachine.isBuddyNear(icy, actors.tteru, settings.size);
  const decision = StateMachine.decideIcyAction({
    actor: icy,
    now,
    dt,
    size: settings.size,
    width: W,
    lastInteraction,
    animationDone: icy.player.done,
    hasDance: icy.sheet.has(STATES.DANCE),
    hasSit: icy.sheet.has(STATES.SIT),
    duoHasSleep: Boolean(actors.duo?.sheet.has(STATES.SLEEP)),
    duoHasHead: Boolean(actors.duo?.sheet.has(STATES.HEAD_IDLE)),
    buddyNear,
    random: Math.random
  });
  applyActorDecision(icy, decision);
  if (decision.event === "start-duo") startDuo(decision.duoKind, decision.duration);
}

// 함께 모드의 떼루: 아이씨 뒤를 따라다닌다
/** @param {Actor} tteru @param {Actor} icy @param {number} now @param {number} dt */
function tteruFollowAI(tteru, icy, now, dt) {
  applyActorDecision(tteru, StateMachine.decideBuddyAction({
    mode: "follow",
    actor: tteru,
    icy,
    icyAnimation: icy.player.state,
    now,
    dt,
    size: settings.size,
    width: W,
    lastInteraction,
    animationDone: tteru.player.done,
    hasSlide: tteru.sheet.has(STATES.SLIDE),
    hasSleep: tteru.sheet.has(STATES.SLEEP),
    random: Math.random
  }));
}

// 떼루 모드: 혼자 논다
/** @param {Actor} tteru @param {number} now @param {number} dt */
function tteruSoloAI(tteru, now, dt) {
  applyActorDecision(tteru, StateMachine.decideBuddyAction({
    mode: "solo",
    actor: tteru,
    now,
    dt,
    size: settings.size,
    width: W,
    lastInteraction,
    animationDone: tteru.player.done,
    hasSlide: tteru.sheet.has(STATES.SLIDE),
    hasSleep: tteru.sheet.has(STATES.SLEEP),
    random: Math.random
  }));
}

// ---------- 합본(떼루가 머리 위 / 안기 / 같이 졸기) ----------

/** @param {"head" | "hug" | "sleep"} kind @param {number=} ms */
function startDuo(kind, ms) {
  const { icy, tteru, duo } = actors;
  const animation = kind === "head" ? STATES.HEAD_IDLE : kind;
  if (!icy || !tteru || !duo || !duo.sheet.has(animation)) return;
  duo.x = icy.x;
  duo.y = ground();
  duo.facing = icy.facing;
  duo.visible = true;
  duo.control = CONTROLS.AUTO;
  duo.play(animation, true);
  icy.visible = false;
  tteru.visible = false;
  duo.doTask(kind, ms || TIMING.duoDefault, { started: performance.now() });
}

function endDuo() {
  const { icy, tteru, duo } = actors;
  if (!icy || !tteru || !duo || !duo.visible) return;
  duo.visible = false;
  icy.visible = true;
  icy.x = duo.x;
  icy.y = duo.y;
  icy.facing = duo.facing;
  icy.control = duo.control === CONTROLS.DRAG ? CONTROLS.FALL : duo.control;
  icy.doTask(STATES.IDLE, StateMachine.randomBetween(TIMING.splitIcyIdle[0], TIMING.splitIcyIdle[1], Math.random));
  tteru.visible = true;
  tteru.x = clampX(duo.x - duo.facing * FOLLOW_GAP * settings.size);
  tteru.y = ground();
  tteru.control = CONTROLS.AUTO;
  tteru.play(STATES.JUMP, true);
  tteru.doTask(STATES.JUMP, 0);
}

/** @param {Actor} duo @param {number} now @param {number} dt */
function duoAI(duo, now, dt) {
  const decision = StateMachine.chooseDuoTransition({
    actor: duo,
    now,
    dt,
    size: settings.size,
    width: W,
    hasHeadWalk: duo.sheet.has(STATES.HEAD_WALK),
    hasTaskAnimation: duo.sheet.has(duo.task.kind),
    random: Math.random
  });
  applyActorDecision(duo, decision);
  if (decision.event === "end-duo") endDuo();
}

// ---------- 루프 ----------

// 가볍게: 스프라이트가 초당 8장 이하라 30fps 로 충분하고, 화면 전체 대신 그렸던 자리만 지운다
const FRAME_MS = 1000 / 30;
let prev = performance.now();
let dirty = [];
let bubble = null; // { text, until }

function frame(now) {
  requestAnimationFrame(frame);
  if (now - prev < FRAME_MS - 2) return;
  const dt = Math.min(100, now - prev);
  prev = now;
  const { icy, tteru, duo } = actors;
  const mode = icy ? settings.mode : "tteru";
  const together = mode === "together";
  if (!together && duo && duo.visible) duo.visible = false;
  const duoOn = Boolean(duo && duo.visible);
  if (icy) icy.visible = (together || mode === "icy") && !duoOn;
  if(tteru)tteru.visible = (together || mode === "tteru") && !duoOn;
  const joining=approach(now,dt);

  for (const a of Object.values(actors)) {
    if (!a.visible) continue;
    a.physics(dt, now);
    if (!joining && a.control === CONTROLS.AUTO) {
      if (a === icy) icyAI(icy, now, dt);
      else if (a === tteru) together ? tteruFollowAI(tteru, icy, now, dt) : tteruSoloAI(tteru, now, dt);
      else if (a === duo) duoAI(duo, now, dt);
    }
    a.player.update(dt);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const r of dirty) ctx.clearRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
  dirty = [];
  // 떼루가 앞에 오도록 아이씨 먼저
  for (const a of [icy, duo, tteru]) {
    if (!a) continue;
    a.draw();
    if (a.box) dirty.push(a.box);
  }
  drawBubble(now);
  if(cursor&&!drag)setInteractive(Boolean(actorAt(cursor.x,cursor.y)));
}

function say(text, actor, ms = BUBBLE_MS) {
  if (text) bubble = { text, actor, until: performance.now() + ms };
}

// 말풍선: 말한 캐릭터(없으면 보이는 캐릭터) 머리 위에 띄운다
function drawBubble(now) {
  if (!bubble) return;
  if (now > bubble.until) { bubble = null; return; }
  const own = bubble.actor && bubble.actor.visible && bubble.actor.box ? bubble.actor : null;
  const anchor = own || [actors.duo, actors.icy, actors.tteru].find((a) => a && a.visible && a.box);
  if (!anchor) return;
  ctx.font = `bold ${Math.round(15 * Math.max(1, settings.size))}px "Malgun Gothic", sans-serif`;
  const pad = 10;
  const w = Math.min(320, ctx.measureText(bubble.text).width) + pad * 2;
  const h = 34 * Math.max(1, settings.size);
  const x = Math.max(4, Math.min(W - w - 4, anchor.box.x + anchor.box.w / 2 - w / 2));
  const y = Math.max(4, anchor.box.y + anchor.box.h * 0.08 - h - 10);
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  ctx.strokeStyle = "#5b8def";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.moveTo(x + w / 2 - 7, y + h);
  ctx.lineTo(x + w / 2, y + h + 9);
  ctx.lineTo(x + w / 2 + 7, y + h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2c3e6b";
  ctx.textBaseline = "middle";
  ctx.fillText(bubble.text, x + pad, y + h / 2, w - pad * 2);
  dirty.push({ x, y, w, h: h + 10 });
}

// ---------- 마우스 ----------

let interactive = false;
let drag = null;
let cursor=null;

function actorAt(px, py) {
  if(px<0||py<0||px>=W||py>=H)return null;
  // 투명 픽셀은 통과시킨다
  const pixel = ctx.getImageData(Math.floor(px * dpr), Math.floor(py * dpr), 1, 1).data;
  if (pixel[3] < 16) return null;
  for (const a of [actors.tteru, actors.duo, actors.icy]) {
    const b = a && a.visible && a.box;
    if (b && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return a;
  }
  return null;
}

function setInteractive(on) {
  if (on === interactive) return;
  interactive = on;
  window.pet.setIgnoreMouse(!on);
}

window.addEventListener("mousemove", (e) => {
  if (drag) {
    const a = drag.actor;
    a.x = clampX(e.clientX - drag.offX);
    a.y = Math.max(40,Math.min(ground(),e.clientY - drag.offY));
    drag.moved = drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6;
    if (drag.moved && a.sheet.has(STATES.DRAG)) a.play(STATES.DRAG);
    return;
  }
  setInteractive(Boolean(actorAt(e.clientX, e.clientY)));
});

window.addEventListener("mousedown", (e) => {
  const a = actorAt(e.clientX, e.clientY);
  if (!a || e.button !== 0) return;
  lastInteraction = performance.now();
  drag = { actor: a, offX: e.clientX - a.x, offY: e.clientY - a.y, sx: e.clientX, sy: e.clientY, moved: false };
  a.control = CONTROLS.DRAG;
});

window.addEventListener("mouseup", () => {
  if (!drag) return;
  const { actor: a, moved } = drag;
  drag = null;
  if (moved) {
    a.control = CONTROLS.FALL;
    a.vy = 0;
    if (a === actors.duo && !a.sheet.has(STATES.DRAG)) endDuo();
    return;
  }
  a.control = CONTROLS.AUTO;
  a.y = ground();
  onClick(a);
});

window.addEventListener("dblclick", (e) => {
  const a = actorAt(e.clientX, e.clientY);
  if (a && a === actors.icy && actors.duo?.sheet.has(STATES.HUG)) meet(STATES.HUG);
});

// 펫 위 오른쪽 클릭 = 설정 메뉴
window.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (actorAt(e.clientX, e.clientY)) window.pet.showMenu();
});

// 아이씨는 손 흔들기, 떼루는 폴짝 (한 번 하고 끝나는 동작)
/** @param {Actor} actor @param {StateName} state */
function oneShot(actor, state) {
  if (!actor.sheet.has(state)) return false;
  actor.play(state, true);
  actor.doTask(state, 0);
  return true;
}
/** @param {Actor} actor */
const greet = (actor) => oneShot(actor, actor === actors.icy ? STATES.WAVE : STATES.JUMP);

/** @type {Map<Actor, number[]>} */
const clickLog = new Map(); // actor -> 최근 클릭 시각들
/** @param {Actor} actor */
function onClick(actor) {
  const now = performance.now();
  if (actor === actors.duo) { // 합본을 누르면 떼루가 내려온다
    endDuo();
    say(pick(settings.lines.icy), actors.icy);
    return;
  }
  const result = StateMachine.clickReaction({
    clicks: clickLog.get(actor) || [],
    now,
    isAngry: actor.task.kind === STATES.ANGRY,
    animationDone: actor.player.done,
    supportsAngry: actor.sheet.has(STATES.ANGRY)
  });
  if (result.reaction === "ignore") return;
  clickLog.set(actor, result.clicks);
  const who = actor === actors.icy ? "icy" : "tteru";
  if (result.reaction === "angry") {
    if (result.animation) oneShot(actor, result.animation);
    else greet(actor);
    say(pick(settings.lines[`${who}Angry`]) || "💢", actor);
    return;
  }
  greet(actor);
  say(pick(settings.lines[who]), actor);
}
