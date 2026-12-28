// Keep the animation engine unaware of the native shell.
(() => {
 const tauri = window.__TAURI__;
 const schema=window.PetProfile;
 let standalone = !window.pet && !tauri;
 if(tauri) {
   const listen = (topic,callback) => tauri.event.listen(topic,e=>callback(e.payload));
   const read = async name => {
     try{return new Uint8Array(await tauri.core.invoke('local_asset',{name}))}
     catch(error){throw new Error(`${name}을 읽지 못했어요: ${error?.message||error}`)}
   };
   const still = bytes => ({idle:{frames:1,fps:6,src:URL.createObjectURL(new Blob([bytes],{type:'image/png'}))}});
   async function loadLocal(profile){
     const data=await read('pet.json');
     if(data.length){
       let parsed;
       try{
         const text=new TextDecoder('utf-8',{fatal:true}).decode(data).replace(/^\uFEFF/,'');
         if(!text.trim())throw new Error('파일이 비어 있어요.');
         parsed=JSON.parse(text);
       }catch(error){throw new Error(`pet.json을 해석하지 못했어요: ${error.message||error}`)}
       try{schema.validateProfile(parsed)}
       catch(error){throw new Error(`pet.json 형식을 확인하세요: ${error.message||error}`)}
       return {profile:parsed,source:'json'};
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
     onMode: fn => listen('mode',fn),
     onShellError: fn => listen('shell-error',fn)
   };
 }
 if(standalone) {
   document.body.classList.add('preview');
   window.pet={setIgnoreMouse(){},showMenu(){},onCursor(){},onMode(){},onShellError(){}};
 }
})();
