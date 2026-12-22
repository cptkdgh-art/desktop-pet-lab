// sprite-gen 아틀라스 재생기. manifest.frame_layout.rows 의 rect 를 그대로 쓴다.
class SpriteSheet {
  constructor(id, data) {
    this.id = id;
    this.layout = data.manifest.frame_layout;
    this.anim = data.manifest.animation.rows;
    this.image = new Image();
    this.ready = new Promise((resolve, reject) => {
      this.image.onload = resolve;
      this.image.onerror = () => reject(new Error(`아틀라스 로드 실패: ${data.atlas}`));
    });
    this.image.src = data.atlas;
  }

  has(state) {
    return Boolean(this.layout.rows[state]);
  }

  frames(state) {
    return this.layout.rows[state] || [];
  }

  frameMs(state) {
    const row = this.anim[state];
    return row ? 1000 / (row.fps || 6) : 160;
  }

  loops(state) {
    const row = this.anim[state];
    return row ? row.loop !== false : true;
  }
}

// 한 캐릭터가 지금 무슨 상태의 몇 번째 프레임인지 들고 있는 재생 헤드
class Player {
  constructor(sheet, state) {
    this.sheet = sheet;
    this.set(state);
  }

  set(state, force = false) {
    if (!force && state === this.state) return;
    this.state = this.sheet.has(state) ? state : "idle";
    this.index = 0;
    this.elapsed = 0;
    this.done = false;
  }

  update(dt) {
    const frames = this.sheet.frames(this.state);
    if (!frames.length || this.done) return;
    this.elapsed += dt;
    const ms = this.sheet.frameMs(this.state);
    while (this.elapsed >= ms) {
      this.elapsed -= ms;
      if (this.index + 1 < frames.length) this.index += 1;
      else if (this.sheet.loops(this.state)) this.index = 0;
      else { this.done = true; break; }
    }
  }

  // (x, y) = 발 밑 중앙. flip = 왼쪽 보기
  draw(ctx, x, y, scale, flip) {
    const rect = this.sheet.frames(this.state)[this.index];
    if (!rect) return null;
    const w = rect.w * scale;
    const h = rect.h * scale;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(this.sheet.image, rect.x, rect.y, rect.w, rect.h, -w / 2, -h, w, h);
    ctx.restore();
    return { x: x - w / 2, y: y - h, w, h };
  }
}

window.SpriteSheet = SpriteSheet;
window.Player = Player;
