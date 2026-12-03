const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function context(){const data={};let calls=0;const noop=()=>{};const c=vm.createContext({console,URLSearchParams,AbortSignal,setTimeout,importScripts:noop,fetch:async()=>{calls++;return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'[]'}]}}]})};},chrome:{sidePanel:{setOptions:async()=>{},setPanelBehavior:async()=>{}},action:{onClicked:{addListener:noop}},runtime:{onMessage:{addListener:noop},onInstalled:{addListener:noop},onStartup:{addListener:noop}},alarms:{onAlarm:{addListener:noop}},storage:{local:{setAccessLevel:noop,get:async k=>k?{[k]:data[k]}:{...data},set:async p=>Object.assign(data,p)}}}});for(const f of ['score.js','quota.js','launch.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);return {c,data,calls:()=>calls};}
test('reserve before call and enforce spacing across repeated attempts',async()=>{const {c,data,calls}=context();await vm.runInContext("ai({gem:'test',model:'test'},[{text:'test'}])",c);assert.equal(data.usage.count,1);await assert.rejects(vm.runInContext("ai({gem:'test',model:'test'},[])",c),/resting/);assert.equal(calls(),1);});
test('daily cap survives persisted state and resets on UTC rollover',()=>{const {c}=context();assert.equal(vm.runInContext("budgetWait({day:'2026-12-03',count:20},Date.parse('2026-12-03T12:00:00Z'))",c),Date.parse('2026-12-04T00:00:00Z'));assert.equal(vm.runInContext("budgetState({day:'2026-12-03',count:20},Date.parse('2026-12-04T00:00:00Z')).count",c),0);});
test('cached classifications resolve without API usage',async()=>{const {c,data,calls}=context();c.input={model:'test',queue:[{id:'abcdefghijk',title:'Title',source:'History',date:'2026-12-03'}],rows:[],cache:{'["test","abcdefghijk","Title"]':{topic:'Topic',stance:'supports',reason:'Evidence'}}};await vm.runInContext('processBatch(input)',c);assert.equal(calls(),0);assert.equal(data.rows.length,1);assert.equal(data.queue.length,0);});
test('429 honors retry header without immediate retry',async()=>{const {c}=context();c.fetch=async()=>({ok:false,status:429,headers:{get:()=> '172800'},text:async()=> '{}'});await assert.rejects(vm.runInContext("jsonRequest('https://generativelanguage.googleapis.com/test')",c),e=>e.retryMs===172800000);});


test('queued title passes through analyzing state into persisted results',async()=>{
 const {c,data}=context();
 Object.assign(data,{enabled:true,gem:'test',model:'test',rows:[],queue:[{id:'abcdefghijk',title:'Test title',source:'History',date:'2026-12-03'}]});
 let observedStage;
 c.fetch=async()=>{observedStage=data.processing.stage;return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify([{index:0,topic:'Test topic?',stance:'supports',reason:'Title evidence'}])}]}}]})};};
 await vm.runInContext('runCycle()',c);
 assert.equal(observedStage,'analyzing');assert.equal(data.queue.length,0);assert.equal(data.rows[0].topic,'Test topic?');assert.equal(data.processing.stage,'complete');
});
test('cooldown preserves queued videos and shows waiting state without a request',async()=>{
 const {c,data,calls}=context();Object.assign(data,{enabled:true,gem:'test',model:'test',rows:[],queue:[{id:'abcdefghijk',title:'Title'}],usage:{day:new Date().toISOString().slice(0,10),count:1,nextAt:Date.now()+300000}});
 await vm.runInContext('runCycle()',c);assert.equal(data.processing.stage,'waiting');assert.equal(data.queue.length,1);assert.equal(calls(),0);
});
