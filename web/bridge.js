// Keep the animation engine unaware of the native shell.
(() => {
 const tauri = window.__TAURI__;
 let standalone = !window.pet && !tauri;
 if(tauri) {
   const listen = (topic,callback) => tauri.event.listen(topic,e=>callback(e.payload));
   const read = async name => new Uint8Array(await tauri.core.invoke('local_asset',{name}));
   const still = bytes => ({idle:{frames:1,src:URL.createObjectURL(new Blob([bytes],{type:'image/png'}))}});
   async function loadLocal(profile){
     const data=await read('pet.json');
     if(data.length){
       const p=JSON.parse(new TextDecoder().decode(data));
       const solo=p.art?.icy&&!p.art?.tteru;
       if(!p.art||!p.lines||typeof p.name!=='string'||typeof p.buddy!=='string'||
         !['icy','tteru','together'].includes(p.mode)||typeof p.flip!=='boolean'||
         !Number.isFinite(p.size)||p.size<.5||p.size>2||
         (Object.keys(p.art).length&&!p.art.icy?.idle)||(solo&&(p.mode!=='icy'||p.art.duo))||
         (p.art.tteru&&!p.art.tteru.idle)||Object.values(p.lines).some(a=>!Array.isArray(a)||a.some(s=>typeof s!=='string')))
         throw Error('pet.json을 생성기로 다시 만들어 주세요.');
       for(const [role,rows] of Object.entries(p.art)){
         if(!['icy','tteru','duo'].includes(role))throw Error('pet.json 역할 확인');
         for(const [key,row] of Object.entries(rows)){
           if(!Object.hasOwn(window.spec[role][2],key)||!/^data:image\/(png|jpeg|webp);base64,/.test(row.src))
             throw Error('pet.json에는 생성기로 넣은 그림만 허용합니다.');
         }
       }
       return {profile:p,source:'json'};
     }
     const pet=await read('pet.png');
     if(!pet.length)return {profile,source:'default'};
     const buddy=await read('buddy.png');
     const art={icy:still(pet)};
     if(buddy.length)art.tteru=still(buddy);
     return {profile:{...profile,art,name:'친구',buddy:'짝꿍',flip:false,
       lines:{icy:['안녕!'],tteru:['같이 가자!'],icyAngry:['간지러워!'],tteruAngry:['잠깐만!']},
       mode:buddy.length?'together':'icy'},source:buddy.length?'pair':'solo'};
   }
   window.pet = {
     loadLocal,
     setIgnoreMouse: ignore => tauri.core.invoke('set_ignore',{ignore}),
     showMenu: () => tauri.core.invoke('show_menu'),
     onCursor: fn => listen('cursor',p=>fn(p[0],p[1])),
     onMode: fn => listen('mode',fn)
   };
 }
 if(standalone) {
   document.body.classList.add('preview');
   window.pet={setIgnoreMouse(){},showMenu(){},onCursor(){},onMode(){}};
 }
})();
