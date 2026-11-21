/* ===================== SYNC MODE ===================== */
/* One setter for what the right-hand pane shows. The capture pane has grown from
   two states to five, and a handler that forgets to clear one of the others leaves
   two panes claiming the screen — so nothing sets these directly any more. */
function syncSelectReset(){syncFocusId=null;syncEpicId=null;syncPane="";syncMentionId=null;}
/* Every way INTO a call goes through here. A pane left open on one call (the
   roll-call, an incident note) used to render against the next call opened — and the
   roll-call pane creates a draft on whatever sync it is pointed at. */
function openCall(kind,id){syncSelectReset();
  activeSyncId=kind==="sync"?id:null;activeMeetingId=kind==="meeting"?id:null;
  view="sync";renderApp();}
function syncSelect(kind,id){
  if(typeof capDraftSave==="function")capDraftSave();
  syncSelectReset();
  if(kind==="ticket")syncFocusId=id;
  else if(kind==="epic")syncEpicId=id;
  else if(kind){syncPane=kind;syncMentionId=id||null;}
  renderSync();
}
/* The queue is generated, not typed. Score decides what he gets asked about first. */
function queueReasons(t,team){
  const out=[];
  const last=lastClosedSync(team);
  const lastTs=last?new Date(last.date+"T23:59:59").getTime():0;
  if(promiseMissed(t))out.push({w:100,cls:"bad",txt:"ETA missed ("+fmtDate(latestPromise(t).eta)+")"});
  const oh=openHurdles(t);
  if(oh.length)out.push({w:50,cls:"",txt:"🚧 "+HURDLE_KINDS[oh[0].kind].label});
  if(!t.updates.length)out.push({w:40,cls:"",txt:"never updated"});
  else if(lastTs&&lastUpdateTs(t)<lastTs)out.push({w:30,cls:"",txt:"nothing since last sync"});
  if(nowUnblocked(t))out.push({w:58,cls:"",txt:"✅ unblocked — can start"});
  const obq=openBlockersOf(t);
  if(obq.length){const xt=crossTeamBlockers(t);
    out.push({w:xt.length?46:34,cls:xt.length?"bad":"",
      txt:"⛓ waiting on "+(obq[0].ticketId||"a ticket")+(xt.length?" ("+teamOf(xt[0].team).name+")":"")});}
  const ds=daysSince(lastUpdateTs(t));
  if(isStalled(t))out.push({w:38,cls:"bad",txt:"🧊 no movement "+daysSince(lastMovementTs(t))+"d"});
  else if(ds>=state.settings.staleDays&&t.updates.length)out.push({w:28,cls:"info",txt:"🕰 "+ds+"d quiet"});
  if(t.createdAt>lastTs&&lastTs)out.push({w:25,cls:"info",txt:"new since last sync"});
  if(t.dueDate){const d=daysUntil(t.dueDate);if(d!==null&&d<=7)out.push({w:d<0?60:20,cls:d<0?"bad":"",txt:d<0?"overdue":"due "+fmtDate(t.dueDate)});}
  if(statusDisagrees(t))out.push({w:45,cls:"bad",txt:"status mismatch"});
  return out;
}
function queueFor(team){
  return state.tickets.filter(t=>t.team===team&&isOpen(t)).map(t=>{
    const rs=queueReasons(t,team);
    return {t,rs,score:rs.reduce((a,r)=>a+r.w,0)};
  }).sort((a,b)=>b.score-a.score||(lastUpdateTs(a.t)-lastUpdateTs(b.t)));
}
/* An open commitment belongs to the TEAM, not to the call that produced it. An
   action from a governance meeting — "send next quarter's effort forecast" — has
   to keep surfacing in that team's syncs until it is closed, or the only place it
   lives is a meeting record he has no reason to reopen. */
function carriedActions(team,exceptId){
  const out=[];
  state.syncs.filter(s=>s.team===team&&s.id!==exceptId).forEach(s=>
    s.actions.forEach(a=>{if(!a.done&&a.carry)out.push({owner:s,kind:"sync",action:a});}));
  state.meetings.filter(m=>m.team===team&&m.id!==exceptId).forEach(m=>
    m.actions.forEach(a=>{if(!a.done&&a.carry)out.push({owner:m,kind:"meeting",action:a});}));
  /* oldest first — something that has survived several calls should lead the list */
  return out.sort((a,b)=>(a.owner.date||"")<(b.owner.date||"")?-1:1);
}
function carriedLabel(c){
  return c.kind==="meeting"
    ? MEETING_KINDS[c.owner.kind].icon+" "+(c.owner.title||MEETING_KINDS[c.owner.kind].label)
    : "🎙 "+(c.owner.title||"sync");
}
function carriedAge(c){
  const d=daysSince(new Date((c.owner.date||todayStr())+"T12:00:00").getTime());
  return d==null?0:Math.max(0,d);
}
function openAgendaModal(prefTeam,prefTicketId){
  const root=document.getElementById("modalRoot");
  const tks=state.tickets.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:500px"><h2>📋 Point to raise in a sync</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">Park something to bring up in the next sync for a team — it shows at the top of that team's queue when you start the call. Add it any time, e.g. the morning before an afternoon sync.</p>
    <div class="field"><label>What to raise</label><textarea id="ag-t" style="min-height:64px" placeholder="e.g. Boss asked: does anyone in Portal recall the old X migration project?">${esc(prefTicketId?"":"")}</textarea></div>
    <div class="row"><div class="field"><label>Which team's sync</label><select id="ag-team">${state.settings.teams.map(tm=>`<option value="${esc(tm.id)}" ${tm.id===(prefTeam||"portal")?"selected":""}>${esc(tm.name)}</option>`).join("")}</select></div>
      <div class="field"><label>About a ticket? (optional)</label><select id="ag-tk"><option value="">— none —</option>${tks.map(t=>`<option value="${t.id}" ${prefTicketId===t.id?"selected":""}>${clip(ticketLabel(t),50)}</option>`).join("")}</select></div></div>
    <div class="modal-foot"><button id="ag-x" class="ghost">Cancel</button><button id="ag-ok" class="primary">Add to agenda</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#ag-x").onclick=close;
  root.querySelector("#ag-ok").onclick=()=>{
    const txt=root.querySelector("#ag-t").value.trim();
    if(!txt){toast("What do you want to raise?",true);return;}
    state.agenda.push(normAgenda({team:root.querySelector("#ag-team").value,text:txt,ticketId:root.querySelector("#ag-tk").value}));
    markDirty();close();
    if(view==="sync")renderSync();else renderApp();
    toast("Added to the sync agenda");};
  root.querySelector("#ag-t").focus();
}
function startSync(team){
  const existing=state.syncs.find(s=>!s.closed&&s.team===team);
  if(existing){openCall("sync",existing.id);return;}
  const s=normSync({team,date:todayStr(),title:teamOf(team).name+" sync — "+fmtDate(todayStr()),
    startedAt:Date.now(),baseline:syncBaseline(team)});
  state.syncs.unshift(s);activeSyncId=s.id;syncSelectReset();markDirty();
  view="sync";renderApp();
}
