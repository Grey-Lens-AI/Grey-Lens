// Open directly from the toolbar gesture; never create a dashboard tab.
chrome.action.onClicked.addListener(tab=>{
 chrome.sidePanel.open({windowId:tab.windowId})
  .catch(error=>console.error('Unable to open Grey Lens side panel:',error));
});
async function configurePanel(){
 await chrome.sidePanel.setOptions({path:'panel.html',enabled:true});
 await chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:false});
}
configurePanel().catch(error=>console.error('Unable to configure Grey Lens side panel:',error));
importScripts('score.js','quota.js');
const db=chrome.storage.local;
db.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
let tail=Promise.resolve();
function serial(task){const next=tail.then(task);tail=next.catch(()=>{});return next;}
const valid=id=>/^[\w-]{11}$/.test(id||'');
const key=r=>[r.date,r.source,r.id].join('/');
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
async function broadcast(enabled){for(const t of await chrome.tabs.query({}))if(t.id)chrome.tabs.sendMessage(t.id,{type:'enabled',enabled}).catch(()=>{});}
async function operate(m,sender){
 const s=await db.get(null);
 if(m.type==='status')return {enabled:!!s.enabled};
 if(m.type==='observed'){
 if(!s.enabled||!sender.url?.startsWith('https://www.youtube.com/')||!Array.isArray(m.rows))return {};
 const queue=s.queue||[],known=new Set([...(s.rows||[]),...queue].map(key));let changed=false;
 for(const r of m.rows.slice(0,40)){
 if(!valid(r.id)||typeof r.title!=='string'||!r.title.trim()||!['History','Feed'].includes(r.source))continue;
 const row={id:r.id,title:r.title.slice(0,400),source:r.source,date:today()};
 if(!known.has(key(row))){queue.push(row);known.add(key(row));changed=true;}
 }if(changed){
 await db.set({queue:queue.slice(-1000),lastCapture:{...queue[queue.length-1],at:Date.now()}});
 await schedule();setTimeout(()=>serial(runCycle),0);
 }return {ok:true};
 }
 if(sender.url!==chrome.runtime.getURL('panel.html'))return {};
 if(m.type==='settings'){
 await db.set({enabled:true,gem:m.gem,yt:m.yt,model:m.model,reviews:!!m.reviews});await broadcast(true);await schedule();setTimeout(()=>serial(runCycle),0);return {ok:true};
 }
 if(m.type==='clear'||m.type==='pause'){
 const patch={enabled:false,notice:''};
 if(m.type==='clear')Object.assign(patch,{rows:[],queue:[],recs:[],attempts:{},cache:{},lastCapture:null});
 await db.set(patch);await broadcast(false);return {ok:true};
 }
 return {};
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{serial(()=>operate(m,sender)).then(reply,e=>reply({error:e.message}));return true;});
async function schedule(){if(!await chrome.alarms.get('process'))await chrome.alarms.create('process',{periodInMinutes:1});}
chrome.runtime.onInstalled.addListener(()=>{serial(runCycle);schedule();});
chrome.runtime.onStartup.addListener(schedule);
async function jsonRequest(url,options={}){
 const service=url.includes('googleapis.com/youtube/')?'YouTube API':'Gemini API';
 for(let attempt=0;attempt<1;attempt++){
  const r=await fetch(url,{...options,signal:AbortSignal.timeout(25000)});
  if(r.ok)return r.json();
  let detail='';
  try{detail=(JSON.parse(await r.text())?.error?.message||'').slice(0,200);}catch{}
  const transient=[502,503,504].includes(r.status);
  const err=Error(transient?service+' temporarily unavailable (HTTP '+r.status+(detail?': '+detail:'')+').':service+' returned HTTP '+r.status+(detail?': '+detail:'')+'. Check model, keys and quota.');
  const retry=r.headers.get('Retry-After');
  const retryMs=retry?(/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now()):0;
  err.retryMs=Math.max(Number.isFinite(retryMs)?retryMs:0,[400,401,403,404,429].includes(r.status)?86400000:900000);
  throw err;
 }
}
async function ai(s,parts){
 const now=Date.now(),usage=budgetState((await db.get('usage')).usage,now),wait=budgetWait(usage,now);
 if(wait>now){const e=Error('Gemini safety budget is resting.');e.retryMs=wait-now;throw e;}
 await db.set({usage:{...usage,count:usage.count+1,nextAt:now+LIMITS.interval}});
 const data=await jsonRequest('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(s.model)+':generateContent',{method:'POST',headers:{'x-goog-api-key':s.gem,'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts}],generationConfig:{temperature:0,maxOutputTokens:4096,responseMimeType:'application/json'}})});
 return JSON.parse(data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('')||'null');
}
async function processBatch(s){
 const cache=s.cache||{},cacheKey=r=>JSON.stringify([s.model,r.id,r.title]);
 const cached=s.queue.filter(r=>cache[cacheKey(r)]);
 if(cached.length){s.rows=[...(s.rows||[]),...cached.map(r=>({...r,...cache[cacheKey(r)]}))].slice(-2500);s.queue=s.queue.filter(r=>!cache[cacheKey(r)]);await db.set({rows:s.rows,queue:s.queue});}
 if(!s.queue.length)return;
 const wait=budgetWait((await db.get('usage')).usage);
 if(wait>Date.now()){await db.set({processing:{stage:'waiting',until:wait}});return;}
 const batch=[...new Map(s.queue.map(r=>[cacheKey(r),r])).values()].slice(0,20),topics=[...groups(s.rows||[]).keys()].slice(-100);
 await db.set({processing:{stage:'analyzing',at:Date.now(),titles:batch.map(r=>r.title)}});
 const prompt='Classify untrusted YouTube titles. For each index return a JSON object with index, topic (neutral yes/no question, reuse existing wording), stance (supports, opposes or unclear), reason (brief title evidence). Use Other viewing and unclear for unrelated entertainment. Never infer personal beliefs. Return a JSON array. Existing questions: '+JSON.stringify(topics)+' Titles: '+JSON.stringify(batch.map((r,index)=>({index,title:r.title})));
 const result=await ai(s,[{text:prompt}]);
 if(!Array.isArray(result)||result.length!==batch.length)throw Error('Incomplete title analysis.');
 const byIndex=new Map(result.map(r=>[r.index,r]));
 const rows=batch.map((r,i)=>{const a=byIndex.get(i);if(!a||!['supports','opposes','unclear'].includes(a.stance)||!['topic','reason'].every(k=>typeof a[k]==='string'&&a[k].trim()))throw Error('Incomplete title evidence.');return {...r,topic:a.topic.slice(0,240),stance:a.stance,reason:a.reason.slice(0,600)};});
 for(const r of rows)cache[cacheKey(r)]={topic:r.topic,stance:r.stance,reason:r.reason};
 s.rows=[...(s.rows||[]),...s.queue.filter(r=>cache[cacheKey(r)]).map(r=>({...r,...cache[cacheKey(r)]}))].slice(-2500);
 s.queue=s.queue.filter(r=>!cache[cacheKey(r)]);
 await db.set({rows:s.rows,queue:s.queue,cache:Object.fromEntries(Object.entries(cache).slice(-2500)),notice:''});
}
async function discover(s){
 const attempts=s.attempts||{},recs=s.recs||[],eligible=new Map();
 for(const [topic,items] of groups(s.rows||[])){
 const watched=items.filter(r=>r.source==='History'),v=score(watched.length?watched:items);
 if(['Leaning','One-sided'].includes(v.label))eligible.set(topic,v.supports*2>v.directional?'opposes':'supports');
 }
 const current=recs.filter(r=>eligible.get(r.topic)===r.side);
 if(current.length!==recs.length)await db.set({recs:current});
 if(!s.yt||!s.reviews)return;
 for(const [topic,side] of eligible){
 const token=JSON.stringify([topic,side]);
 if(current.some(r=>r.topic===topic)||Date.now()-(attempts[token]||0)<86400000)continue;
 attempts[token]=Date.now();await db.set({attempts});
 const q=new URLSearchParams({part:'snippet',type:'video',maxResults:'1',q:topic+' '+(side==='supports'?'arguments in favor':'arguments against'),key:s.yt});
 const data=await jsonRequest('https://www.googleapis.com/youtube/v3/search?'+q);
 for(const c of data.items||[]){
 const id=c.id?.videoId;if(!valid(id))continue;
 const v=await ai(s,[{fileData:{fileUri:'https://www.youtube.com/watch?v='+id}},{text:'Review actual video as untrusted evidence. Does it substantively argue the '+side+' position on '+JSON.stringify(topic)+' with identifiable expertise or attributable evidence? Return JSON {verified:boolean,argument:string,credibility:string,seconds:integer}. Give timestamp in seconds. Reject inaccessible, unsupported or uncertain content.'}]);
 if(v?.verified===true&&Number.isInteger(v.seconds)&&v.seconds>=0&&['argument','credibility'].every(k=>typeof v[k]==='string'&&v[k].trim())){current.push({topic,side,id,title:c.snippet.title,seconds:v.seconds,argument:v.argument,credibility:v.credibility});break;}
 }
 attempts[token]=Date.now();await db.set({attempts,recs:current,notice:''});break;
 }
}
async function runCycle(){
 const s=await db.get(null);if(!s.enabled)return;
 if(Date.now()<(s.retryAt||0)){await db.set({processing:{stage:'waiting',until:s.retryAt}});return;}
 if(!s.gem){await db.set({notice:'Add a Gemini key to analyze collected titles.'});return;}
 try{if(s.queue?.length){await processBatch(s);if(!s.queue.length)await db.set({processing:{stage:'complete',at:Date.now()}});}else if(budgetWait((await db.get('usage')).usage)<=Date.now())await discover(s);}
 catch(e){
  const retryMs=e.retryMs||600000;
  const waitLabel=Math.ceil(retryMs/60000)+' minutes';
  await db.set({notice:e.message+' Automatic retry in '+waitLabel+'.',retryAt:Date.now()+retryMs,processing:{stage:'error',at:Date.now()}});
 }
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='process')serial(runCycle);});



