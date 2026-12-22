// Draw one transparent atlas cell. All animation comes from the frame index.
window.drawPetFrame = function drawPetFrame(c, id, state, i, count, w, h) {
  const phase = i * 2 * Math.PI / count;
  const wave = Math.sin(phase), bounce = Math.abs(wave);
  const walk = state === 'walk' || state === 'head_walk';
  const dance = state === 'dance', angry = state === 'angry';
  const sleep = state === 'sleep', drag = state === 'drag';
  const hug = state === 'hug', sit = state === 'sit' || sleep;
  const blink = sleep || (state.endsWith('idle') && i === 2);
  const ink = '#482d42', cream = '#fff2d6', orange = '#ffab62';
  const mint = '#70e1ca', navy = '#34456c';
  function at(x, y, angle, sx, sy, draw) {
    c.save();
    try {
      c.translate(x, y);
      c.rotate(angle);
      c.scale(sx, sy);
      draw();
    } finally { c.restore(); }
  }
  function shade(top, bottom, a, b) {
    const g = c.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  function paint(p, fill, line = 5, color = ink) {
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (line) { c.strokeStyle = color; c.lineWidth = line; c.stroke(p); }
  }
  const path = (d, ...style) => paint(new Path2D(d), ...style);
  function oval(x, y, rx, ry, ...style) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    paint(p, ...style);
  }
  function spark(x, y, size, color = '#ffd568') {
    at(x, y, 0, size, size, () =>
      path('M0 -1 Q.16 -.13 .8 0 Q.16 .13 0 1 Q-.16 .13 -.8 0 Q-.16 -.13 0 -1', color, 0));
  }
  function eye(x, y, sign, closed, size = 1) {
    at(x, y, 0, size, size, () => {
      if (closed) {
        path(sleep ? 'M-12 0 Q0 12 12 0' : 'M-12 2 Q0 -13 12 2', null, 5);
        return;
      }
      oval(0, 0, 11, drag ? 18 : 15, '#352139', 0);
      oval(1, 7, 7, 5, '#956178', 0);
      oval(-3, -7, 4.8, 5, 'white', 0);
      oval(5, 2, 2.2, 2.2, 'white', 0);
      if (angry) at(0, -19, 0, sign, 1, () => path('M-11 5 L12 -6', null, 6));
    });
  }
  function bird(x, y, scale, tilt, perched) {
    at(x, y, tilt, scale, scale, () => {
      const stride = walk && !perched ? wave : 0;
      for (const s of [-1, 1]) {
        oval(s * 31 + s * stride * 15, 80 - Math.max(0, s * stride * 16), 20, 10, '#ffbd50');
      }
      const blue = shade(-87, 82, '#98eefb', '#448ae3');
      path('M-11 -74 Q-53 -110 -17 -98 Q-5 -96 6 -81 Q7 -110 23 -99 Q34 -89 15 -71', '#6abeee');
      path('M-91 6 C-88 -52 -56 -79 0 -79 C55 -79 89 -40 92 14 Q100 85 6 84 Q-99 86 -91 6Z', blue);
      path('M-71 24 Q-51 -16 8 -6 Q69 -14 81 28 Q87 79 8 80 Q-67 83 -71 24Z', '#e5fbff', 0);
      for (const s of [-1, 1]) {
        const flap = drag || state === 'jump' ? 1.18 + .68 * wave : .28 + .16 * wave;
        at(73 * s, 7, -s * flap, s, 1, () => {
          path('M0 0 Q30 10 19 48 Q10 68 -7 43 Q-15 33 -13 23', '#529ae3');
          path('M3 24 L7 38', null, 4, '#a2e6ff');
        });
        oval(11 + 52 * s, 20, 13, 8, '#ffaba8', 0);
        eye(11 + 36 * s, 0, s, blink || hug || state === 'jump', .86);
      }
      path('M-5 13 Q11 -2 29 13 Q15 38 -5 13Z', '#ffd452', 4);
      path('M-4 14 Q12 17 27 14', null, 3, '#cb6c45');
      oval(-35, -56, 10, 5, '#d7fbff', 0);
      oval(-51, -46, 5, 3, '#d7fbff', 0);
      spark(13, 51, 13);
    });
  }
  function fox() {
    const step = walk ? wave : 0;
    const lift = walk ? bounce * 10 : dance ? Math.max(0, wave * 24) : 0;
    const shift = dance ? 14 * wave : 0;
    const low = sit ? 29 : 0;
    const chest = -lift + low + (walk ? 0 : wave * 3);
    // The tail tip and scarf trail behind the body.
    at(-42, -59 - lift, .085 * wave, 1, 1, () => {
      path('M0 4 C-39 43 -113 20 -102 -45 Q-97 -81 -107 -107 Q-50 -103 -39 -59 Q-35 -42 0 -32Z', shade(-87, 25, orange, '#e96d47'));
      path('M-103 -104 Q-60 -99 -46 -68 L-70 -67 L-64 -50 L-80 -57 L-98 -37 Q-93 -84 -103 -104', cream, 0);
    });
    for (const s of [-1, 1]) {
      const dx = s * (sit ? 46 : 33) + step * s * 20;
      const dy = -16 - Math.max(0, s * step * 17) - (dance ? lift : 0);
      at(dx, dy, drag ? s * wave * .38 : 0, 1, 1, () => {
        oval(0, -14, 20, 28, '#a85742');
        oval(4, 0, 22, 14, '#623649');
        path('M-8 -2 Q-5 -7 1 -7', null, 4, '#ab6b69');
      });
    }
    at(shift, chest, 0, 1, 1, () => {
      path('M-52 -182 Q-93 -76 -58 -46 Q-15 -17 53 -40 Q88 -64 52 -178Z', shade(-160, -40, '#ffcc81', '#f48448'));
      oval(18, -94, 41, 54, cream, 0);
      path('M40 -161 L-45 -62', null, 16);
      path('M40 -161 L-45 -62', null, 9, navy);
      at(-53, -71, -.16 + wave * .06, 1, 1, () => {
        path('M-34 -21 Q-34 -30 -23 -30 H21 Q34 -30 34 -18 V17 Q34 30 22 30 H-23 Q-34 30 -34 20Z', navy);
        path('M-33 -20 L0 4 L33 -20 L33 -13 L0 12 L-33 -13Z', '#9bc9ed', 0);
        oval(0, 6, 8, 8, '#ffcc64', 3);
      });
      at(-43, -160, wave * .12, 1, 1, () => {
        path('M0 -5 Q-38 13 -76 2 L-68 20 L-81 29 Q-28 47 8 12Z', '#39bfae');
      });
      path('M-71 -184 Q-80 -162 -63 -145 Q6 -119 67 -145 Q82 -162 67 -182Z', mint);
      path('M-28 -145 Q12 -135 46 -145', null, 4, '#25ab9e');
      oval(9, -139, 13, 13, '#ffbf42', 4);
      spark(9, -140, 9, cream);
      if (hug || sleep) bird(9, -96, .59, -.1, true);
      for (const s of [-1, 1]) {
        let angle = -.24 * s + step * s * .84;
        if (state === 'wave' && s === 1) angle = -1.93 + .37 * wave;
        if (dance) angle = -s * 1.75 + .48 * wave;
        if (drag) angle = -s * (.62 + .38 * wave);
        if (hug || sleep || angry) angle = s * 1.03;
        at(s * 53, -125, angle, 1, 1, () => {
          oval(0, 21, 17, 32, orange);
          oval(0, 43, 17, 16, '#754353', 4);
          if (state === 'wave' || dance) oval(0, 44, 8, 7, '#ffaaa3', 0);
        });
      }
    });
    const nod = dance ? .1 * wave : sleep ? -.1 : .033 * wave;
    at(shift, -253 + chest + (angry ? 5 * wave : 0), nod, 1, 1, () => {
      for (const s of [-1, 1]) {
        at(0, 0, 0, s, 1, () => {
          path('M32 -75 Q65 -139 94 -145 Q116 -141 102 -35Z', orange, 6);
          path('M51 -77 Q74 -122 92 -127 Q99 -116 88 -54Z', '#f6766e', 0);
          path('M54 -77 L70 -92 L70 -81 L87 -96 L83 -61Z', cream, 0);
        });
      }
      path('M-106 0 Q-108 -89 -14 -94 Q-22 -105 -32 -105 Q-12 -112 3 -97 L-2 -110 Q12 -110 23 -93 Q100 -88 108 0 L122 17 L108 20 L120 32 Q109 68 63 80 Q0 102 -64 81 Q-109 68 -120 32 L-108 20 L-122 17Z', shade(-91, 72, '#ffcd88', '#f88445'), 6);
      path('M-115 33 Q-51 23 11 43 Q54 26 115 33 Q95 84 11 88 Q-92 87 -115 33', cream, 0);
      for (const s of [-1, 1]) {
        oval(10 + s * 71, 32, 17, 9, '#ff8981', 0);
        eye(11 + 49 * s, 12, s, blink || hug || dance, 1.2);
        oval(11 + 48 * s, -19, 10, 5, cream, 0);
      }
      path('M1 30 Q9 24 22 30 Q20 39 11 40 Q3 38 1 30', ink, 0);
      if (drag) oval(11, 51, 6, 8, ink, 0);
      else path(angry ? 'M-2 54 Q12 43 24 54' : 'M-9 45 Q0 57 11 43 Q22 57 31 45', null, 4);
      if (state.startsWith('head_')) bird(4, -136, .58, -.12 * wave, true);
    });
    if (state === 'wave') spark(129, -218 + 8 * wave, 14);
    if (dance) spark(wave < 0 ? 126 : -126, -317, 18);
  }
  c.save();
  try {
    c.beginPath(); c.rect(0, 0, w, h); c.clip();
    c.lineJoin = c.lineCap = 'round';
    c.translate(w / 2, h - 9);
    if (id === 'tteru') {
      const jump = state === 'jump' ? [0, 28, 45, 18][i] : 0;
      const slide = state === 'slide';
      bird(0, (slide ? -69 : -82) - jump - (walk ? 6 * bounce : 2 * wave),
        slide ? .74 : .89, slide ? .47 : wave * (drag ? .19 : .065), false);
    } else fox();
  } finally { c.restore(); }
};
