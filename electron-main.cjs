const {app,BrowserWindow,shell} = require('electron');
const path = require('path');
function createWindow(){
  const window = new BrowserWindow({
    width: 1550,height: 960,minWidth: 1050,minHeight: 700,
    title: 'Texas County Map Studio',
    webPreferences: {nodeIntegration:false,contextIsolation:true,sandbox:true}
  });
  window.loadFile(path.join(__dirname,'dist','index.html'));
  window.webContents.setWindowOpenHandler(({url})=>{
    if(/^https:\/\//i.test(url)) shell.openExternal(url);
    return {action:'deny'};
  });
}
app.whenReady().then(()=>{
  createWindow();
  app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
