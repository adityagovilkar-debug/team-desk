/* ============ INCIDENTS MENTIONED IN A CALL ============ */
function mentionText(m){return [m.title,m.area,m.what,m.action,m.prevent].join(" ");}
/* The chasing rule. Anything not deliberately parked stays on the list until the
   close-out is written. Marking it "never explained" is the deliberate give-up: it
   stops the chase AND records that they never said, which is its own signal. */
function mentionNeedsAnswer(m){
  return m.status!=="dropped"&&m.status!=="unexplained"&&!String(m.what||"").trim();
}
function mentionsFor(team){
  return state.mentions.filter(m=>!team||m.team===team).sort((a,b)=>a.mentionedOn<b.mentionedOn?1:-1);
}
function openMentions(team){
  return state.mentions.filter(m=>m.team===team&&mentionNeedsAnswer(m))
    .sort((a,b)=>a.mentionedOn<b.mentionedOn?-1:1);   /* oldest first — it's been asked about longest */
}
function mentionAge(m){const d=daysUntil(m.mentionedOn);return d===null?0:Math.max(0,-d);}
function mentionById(id){return state.mentions.find(m=>m.id===id)||null;}
/* Similarity across notes only. Two shared meaningful words minimum — a single rare
   token matching is exactly how the ticket lookalikes produced false positives. */
function similarMentions(q,excludeId,limit){
  const qT=new Set(tokenize(mentionText(q)));
  if(!qT.size)return [];
  const pool=state.mentions.filter(m=>m.id!==excludeId&&tokenize(mentionText(m)).length);
  if(!pool.length)return [];
  const df=Object.create(null);
  pool.forEach(m=>new Set(tokenize(mentionText(m))).forEach(w=>{df[w]=(df[w]||0)+1;}));
  const D={df,n:pool.length},norm=Math.sqrt(Math.max(1,qT.size));
  const out=[];
  pool.forEach(m=>{
    const toks=new Set(tokenize(mentionText(m)));
    let s=0;const shared=[];
    qT.forEach(w=>{if(toks.has(w)){s+=idf(w,D);shared.push(w);}});
    if(shared.length<2)return;
    s/=norm;
    if(s>0)out.push({m,score:s,shared});});
  return out.filter(x=>x.score>=MENTION_SIM_MIN).sort((a,b)=>b.score-a.score).slice(0,limit||4);
}

