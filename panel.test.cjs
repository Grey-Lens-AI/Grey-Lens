const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('open-panel.js','utf8');
function setup(manifest,sidePanel){const nodes={openPanel:{disabled:true},launchStatus:{textContent:''}};vm.runInNewContext(source,{document:{getElementById:id=>nodes[id]},chrome:{runtime:{getManifest:()=>manifest},windows:{getCurrent:async()=>({id:7})},sidePanel}});return nodes;}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('old loaded manifest displays reload instructions instead of enabling a broken button',async()=>{const nodes=setup({permissions:[]},undefined);await settle();assert.equal(nodes.openPanel.disabled,true);assert.match(nodes.launchStatus.textContent,/old extension configuration/);});
test('launcher configures panel and opens current window directly on click',async()=>{let options,opened;const nodes=setup({version:'2.0.2',permissions:['sidePanel']},{setOptions:async value=>{options=value;},open:value=>{opened=value;return Promise.resolve();}});await settle();assert.equal(options.path,'panel.html');assert.equal(nodes.openPanel.disabled,false);nodes.openPanel.onclick();assert.equal(opened.windowId,7);await settle();assert.match(nodes.launchStatus.textContent,/Side panel opened/);});
test('Chrome opening errors are visible',async()=>{const nodes=setup({permissions:['sidePanel']},{setOptions:async()=>{},open:()=>Promise.reject(Error('User gesture required'))});await settle();nodes.openPanel.onclick();await settle();assert.match(nodes.launchStatus.textContent,/User gesture required/);});
