// 아이씨 x 떼루의 행동 루프를 이식했다. icy는 주인공, tteru는 친구, duo는 합본이다.
const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d", { willReadFrequently: true });

// 셀 높이 대비 화면 표시 배율 (크기 메뉴가 여기에 곱해진다)
const BASE_SCALE = { icy: 0.5, tteru: 0.38, duo: 0.5 };
const ANGRY_CLICKS = 5;      // 이 횟수만큼
const ANGRY_WINDOW = 3000;   // 이 시간(ms) 안에 누르면 화낸다
const BUBBLE_MS = 4500;
const SPEED = { icy: 70, tteru: 80, tteruCatchUp: 140 };
const GRAVITY = 2200;
const FOLLOW_GAP = 95;

const rand = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;

let W = 0, H = 0, dpr = 1;
let settings = window.PET_PROFILE;
const pick = (list) => (list && list.length ? list[Math.floor(Math.random() * list.length)] : null);
const sheets = {};
const actors = {};
let lastInteraction = performance.now();

function resize() {
  dpr = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  for(const a of Object.values(actors)){a.x=clampX(a.x);a.y=ground();a.control="auto"}
  dirty=[];drag=null;
}
const ground = () => H - 2;

class Actor {
  constructor(id, sheet, x) {
    this.id = id;
    this.sheet = sheet;
    this.player = new Player(sheet, "idle");
    this.x = x;
    this.y = ground();
    this.vy = 0;
    this.facing = 1;
    this.visible = true;
    this.control = "auto"; // auto | drag | fall
    this.task = { kind: "idle", until: performance.now() + rand(1500, 3500) };
    this.box = null;
  }

  get scale() { return BASE_SCALE[this.id] * settings.size; }

  play(state, force) { this.player.set(state, force); }

  doTask(kind, ms, extra = {}) {
    this.task = { kind, until: performance.now() + ms, ...extra };
  }

  // 목표 x 로 걷기. 도착하면 true
  walkTo(tx, speed, dt) {
    const dx = tx - this.x;
    if (Math.abs(dx) < 4) return true;
    this.facing = dx > 0 ? 1 : -1;
    if(this.id!=="duo"&&this.task.kind!=="slide")this.play("walk");
    const step = Math.min(Math.abs(dx), speed * settings.size * dt / 1000);
    this.x += step * this.facing;
    return false;
  }

  physics(dt) {
    if (this.control !== "fall") return;
    this.vy += GRAVITY * dt / 1000;
    this.y += this.vy * dt / 1000;
    if (this.y >= ground()) {
      this.y = ground();
      this.vy = 0;
      this.control = "auto";
      this.play("idle", true);
      this.doTask("idle", rand(800, 1600));
    }
  }

  draw() {
    if (!this.visible) { this.box = null; return; }
    // 스프라이트는 오른쪽을 보고 그려져 있다
    this.box = this.player.draw(ctx, this.x, this.y, this.scale, settings.flip && this.facing < 0);
  }
}

// ---------- 행동 ----------

function clampX(x) {
  const margin = Math.min(W/2,80 * settings.size);
  return Math.max(margin, Math.min(W - margin, x));
}

function icyAI(icy, now, dt) {
  const t = icy.task;
  if (t.kind === "walk") {
    if (icy.walkTo(t.tx, SPEED.icy, dt) || now > t.until) icy.doTask("idle", rand(1500, 4000));
    return;
  }
  if (t.kind === "wave" || t.kind === "angry") {
    icy.play(t.kind);
    if (icy.player.done) icy.doTask("idle", rand(1000, 2500));
    return;
  }
  if (now < t.until) {
    icy.play(t.kind === "idle" ? "idle" : t.kind);
    return;
  }
  // 다음 행동 고르기
  const idleLong = now - lastInteraction > 120000;
  if (idleLong && actors.duo?.sheet.has("sleep") && nearTteru(icy)) return startDuo("sleep", 0);
  const r = Math.random();
  if (r < 0.5) icy.doTask("walk", 12000, { tx: clampX(icy.x + rand(-500, 500)) });
  else if (r < 0.65 && icy.sheet.has("dance")) icy.doTask("dance", rand(3500, 6000));
  else if (r < 0.8 && icy.sheet.has("sit")) icy.doTask("sit", rand(5000, 9000));
  else if (r < 0.88 && actors.duo?.sheet.has("head_idle") && nearTteru(icy)) startDuo("head", rand(15000, 25000));
  else icy.doTask("idle", rand(2000, 5000));
}

