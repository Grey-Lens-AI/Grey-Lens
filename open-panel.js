'use strict';
const button=document.getElementById('openPanel');
const status=document.getElementById('launchStatus');
async function preparePanel(){
 const manifest=chrome.runtime.getManifest();
 if(!manifest.permissions?.includes('sidePanel')||!chrome.sidePanel?.open){
  status.textContent='Chrome is still running the old extension configuration. Open chrome://extensions and reload Grey Lens (not this tab), then refresh this tab.';
  return;
 }
 const win=await chrome.windows.getCurrent();
 await chrome.sidePanel.setOptions({path:'panel.html',enabled:true});
 button.disabled=false;
 status.textContent='Grey Lens '+manifest.version+' is ready. Click Open side panel below, or use the extension toolbar icon.';
 button.onclick=()=>{
  // Call directly inside the click handler to preserve the user gesture.
  try{
  chrome.sidePanel.open({windowId:win.id}).then(()=>{
   status.textContent='Side panel opened. Switch to your YouTube tab; Grey Lens stays beside it.';
  }).catch(error=>{
   status.textContent='Could not open the side panel: '+error.message;
  });
  }catch(error){status.textContent='Could not open the side panel: '+error.message;}
 };
}
preparePanel().catch(error=>{status.textContent='Panel setup failed: '+error.message;});
