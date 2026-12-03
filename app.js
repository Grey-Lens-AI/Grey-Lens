'use strict';
const $=id=>document.getElementById(id),el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text??''});
let state={},sample=false,selected='',view='map';
const colors={'Balanced':'#a5dfd3','Leaning':'#f4c58f','One-sided':'#efb4c7','Insufficient evidence':'#e3dfeb'};
function demoRows(){return [['AI Regulation',16,14],['EV Grid',12,9],['Housing',9,5],['Remote',5,3]].flatMap(([topic,n,a])=>Array.from({length:n},(_,i)=>({topic,title:topic+' · illustrative video '+(i+1),source:i%3?'Feed':'History',stance:i<a?'supports':'opposes',date:new Date().toISOString().slice(0,10),reason:'Fictional sample evidence; not a real video.'})));}
function render(){
 const p=state.processing||{},queue=state.queue||[],analyzed=state.rows||[];
 const active=state.enabled&&p.stage==='analyzing'&&Date.now()-p.at<60000;
 const until=Math.max(state.retryAt||0,budgetWait(state.usage));
 $('processing').textContent=!state.enabled?'Capture paused':!state.gem?'Add your Gemini key in settings to start analysis.':active?'Analyzing '+p.titles.length+' video titles…':queue.length&&until>Date.now()?'Queued — next API attempt after '+new Date(until).toLocaleTimeString():queue.length?'Queued — waiting for the worker.':analyzed.length?'Analysis up to date.':'Waiting for your first captured video.';
 if(state.notice)$('processing').textContent+=' '+state.notice;
 $('activity').replaceChildren();
 $('activity').append(el('b',queue.length+' queued · '+analyzed.length+' analyzed observations'));
 for(const r of [...queue.slice(-5).reverse(),...analyzed.slice(-5).reverse()]){
 const item=el('p',r.title),label=r.topic?'Analyzed · '+r.topic+' · '+r.stance:active&&p.titles.includes(r.title)?'Analyzing…':'Queued';
 item.append(el('small',r.source+' · '+label));$('activity').append(item);
 }
 const last=state.lastCapture,pending=state.queue||[];
 $('captureStatus').textContent=sample?'Fictional sample — return to your data to see capture status.':!state.enabled?'Capture is paused. Open Automatic capture settings and select Save and enable.':last?'Last captured: '+last.title+' ('+last.source+'). '+pending.length+' observations waiting for analysis.':'Capture is enabled. Refresh your YouTube tab, then play a regular video visibly for at least 5 seconds. Analysis may take longer.';
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-13);const start=new Date(cutoff-cutoff.getTimezoneOffset()*60000).toISOString().slice(0,10);
 const all=(sample?demoRows():state.rows||[]).filter(r=>r.date>=start),topics=[...groups(all)];
 if(!topics.some(([t])=>t===selected))selected='';
 $('source').textContent=(sample?'Sample · ':'YouTube · ')+new Set(all.map(r=>r.id||r.title)).size+' videos analyzed';
 $('exitDemo').hidden=!sample;
 const history=all.filter(r=>r.source==='History'),pool=history.length?history:all,s=score(pool);
 $('pattern').textContent=all.length?s.label:'Collecting evidence';$('pattern').style.color=s.label==='Leaning'?'#b1813c':'#805a8e';
 $('confidence').textContent=all.length?s.confidence+' confidence':'Awaiting evidence';
 $('marker').style.left=Math.max(0,Math.min(97,(s.share-.5)*200))+'%';$('marker').hidden=!s.directional;
 const leaning=[...groups(pool)].filter(([,r])=>['Leaning','One-sided'].includes(score(r).label)).map(([t])=>t);
 $('summary').textContent=leaning.length?'Your viewing pattern leans toward one side on '+leaning.slice(0,2).join(' and ')+'.':'More varied perspectives can help you explore your topics.';
 $('evidenceLabel').textContent='Based on '+pool.length+' recent observations · Show evidence';
 $('evidence').replaceChildren();
 for(const r of pool.filter(r=>!selected||r.topic===selected)){const item=el('p',r.title);item.append(el('small',r.source+' · '+r.stance+' · '+r.reason));$('evidence').append(item);}
 $('cards').replaceChildren();const scores={};
 for(const source of ['Feed','History']){const v=score(all.filter(r=>r.source===source));scores[source]=v;const row=el('div');row.className='metric';const label=el('div');label.className='bar';label.append(el('span',source==='Feed'?'Recommended':'Watch history'),el('b',v.directional?Math.round(v.share*100)+'%':'—'));const track=el('div');track.className='track';const fill=el('i');fill.style.width=(v.share*100)+'%';track.append(fill);row.append(label,track);$('cards').append(row);}
 const diff=Math.round((scores.Feed.share-scores.History.share)*100),enough=scores.Feed.directional>=3&&scores.History.directional>=3;
 $('difference').textContent=enough?Math.abs(diff)+' pp '+(diff>0?'narrower ↘':diff<0?'broader ↗':'difference'):'Not enough evidence';
 $('note').textContent='Dominant-side share within topics. '+(enough&&diff>0?'Your sampled feed is more one-sided than your watch history. ':'')+'This comparison does not establish algorithmic causation.';
 $('topic').replaceChildren(new Option('All topics',''),...topics.map(([t])=>new Option(t,t)));$('topic').value=selected;
 $('map').replaceChildren();
 const shares=topics.map(([,r])=>100*r.length/all.length),rounded=shares.map(Math.floor);let remainder=100-rounded.reduce((a,b)=>a+b,0);
 shares.map((n,i)=>({i,f:n-rounded[i]})).sort((a,b)=>b.f-a.f).slice(0,remainder).forEach(({i})=>rounded[i]++);
 topics.forEach(([topic,rows],i)=>{const b=el('button',topic),v=score(rows);b.className='bubble';const size=72+95*Math.sqrt(rows.length/all.length);Object.assign(b.style,{width:size+'px',height:size+'px',background:colors[v.label]});b.append(el('small',rounded[i]+'% share'));b.setAttribute('aria-pressed',String(selected===topic));b.setAttribute('aria-label',topic+', '+v.label+', '+rounded[i]+' percent');b.onclick=()=>{selected=selected===topic?'':topic;render();};$('map').append(b);});
 if(!all.length)$('map').textContent='Browse YouTube with capture enabled to build your map.';
 $('selected').replaceChildren();if(selected){const rows=all.filter(r=>r.topic===selected);$('selected').append(el('b',selected),el('small',rows.length+' observations · Feed '+rows.filter(r=>r.source==='Feed').length+' / History '+rows.filter(r=>r.source==='History').length));const tag=el('span',score(rows).label);tag.className='tag';$('selected').append(tag);}
 $('trend').replaceChildren();for(const date of [...new Set(all.map(r=>r.date))].sort())for(const source of ['Feed','History']){const rows=all.filter(r=>r.date===date&&r.source===source&&(!selected||r.topic===selected));if(!rows.length)continue;const v=score(rows),row=el('div',date+' · '+source+' · '+v.label);row.className='dotrow';const meter=el('meter');meter.min=.5;meter.max=1;meter.value=v.share;meter.setAttribute('aria-label',date+' '+source+' dominant share');row.append(meter);$('trend').append(row);}
 $('map').hidden=view==='trend';$('trend').hidden=view!=='trend';$('filter').hidden=view!=='filter';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
 const recs=sample?[]:(state.recs||[]).filter(r=>!selected||r.topic===selected);$('verified').textContent=recs.length?'Gemini reviewed':'';$('result').replaceChildren();
 for(const r of recs){const card=el('article');card.className='recommendation';const tag=el('span','Counter view');tag.className='tag';const a=el('a','Watch other side ↗');a.href='https://www.youtube.com/watch?v='+encodeURIComponent(r.id)+'&t='+r.seconds+'s';a.target='_blank';a.rel='noopener noreferrer';card.append(tag,el('h3',r.title),el('small','Counters '+r.topic),el('p',r.argument),el('small',r.credibility),a);$('result').append(card);}
 if(!recs.length)$('result').append(el('p',sample?'Sample topics are fictional. Reviewed videos appear with real data.':state.reviews?'No reviewed counter-view yet. Discovery runs when the analysis queue is empty.':'Video reviews are off to conserve your free quota. Enable them in settings to discover counter-views.'));
 const usage=budgetState(state.usage);$('status').textContent=(sample?'Showing fictional sample. ':'')+(state.enabled?'Capture enabled':'Capture paused')+' · '+(state.queue||[]).length+' queued · '+usage.count+'/20 Gemini requests today. '+(state.notice||'');
}
async function refresh(initial=false){state=await chrome.storage.local.get(null);if(initial){for(const k of ['gem','yt','model'])$(k).value=state[k]||(k==='model'?'gemini-2.5-flash':'');$('reviews').checked=!!state.reviews;$('setup').open=!state.enabled;}render();}
$('settings').onsubmit=async e=>{e.preventDefault();const result=await chrome.runtime.sendMessage({type:'settings',gem:$('gem').value.trim(),yt:$('yt').value.trim(),model:$('model').value.trim(),reviews:$('reviews').checked});if(result?.error)$('status').textContent=result.error;else $('setup').open=false;};
$('pause').onclick=()=>chrome.runtime.sendMessage({type:'pause'});$('reset').onclick=()=>{if(confirm('Clear collected data and pause capture?'))chrome.runtime.sendMessage({type:'clear'});};
$('refresh').onclick=()=>refresh();$('demo').onclick=()=>{sample=true;render();};$('exitDemo').onclick=()=>{sample=false;render();};$('topic').onchange=()=>{selected=$('topic').value;render();};document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;render();});chrome.storage.onChanged.addListener(()=>refresh());refresh(true);


$('checkCapture').onclick=async()=>{
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  const r=await chrome.tabs.sendMessage(tab.id,{type:'capture-status'});
  $('connection').textContent=!r?'Capture script did not respond. Refresh YouTube.':!r.enabled?'Connected, but capture is paused. Save and enable in settings.':r.route!=='/watch'?'Connected. Play a regular YouTube watch-page video.':r.recorded?'Connected — this video has already been captured today.':!r.video?'Connected, waiting for the YouTube player.':!r.visible?'Connected, but the video tab is hidden.':!r.playing?'Connected, but playback is paused.':'Connected — playback detected. Capture needs 5 seconds of progress outside ads. '+(r.title||'Waiting for the video title.');
 }catch(error){$('connection').textContent='No capture connection to this tab. Select your YouTube tab and refresh it, then check again.';}
};