function nearTteru(icy) {
  const tteru = actors.tteru;
  return tteru && tteru.visible && tteru.control === "auto" && Math.abs(tteru.x - icy.x) < FOLLOW_GAP * 1.6 * settings.size;
}

// 함께 모드의 떼루: 아이씨 뒤를 따라다닌다
function tteruFollowAI(tteru, icy, now, dt) {
  if (tteru.task.kind === "jump" || tteru.task.kind === "angry") {
    tteru.play(tteru.task.kind);
    if (tteru.player.done) tteru.doTask("idle", rand(800, 1500));
    return;
  }
  const behind = clampX(icy.x - icy.facing * FOLLOW_GAP * settings.size);
  const far = Math.abs(behind - tteru.x) > 220 * settings.size;
  if (Math.abs(behind - tteru.x) > 30 * settings.size || far) {
    // 아이씨가 움직이기 시작하면 조금 늦게 출발
    if (!tteru.task.lagUntil) tteru.task.lagUntil = now + rand(400, 1100);
    if (now < tteru.task.lagUntil) { tteru.play("idle"); return; }
    tteru.walkTo(behind, far ? SPEED.tteruCatchUp : SPEED.tteru, dt);
    return;
  }
  tteru.task.lagUntil = 0;
  tteru.facing = icy.x >= tteru.x ? 1 : -1;
  tteru.play(icy.player.state === "sit" && tteru.sheet.has("sleep") ? "sleep" : "idle");
}

// 떼루 모드: 혼자 논다
function tteruSoloAI(tteru, now, dt) {
  const t = tteru.task;
  if (t.kind === "walk" || t.kind === "slide") {
    const speed = t.kind === "slide" ? SPEED.tteru * 2.4 : SPEED.tteru;
    const arrived = tteru.walkTo(t.tx, speed, dt);
    if (t.kind === "slide") tteru.play("slide");
    if (arrived || now > t.until) tteru.doTask("idle", rand(1500, 3500));
    return;
  }
  if (t.kind === "jump" || t.kind === "angry") {
    tteru.play(t.kind);
    if (tteru.player.done) tteru.doTask("idle", rand(800, 1500));
    return;
  }
  if (now < t.until) { tteru.play(t.kind === "idle" ? "idle" : t.kind); return; }
  const idleLong = now - lastInteraction > 90000;
  const r = Math.random();
  if (idleLong && tteru.sheet.has("sleep")) tteru.doTask("sleep", rand(20000, 40000));
  else if (r < 0.55) tteru.doTask("walk", 12000, { tx: clampX(tteru.x + rand(-400, 400)) });
  else if (r < 0.75 && tteru.sheet.has("slide")) tteru.doTask("slide", 6000, { tx: clampX(tteru.x + rand(-600, 600)) });
  else if (r < 0.85 && tteru.sheet.has("sleep")) tteru.doTask("sleep", rand(8000, 15000));
  else tteru.doTask("idle", rand(2000, 5000));
}

// ---------- 합본(떼루가 머리 위 / 안기 / 같이 졸기) ----------

function startDuo(kind, ms) {
  const { icy, tteru, duo } = actors;
  if (!duo || !duo.sheet.has(kind==="head"?"head_idle":kind)) return;
  duo.x = icy.x;
  duo.y = ground();
  duo.facing = icy.facing;
  duo.visible = true;
  duo.control = "auto";
  duo.play(kind==="head"?"head_idle":kind,true);
  icy.visible = false;
  tteru.visible = false;
  duo.doTask(kind, ms || 600000, { started: performance.now() });
}

