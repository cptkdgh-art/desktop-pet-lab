// No package installation or network required. Work only in a new destination.
const fs=require('node:fs'), path=require('node:path');
const {parseArgs}=require('node:util');
const {validateProfile}=require('../web/profile-schema.js');
const root=path.resolve(__dirname,'..');
const {values:v}=parseArgs({options:{lite:{type:'boolean'},...Object.fromEntries(['image','buddy','name','friend','out','config','message','time'].map(k=>[k,{type:'string'}]))}});
if(!v.out)throw Error('예: node tools/create.cjs --out ../my-pet --image fox.png --name 보리');
const out=path.resolve(v.out);
if(fs.existsSync(out))throw Error('이미 있는 폴더는 보존합니다. 새 --out 경로를 정하세요.');
if(v.config&&Object.keys(v).some(k=>!['config','out','lite'].includes(k)))throw Error('--config에는 --out과 --lite만 함께 쓰세요.');
if(v.buddy&&!v.image)throw Error('친구를 추가할 때는 주인공 --image도 필요합니다.');
const c=v.config?JSON.parse(fs.readFileSync(v.config,'utf8').replace(/^\uFEFF/,'')):{
 name:v.name,buddy:v.friend,art:v.image?{icy:{idle:v.image},...(v.buddy?{tteru:{idle:v.buddy}}:{})}:{},
 reminders:v.time?[{time:v.time,days:[0,1,2,3,4,5,6],text:v.message||'잠깐 쉬어 가요.'}]:[]
};
if(v.message&&!v.time)throw Error('--message에는 --time이 필요합니다.');
const cwd=v.config?path.dirname(path.resolve(v.config)):process.cwd();
const art={},custom=Object.keys(c.art||{}).length>0;
const names={icy:'idle walk wave dance sit drag angry',tteru:'idle walk slide jump sleep drag angry',duo:'head_idle head_walk hug sleep'};
let total=0;
for(const [id,files] of Object.entries(c.art||{})){
 if(!Object.hasOwn(names,id))throw Error('지원하는 역할은 icy, tteru, duo입니다.');
 if(!files||!Object.keys(files).length)throw Error(id+'가 비어 있어요.');
 art[id]={};
 for(const [state,entry] of Object.entries(files)){
  if(!names[id].split(' ').includes(state))throw Error('알 수 없는 상태 '+state);
  const {file,frames=1,fps=6}=typeof entry==='string'?{file:entry}:entry;
  if(!Number.isInteger(frames)||frames<1||frames>12||!Number.isInteger(fps)||fps<1||fps>30)throw Error('frames 1~12, fps 1~30');
  const filename=path.resolve(cwd,file),stat=fs.statSync(filename);
  if(!stat.isFile()||(total+=stat.size)>33554432)throw Error('이미지 합계는 32 MiB 이하여야 합니다.');
  const b=fs.readFileSync(filename);
  const type=b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':b.subarray(0,3).toString('hex')==='ffd8ff'?'jpeg':
   b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':null;
  if(!type)throw Error('PNG, JPEG, WebP만 넣으세요.');
  art[id][state]={frames,fps,src:'data:image/'+type+';base64,'+b.toString('base64')};
 }
}
if(custom&&(!art.icy?.idle||(art.tteru&&!art.tteru.idle)||(art.duo&&!art.tteru)))throw Error('기본 그림 icy.idle, 친구는 tteru.idle, 합본은 두 역할 모두 필요합니다.');
const name=c.name||(custom?'친구':'모카'),buddy=c.buddy||(custom?'짝꿍':'콩');
const p={name,buddy,mode:c.mode||(custom&&!art.tteru?'icy':'together'),size:c.size??1,flip:c.flip??true,
 lines:{icy:['안녕, '+name+'야!'],tteru:[buddy+'도 왔어!'],icyAngry:['간지러워!'],tteruAngry:['잠시만!'],...c.lines},
 quiet:c.quiet||['23:00','07:00'],reminders:c.reminders??[],art};
if(!['icy','tteru','together'].includes(p.mode)||custom&&!art.tteru&&p.mode!=='icy')throw Error('역할과 모드를 확인하세요.');
if(!Number.isFinite(p.size)||p.size<.5||p.size>2||typeof p.flip!=='boolean')throw Error('size 0.5~2, flip true 또는 false');
if([name,buddy].some(x=>typeof x!=='string'||x.length>24)||Object.values(p.lines).some(a=>!Array.isArray(a)||a.some(x=>typeof x!=='string'||x.length>60)))throw Error('이름 또는 대사 형식을 확인하세요.');
validateProfile(p);
if(v.lite){
 const data=JSON.stringify(p);
 if(Buffer.byteLength(data)>46*1024*1024)throw Error('경량판 프로필은 46 MiB 이하여야 합니다.');
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'pet.json'),data,{flag:'wx'});
 console.log('이 폴더에 MokaPet.exe를 넣어 실행하세요.',out);
 process.exit(0);
}
fs.mkdirSync(out,{recursive:true});
for(const file of ['package.json','package-lock.json','desktop.cjs','preload.cjs','web','src-tauri','tools','examples','reference/esky','.gitignore']){
 const src=path.join(root,file);
 fs.cpSync(src,path.join(out,file),{recursive:true,filter:q=>!['node_modules','target','gen','local'].includes(path.basename(q))});
}
fs.writeFileSync(path.join(out,'web/profile.js'),'window.PET_PROFILE = '+JSON.stringify(p,null,2)+';\n');
fs.writeFileSync(path.join(out,'.gitignore'),'\nweb/profile.js\n',{flag:'a'});
console.log('Preview:',path.join(out,'web/index.html'));
console.log('Desktop: npm ci  →  npm run smoke  →  npm start');
