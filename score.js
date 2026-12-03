function groups(rows){
 const map = new Map();
 for(const row of rows){if(!map.has(row.topic)) map.set(row.topic,[]);map.get(row.topic).push(row);}
 return map;
}
function score(rows){
 let directional=0, dominant=0, supports=0;
 for(const items of groups(rows).values()){
  const a=items.filter(r=>r.stance==='supports').length,b=items.filter(r=>r.stance==='opposes').length;
  directional+=a+b;dominant+=Math.max(a,b);supports+=a;
 }
 const share=directional?dominant/directional:0;
 return {directional,supports,share,label:directional<3?'Insufficient evidence':share>=.8?'One-sided':share>=.65?'Leaning':'Balanced',confidence:directional>=12 && directional/rows.length>=.8?'Moderate':'Low'};
}
