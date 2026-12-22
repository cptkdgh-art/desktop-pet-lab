// Keep the animation engine unaware of the native shell.
(() => {
 const tauri = window.__TAURI__;
 let standalone = !window.pet && !tauri;
 if(tauri) {
   const listen = (topic,callback) => tauri.event.listen(topic,e=>callback(e.payload));
   window.pet = {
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
