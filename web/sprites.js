// [number of cells, fps, loop]. Source IDs retain the two-pet engine's role names.
window.spec={
 icy:[320,448,{idle:[4,4],walk:[6,8],wave:[4,6,false],dance:[6,8],sit:[4,4],drag:[4,6],angry:[4,6,false]}],
 tteru:[256,256,{idle:[4,4],walk:[6,8],slide:[4,8],jump:[4,8,false],sleep:[4,3],drag:[4,8],angry:[4,6,false]}],
 duo:[320,512,{head_idle:[4,4],head_walk:[6,8],hug:[4,4],sleep:[4,3]}]
};
window.buildAtlas=async function(id,custom){
 const [w,h,rows]=spec[id],layout={},anim={},data={};
 const states=Object.keys(custom||rows);
 if(!states.length||(!states.includes('idle')&&id!=='duo'))throw Error(id+' 기본 그림이 없어요.');
 for(const s of states){
  if(!Object.hasOwn(rows,s))throw Error('지원하지 않는 동작 '+s);
  const a=custom?.[s],n=a?a.frames:rows[s][0];
  if(!Number.isInteger(n)||n<1||n>12)throw Error('한 줄 1~12칸만 사용할 수 있어요.');
  anim[s]={fps:a?.fps??rows[s][1],loop:rows[s][2]!==false};
  if(!Number.isFinite(anim[s].fps)||anim[s].fps<1||anim[s].fps>30)throw Error('fps는 1~30이에요.');
  layout[s]=Array.from({length:n},(_,i)=>({x:i*w,y:states.indexOf(s)*h,w,h}));
  if(a){
   const pic=new Image();pic.src=a.src;await pic.decode();
   if(pic.width%n||pic.width*pic.height>16777216)throw Error(s+'의 칸 너비나 이미지 크기를 확인하세요.');
   data[s]=pic;
  }
 }
 const sheet=document.createElement('canvas');sheet.width=Math.max(...Object.values(layout).map(a=>a.length))*w;sheet.height=h*states.length;
 const c=sheet.getContext('2d',{willReadFrequently:true});
 for(const s of states)for(const [i,r] of layout[s].entries()){
  c.save();c.translate(r.x,r.y);c.beginPath();c.rect(0,0,w,h);c.clip();
  if(data[s]){
   const pic=data[s],sw=pic.width/layout[s].length,k=Math.min((w-12)/sw,(h-15)/pic.height);
   c.drawImage(pic,i*sw,0,sw,pic.height,(w-sw*k)/2,h-pic.height*k-6,sw*k,pic.height*k);
  }else drawPetFrame(c,id,s,i,layout[s].length,w,h);
  c.restore();
  const rgba=c.getImageData(r.x,r.y,w,h).data;
  let visible=false;
  for(let p=3;p<rgba.length;p+=4)if(rgba[p]>=16){visible=true;break}
  if(!visible)throw Error(id+' '+s+' '+(i+1)+'번째 프레임이 비었어요.');
 }
 // Single stills retain their identity for every action. Missing one-shots finish.
 if(custom){
  const fallback=layout.idle||layout.head_idle||layout.hug||Object.values(layout)[0];
  for(const [s,v] of Object.entries(rows))if(!layout[s]&&id!=='duo'){
   layout[s]=[fallback[0]];anim[s]={fps:2,loop:v[2]!==false};
  }
 }
 return {atlas:sheet.toDataURL(),manifest:{frame_layout:{rows:layout},animation:{rows:anim}}};
};
