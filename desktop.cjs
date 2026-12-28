const {app,BrowserWindow,ipcMain,screen,Menu,Tray,nativeImage,dialog}=require('electron');
const path=require('node:path');

const smoke=process.argv.includes('--pet-smoke');
const appId='io.github.cptkdgh-art.desktop-pet-lab';
let win=null,tray=null,ticker=null,smokeTimer=null,page=null,menu=null;
let quitting=false,failing=false;

if(process.platform==='win32')app.setAppUserModelId(appId);

function textOf(error){return String(error?.message||error||'알 수 없는 오류')}
function sendShellError(message){
 if(page&&!page.isDestroyed())page.send('shell-error',message);
}
function warn(error){
 const message=textOf(error);
 console.error(message);
 sendShellError(message);
}
function cleanup(){
 if(ticker!==null){clearInterval(ticker);ticker=null}
 if(smokeTimer!==null){clearTimeout(smokeTimer);smokeTimer=null}
 if(app.isReady()){
  screen.removeListener('display-metrics-changed',applyWorkArea);
  screen.removeListener('display-added',applyWorkArea);
  screen.removeListener('display-removed',applyWorkArea);
 }
 ipcMain.removeListener('ignore',onIgnore);
 ipcMain.removeListener('menu',onMenu);
 if(tray){try{tray.destroy()}catch(error){console.error(error)}tray=null}
}
function fatal(error){
 if(failing||quitting)return;
 failing=true;
 const message=textOf(error);
 console.error(error);
 sendShellError(message);
 cleanup();
 if(!smoke&&app.isReady())dialog.showErrorBox('펫을 시작하지 못했어요',message);
 app.exit(1);
}
function workArea(){return screen.getPrimaryDisplay().workArea}
function applyWorkArea(){
 if(smoke||!win||win.isDestroyed())return;
 try{win.setBounds(workArea(),false)}catch(error){warn(new Error(`작업 영역을 다시 맞추지 못했어요: ${textOf(error)}`))}
}
function sameFrame(event){return page&&!page.isDestroyed()&&event.senderFrame===page.mainFrame}
function onIgnore(event,ignore){
 if(!sameFrame(event)||typeof ignore!=='boolean'||!win||win.isDestroyed())return;
 try{win.setIgnoreMouseEvents(ignore,{forward:true})}catch(error){warn(error)}
}
function onMenu(event){
 if(!sameFrame(event)||!menu||!win||win.isDestroyed())return;
 try{menu.popup({window:win})}catch(error){warn(new Error(`메뉴를 열지 못했어요: ${textOf(error)}`))}
}
function select(label,id){
 return {label,click:()=>{if(page&&!page.isDestroyed())page.send('mode',id)}};
}
function trayImage(dataUrl){
 let image=typeof dataUrl==='string'?nativeImage.createFromDataURL(dataUrl):nativeImage.createEmpty();
 if(image.isEmpty())image=nativeImage.createFromPath(path.join(__dirname,'src-tauri/icons/icon.png'));
 if(image.isEmpty())throw new Error('트레이 아이콘을 만들지 못했어요. 펫 우클릭 메뉴로 종료하세요.');
 return image.resize({width:32,height:32});
}
function createTray(dataUrl){
 try{
  tray=new Tray(trayImage(dataUrl));
  tray.setToolTip('Desktop Pet · 우클릭으로 종료');
  tray.setContextMenu(menu);
 }catch(error){
  if(tray){try{tray.destroy()}catch(destroyError){console.error(destroyError)}tray=null}
  warn(error);
 }
}

async function start(){
 const bounds=workArea();
 win=new BrowserWindow({...bounds,...(smoke?{width:820,height:640}:{}),transparent:true,frame:false,show:false,alwaysOnTop:true,
  resizable:false,skipTaskbar:true,hasShadow:false,movable:false,backgroundColor:'#00000000',
  webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true,backgroundThrottling:false,offscreen:smoke}});
 page=win.webContents;
 page.setWindowOpenHandler(()=>({action:'deny'}));
 page.on('will-navigate',event=>event.preventDefault());
 page.on('render-process-gone',(_event,details)=>fatal(new Error(`화면 프로세스가 종료됐어요: ${details.reason}`)));
 page.on('unresponsive',()=>warn(new Error('펫 화면이 응답하지 않아요.')));
 win.setIgnoreMouseEvents(true,{forward:true});
 ipcMain.on('ignore',onIgnore);
 ipcMain.on('menu',onMenu);
 if(smoke)smokeTimer=setTimeout(()=>app.exit(2),20000).unref();
 await win.loadFile(path.join(__dirname,'web/index.html'));
 const icon=await page.executeJavaScript('window.labReady.then(()=>window.petIcon())');
 const pair=await page.executeJavaScript('Boolean(actors.tteru)');
 menu=Menu.buildFromTemplate([...(pair?[select('함께','together'),select('주인공','icy'),select('친구','tteru'),
  {type:'separator'}]:[]),{label:'종료',click:()=>app.quit()}]);
 if(smoke){
  const result=await page.executeJavaScript('window.checkPet()');
  if(result!=='ok')throw new Error(String(result));
  console.log('PASS desktop preview + animation + alpha + interaction');
  return app.exit(0);
 }
 createTray(icon);
 win.showInactive();
 screen.on('display-metrics-changed',applyWorkArea);
 screen.on('display-added',applyWorkArea);
 screen.on('display-removed',applyWorkArea);
 ticker=setInterval(()=>{
  if(!win||win.isDestroyed()||!page||page.isDestroyed())return;
  const point=screen.getCursorScreenPoint(),[x,y]=win.getPosition();
  page.send('cursor',point.x-x,point.y-y);
 },40);
 win.on('closed',()=>{win=null;if(!quitting)app.quit()});
}

const locked=app.requestSingleInstanceLock();
if(!locked){
 app.exit(smoke?1:0);
}else{
 app.on('second-instance',()=>{
  if(win&&!win.isDestroyed()){
   if(win.isMinimized())win.restore();
   win.showInactive();
   win.moveTop();
  }
 });
 app.on('before-quit',()=>{quitting=true;cleanup()});
 app.on('window-all-closed',()=>{if(!quitting)app.quit()});
 process.on('uncaughtException',fatal);
 process.on('unhandledRejection',fatal);
 app.whenReady().then(start).catch(fatal);
}
