/* ===================== ROLL-CALL ===================== */
function eqStatus(a,b){return String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();}
function rollStatuses(team,lane){
  const m=state.settings.rollStatuses[team];
  return (m&&Array.isArray(m[lane])?m[lane]:DEF_ROLL_STATUSES[lane]).slice();
}
/* vocabulary order first, then anything an older snapshot still carries that has
   since been renamed or removed — a number already recorded must never vanish
   from the screen just because the list moved on */
function rollNames(r,laneKey){
  const vocab=rollStatuses(r.team,laneKey);
  const extra=r[laneKey].counts.map(c=>c.status).filter(st=>!vocab.some(v=>eqStatus(v,st)));
  return vocab.concat(extra);
}
function addRollStatus(team,lane,name){
  const nm=String(name||"").trim();if(!nm)return "";
  const m=state.settings.rollStatuses;
  m[team]=m[team]||{demands:[...DEF_ROLL_STATUSES.demands],incidents:[...DEF_ROLL_STATUSES.incidents]};
  const hit=m[team][lane].find(x=>eqStatus(x,nm));
  if(hit)return hit;
  m[team][lane].push(nm);markDirty();return nm;
}
function removeRollStatus(team,lane,name){
  const m=state.settings.rollStatuses;if(!m[team])return;
  m[team][lane]=m[team][lane].filter(x=>!eqStatus(x,name));markDirty();
}
function laneCount(lane,status){const c=lane.counts.find(x=>eqStatus(x.status,status));return c?c.n:null;}
function rollTotal(lane){return lane.counts.reduce((a,c)=>a+c.n,0);}
function setLaneCount(lane,nm,val){
  const s=String(val==null?"":val).trim();
  const i=lane.counts.findIndex(c=>eqStatus(c.status,nm));
  if(s===""){if(i>=0)lane.counts.splice(i,1);return;}
  const n=Math.max(0,Math.round(num(s)));
  if(i>=0)lane.counts[i].n=n;else lane.counts.push({status:nm,n});
}
/* Only a RECORDED roll-call is a data point. Opening the pane pre-fills last week's
   figures so the entry takes seconds — which means an untouched one is a copy of
   last week, and letting that into the trend would be a fabrication, not a gap. */
function rollRecorded(team){
  return state.rollcalls.filter(r=>r.recorded&&(!team||r.team===team))
    .sort((a,b)=>a.date===b.date?(a.createdAt-b.createdAt):(a.date<b.date?-1:1));
}
function lastRollcall(team,exceptId){
  const a=rollRecorded(team).filter(r=>r.id!==exceptId);return a.length?a[a.length-1]:null;
}
function rollcallForSync(sid){return state.rollcalls.find(r=>r.syncId===sid)||null;}
function rollSummaryLine(r){
  const bit=k=>r[k].counts.filter(c=>c.n>0).map(c=>c.n+" "+c.status.toLowerCase()).join(" · ");
  const a=bit("demands"),b=bit("incidents");
  return esc((a?"Demands: "+a:"")+(a&&b?"   —   ":"")+(b?"Incidents: "+b:"")||"nothing above zero");
}
/* The reconciliation joins on THEIR words: a ticket's theirStatus uses the same
   vocabulary the roll-call does, so no mapping table is needed — and keeping
   theirStatus current suddenly pays for itself. */
function derivedRoll(team,status){
  return state.tickets.filter(t=>t.team===team&&isOpen(t)&&eqStatus(t.theirStatus,status)).length;
}
function derivedUnmatched(team,lane){
  const vocab=rollStatuses(team,lane);
  return state.tickets.filter(t=>t.team===team&&isOpen(t)&&!vocab.some(v=>eqStatus(v,t.theirStatus))).length;
}
/* The arithmetic. Silent unless BOTH "closed since" and "new since" were actually
   stated: with one of them missing, arrivals confound the sum and the tool would be
   accusing them on incomplete numbers. */
function rollBalance(cur,prev,laneKey){
  if(!prev)return null;
  const L=cur[laneKey],P=prev[laneKey];
  if(L.closed===""||L.added==="")return null;
  const expected=rollTotal(P)+(+L.added)-(+L.closed);
  return {expected,actual:rollTotal(L),gap:rollTotal(L)-expected,
    prevTotal:rollTotal(P),closed:+L.closed,added:+L.added};
}
/* "The blocked pile never empties" is all a count can honestly say. Whether it is
   the SAME pile is exactly what a count cannot know — the UI says so rather than
   implying more. */
function rollFloor(team,laneKey,status){
  const rs=rollRecorded(team).slice(-ROLL_FLOOR_WINDOW).filter(r=>laneCount(r[laneKey],status)!==null);
  if(rs.length<ROLL_FLOOR_MIN)return null;
  const vals=rs.map(r=>laneCount(r[laneKey],status));
  const min=Math.min(...vals),max=Math.max(...vals);
  /* Two conditions, and both matter. A floor alone flags "In progress", which is
     supposed to be non-empty and tells him nothing. What is worth saying is a level
     that never drains AND never really moves: work sitting rather than flowing. */
  return {n:rs.length,min,max,now:vals[vals.length-1],flag:min>=2&&(max-min)<=1};
}
function rollDeltas(cur,prev,laneKey){
  const names=[...new Set(cur[laneKey].counts.map(c=>c.status)
    .concat(prev?prev[laneKey].counts.map(c=>c.status):[]))];
  return names.map(nm=>{
    const a=laneCount(cur[laneKey],nm),b=prev?laneCount(prev[laneKey],nm):null;
    return {status:nm,now:a===null?0:a,was:b,d:(a===null?0:a)-(b===null?0:b)};
  }).filter(x=>x.now||x.was);
}

