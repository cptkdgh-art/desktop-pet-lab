const {app,BrowserWindow,ipcMain,screen,Menu,Tray,nativeImage,dialog}=require('electron');
const path=require('node:path');
let win,tray;
const smoke=process.argv.includes('--pet-smoke');
app.whenReady().then(async()=>{
 const work=()=>screen.getPrimaryDisplay().workArea;
 win=new BrowserWindow({...work(),...(smoke?{width:820,height:640}:{}),transparent:true,frame:false,show:false,alwaysOnTop:true,
  resizable:false,skipTaskbar:true,hasShadow:false,movable:false,backgroundColor:'#00000000',
  webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true,backgroundThrottling:false,offscreen:smoke}});
 const page=win.webContents;
 page.setWindowOpenHandler(()=>({action:'deny'}));
 page.on('will-navigate',e=>e.preventDefault());
 win.setIgnoreMouseEvents(true,{forward:true});
 const select=(label,id)=>({label,click:()=>page.send('mode',id)});
 let menu;
 ipcMain.on('ignore',(e,b)=>{if(e.senderFrame===page.mainFrame&&typeof b==='boolean')win.setIgnoreMouseEvents(b,{forward:true});});
 ipcMain.on('menu',e=>{if(e.senderFrame===page.mainFrame)menu.popup({window:win});});
 if(smoke) setTimeout(()=>app.exit(2),20000).unref();
 await win.loadFile(path.join(__dirname,'web/index.html'));
 const icon=await page.executeJavaScript('window.labReady.then(()=>window.petIcon())');
 const pair=await page.executeJavaScript('Boolean(actors.tteru)');
 menu=Menu.buildFromTemplate([...(pair?[select('함께','together'),select('주인공','icy'),select('친구','tteru'),
 {type:'separator'}]:[]),{label:'종료',click:()=>app.quit()}]);
 if(smoke){
  const result=await page.executeJavaScript('window.checkPet()');
  if(result!=='ok')throw Error(String(result));
  console.log('PASS desktop preview + animation + alpha + interaction');
  return app.exit(0);
 }
 tray=new Tray(nativeImage.createFromDataURL(icon).resize({width:32,height:32}));
 tray.setToolTip('Desktop Pet · 우클릭으로 종료');tray.setContextMenu(menu);
 win.showInactive();
 screen.on('display-metrics-changed',()=>win.setBounds(work()));
 // Recheck even if only the character moved underneath the stationary cursor.
 const ticker=setInterval(()=>{
  const p=screen.getCursorScreenPoint(),[x,y]=win.getPosition();
  page.send('cursor',p.x-x,p.y-y);
 },40);
 win.on('closed',()=>{clearInterval(ticker);app.quit();});
}).catch(e=>{console.error(e);if(!smoke)dialog.showErrorBox('펫을 시작하지 못했어요',e.message);app.exit(1);});
