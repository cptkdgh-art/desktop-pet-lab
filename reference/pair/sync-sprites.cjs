// 03_모션의 sprite-gen 런에서 완성된 아틀라스와 manifest 를 앱으로 가져온다.
// 결과: assets/sprites/<id>/sheet.webp + assets/sprites/sprites.js (window.SPRITES)
const fs = require("fs");
const path = require("path");

const app = path.resolve(__dirname, "..");
const runs = path.resolve(app, "..", "03_모션");
const out = path.join(app, "assets", "sprites");
fs.mkdirSync(out, { recursive: true });

const sprites = {};
for (const id of ["icy", "tteru", "duo", "icy_bikini", "duo_bikini"]) {
  const manifestPath = path.join(runs, id, "manifest.json");
  // WebP 변환은 03_모션/assemble.sh 가 한다 (PNG 대비 1/5~1/10)
  const atlasPath = path.join(runs, id, "sheet.webp");
  if (!fs.existsSync(manifestPath) || !fs.existsSync(atlasPath)) {
    console.log(`${id}: 아직 합성 안 됨 — 건너뜀`);
    continue;
  }
  fs.mkdirSync(path.join(out, id), { recursive: true });
  fs.copyFileSync(atlasPath, path.join(out, id, "sheet.webp"));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  sprites[id] = {
    atlas: `../assets/sprites/${id}/sheet.webp`,
    manifest: { frame_layout: manifest.frame_layout, animation: manifest.animation },
  };
  console.log(`${id}: ${Object.keys(manifest.frame_layout.rows).join(", ")}`);
}

fs.writeFileSync(path.join(out, "sprites.js"), `window.SPRITES = ${JSON.stringify(sprites)};\n`);
console.log(`→ ${path.join(out, "sprites.js")}`);
