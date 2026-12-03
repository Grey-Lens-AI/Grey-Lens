let enabled = false, seen = new Set(), day = '', activeRoute = '', cleanup = null;
const valid = id => /^[\w-]{11}$/.test(id || '');

function visible(node) {
 const r = node.getBoundingClientRect();
 return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
}

function resetDay() {
 const now = new Date().toLocaleDateString();
 if (day !== now) { seen.clear(); day = now; }
}

async function send(rows) {
 if (!rows.length) return false;
 const response = await chrome.runtime.sendMessage({ type: 'observed', rows });
 if (response?.ok) {
  for (const row of rows) seen.add(row.source + row.id);
  return true;
 }
 return false;
}

function stopPage() {
 if (cleanup) { cleanup(); cleanup = null; }
 activeRoute = '';
}

function watchFeed() {
 let timer = null, stopped = false;
 async function scanFeed() {
  if (stopped || !enabled || document.hidden || location.pathname !== '/') return;
  resetDay();
  const rows = new Map();
  for (const a of document.querySelectorAll('ytd-rich-item-renderer a#video-title-link,ytd-rich-item-renderer a#video-title,ytd-rich-item-renderer a.yt-lockup-metadata-view-model__title')) {
   if (!visible(a)) continue;
   const video = new URL(a.href, location.href), v = video.searchParams.get('v'), title = (a.title || a.textContent).trim();
   if (video.pathname === '/watch' && valid(v) && title && !seen.has('Feed' + v)) rows.set(v, { source: 'Feed', id: v, title });
  }
  await send([...rows.values()].slice(0, 40)).catch(() => {});
 }
 function scheduleScan(delay = 350) {
  clearTimeout(timer);
  timer = setTimeout(scanFeed, delay);
 }
 const onScroll = () => scheduleScan(400);
 const onVis = () => { if (!document.hidden) scheduleScan(200); };
 addEventListener('scroll', onScroll, { passive: true });
 document.addEventListener('visibilitychange', onVis);
 scheduleScan(500);
 return () => {
  stopped = true;
  clearTimeout(timer);
  removeEventListener('scroll', onScroll);
  document.removeEventListener('visibilitychange', onVis);
 };
}

function watchVideo(id) {
 resetDay();
 let stopped=false, busy=false, elapsed=0, previous=null;
 async function tick(){
  if(stopped||busy)return;
  resetDay();
  if(!enabled||seen.has('History'+id))return;
  const route=new URL(location.href);
  if(route.pathname!=='/watch'||route.searchParams.get('v')!==id){previous=null;return;}
  const player=document.querySelector('#movie_player');
  const video=player?.querySelector('video');
  const now=Date.now();
  const ready=video&&!video.paused&&!video.ended&&!video.seeking&&video.readyState>=2&&!document.hidden&&!player.classList.contains('ad-showing');
  if(!ready){previous=null;return;}
  // Read the current element each tick: YouTube can replace its player during navigation.
  if(previous&&previous.video===video){
   const delta=video.currentTime-previous.position,wall=(now-previous.time)/1000;
   if(wall>0&&wall<=2.5&&delta>0&&delta<=wall*Math.max(video.playbackRate||1,1)+1)elapsed+=Math.min(wall,delta/(video.playbackRate||1));
  }
  previous={video,position:video.currentTime,time:now};
  if(elapsed<5)return;
  const title=(document.querySelector('ytd-watch-metadata h1')?.textContent||document.querySelector('h1.ytd-video-primary-info-renderer')?.textContent||'').trim();
  if(!title)return;
  busy=true;
  try{
   const accepted=await send([{id,title,source:'History'}]);
   if(accepted){stopped=true;clearInterval(timer);}
  }catch(error){console.debug('Grey Lens capture waiting for connection:',error.message);}
  finally{busy=false;}
 }
 const timer=setInterval(tick,1000);
 tick();
 return ()=>{stopped=true;clearInterval(timer);};
}
function startPage(force = false) {
 if (!enabled) { stopPage(); return; }
 const url = new URL(location.href);
 const id = url.searchParams.get('v');
 const route = url.pathname === '/watch' ? '/watch?v=' + (id || '') : url.pathname;
 if (!force && route === activeRoute) return;
 stopPage();
 activeRoute = route;
 if (url.pathname === '/') {
  cleanup = watchFeed();
 } else if (url.pathname === '/watch' && valid(id)) {
  cleanup = watchVideo(id);
 }
}

addEventListener('yt-navigate-finish', () => startPage());
addEventListener('yt-page-data-updated', () => startPage());
addEventListener('popstate', () => startPage());

chrome.runtime.sendMessage({ type: 'status' }).then(r => {
 enabled = !!r?.enabled;
 if (enabled) startPage(true);
}).catch(error=>console.debug('Grey Lens: refresh YouTube after reloading the extension.',error.message));
chrome.runtime.onMessage.addListener((m,sender,reply) => {
 if(m.type==='capture-status'){
  const video=document.querySelector('#movie_player video');
  reply({enabled,route:location.pathname,visible:!document.hidden,video:!!video,playing:!!video&&!video.paused,title:document.querySelector('ytd-watch-metadata h1')?.textContent?.trim()||'',recorded:seen.has('History'+new URL(location.href).searchParams.get('v'))});
  return;
 }
 if (m.type === 'enabled') {
  enabled = m.enabled;
  seen.clear();
  if (enabled) startPage(true);
  else stopPage();
 }
});

