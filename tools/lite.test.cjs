const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

test('lite writes a self-contained private profile, refusing to overwrite', t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'pet-test-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const dir = path.join(temp,'profile');
  const run = (...args) => spawnSync(process.execPath,[
    'tools/create.cjs','--out',dir,'--lite',...args
  ],{cwd:path.resolve(__dirname,'..'),encoding:'utf8'});
  const ready = run('--config','examples/pair.json');
  assert.equal(ready.status,0,ready.stderr);
  assert.deepEqual(fs.readdirSync(dir),['pet.json']);
  const file = path.join(dir,'pet.json');
  const before = fs.readFileSync(file,'utf8');
  const p = JSON.parse(before);
  assert.equal(p.art.icy.walk.frames,6);
  assert.match(p.art.duo.hug.src,/^data:image\/png;base64,/);
  assert.deepEqual(p.reminders[0].days,[1,2,3,4,5]);
  assert.notEqual(run('--image','examples/fox.png').status,0);
  assert.equal(fs.readFileSync(file,'utf8'),before);
});