function endDuo() {
  const { icy, tteru, duo } = actors;
  if (!duo || !duo.visible) return;
  duo.visible = false;
  icy.visible = true;
  icy.x = duo.x;
  icy.y = duo.y;
  icy.facing = duo.facing;
  icy.control = duo.control === "drag" ? "fall" : duo.control;
  icy.doTask("idle", rand(1500, 3000));
  tteru.visible = true;
  tteru.x = clampX(duo.x - duo.facing * FOLLOW_GAP * settings.size);
  tteru.y = ground();
  tteru.control = "auto";
  tteru.play("jump", true);
  tteru.doTask("jump", 0);
}

function duoAI(duo, now, dt) {
  const t = duo.task;
  if (t.kind === "head") {
    if (now > t.until) return endDuo();
    if (t.tx != null) {
      if (duo.walkTo(t.tx, SPEED.icy, dt)) t.tx = null;
      duo.play(t.tx != null ? "head_walk" : "head_idle");
      return;
    }
    duo.play("head_idle");
    if (!t.next || now > t.next) {
      t.next = now + rand(2500, 5000);
      if (chance(0.6) && duo.sheet.has("head_walk")) t.tx = clampX(duo.x + rand(-400, 400));
    }
    return;
  }
  if (t.kind === "hug" || t.kind === "sleep") {
    duo.play(duo.sheet.has(t.kind) ? t.kind : "head_idle");
    if (now > t.until) endDuo();
  }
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
    a.physics(dt);
    if (!joining&&a.control === "auto") {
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
    if (drag.moved && a.sheet.has("drag")) a.play("drag");
    return;
  }
  setInteractive(Boolean(actorAt(e.clientX, e.clientY)));
});

window.addEventListener("mousedown", (e) => {
  const a = actorAt(e.clientX, e.clientY);
  if (!a || e.button !== 0) return;
  lastInteraction = performance.now();
  drag = { actor: a, offX: e.clientX - a.x, offY: e.clientY - a.y, sx: e.clientX, sy: e.clientY, moved: false };
  a.control = "drag";
});

window.addEventListener("mouseup", () => {
  if (!drag) return;
  const { actor: a, moved } = drag;
  drag = null;
  if (moved) {
    a.control = "fall";
    a.vy = 0;
    if (a === actors.duo && !a.sheet.has("drag")) endDuo();
    return;
  }
  a.control = "auto";
  a.y = ground();
  onClick(a);
});

window.addEventListener("dblclick", (e) => {
  const a = actorAt(e.clientX, e.clientY);
  if (a && a === actors.icy && actors.duo?.sheet.has("hug")) meet("hug");
});

// 펫 위 오른쪽 클릭 = 설정 메뉴
window.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (actorAt(e.clientX, e.clientY)) window.pet.showMenu();
});

// 아이씨는 손 흔들기, 떼루는 폴짝 (한 번 하고 끝나는 동작)
function oneShot(a, state) {
  if (!a.sheet.has(state)) return false;
  a.play(state, true);
  a.doTask(state, 0);
  return true;
}
const greet = (a) => oneShot(a, a === actors.icy ? "wave" : "jump");

const clickLog = new Map(); // actor -> 최근 클릭 시각들
function onClick(a) {
  const now = performance.now();
  if (a === actors.duo) { // 합본을 누르면 떼루가 내려온다
    endDuo();
    say(pick(settings.lines.icy), actors.icy);
    return;
  }
  if (a.task.kind === "angry" && !a.player.done) return; // 화난 중엔 무시
  const recent = (clickLog.get(a) || []).filter((t) => now - t < ANGRY_WINDOW);
  recent.push(now);
  clickLog.set(a, recent);
  const who = a === actors.icy ? "icy" : "tteru";
  if (recent.length >= ANGRY_CLICKS) {
    clickLog.set(a, []);
    if (!oneShot(a, "angry")) greet(a);
    say(pick(settings.lines[`${who}Angry`]) || "💢", a);
    return;
  }
  greet(a);
  say(pick(settings.lines[who]), a);
}
