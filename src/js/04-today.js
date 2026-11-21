/* ===================== TODAY ===================== */
function nextSyncFor(teamId){
  const days=(state.settings.syncDays&&state.settings.syncDays[teamId])||[];
  if(!days.length)return null;
  const now=new Date(todayStr()+"T00:00:00");
  for(let i=0;i<8;i++){const d=new Date(now.getTime()+i*86400000);
    if(days.includes(d.getDay()))return {date:dstr(d),inDays:i,dow:DAYS[d.getDay()]};}
  return null;
}
function lastClosedSync(teamId){
  const arr=state.syncs.filter(s=>s.team===teamId&&s.closed).sort((a,b)=>a.date<b.date?1:-1);
  return arr[0]||null;
}
/* open action points across BOTH syncs and meetings — Today shouldn't care which
   kind of call an action came out of */
function openActionsAll(){
  const out=[];
  state.syncs.forEach(s=>s.actions.forEach(a=>{if(!a.done)out.push({owner:s,kind:"sync",action:a});}));
  state.meetings.forEach(m=>m.actions.forEach(a=>{if(!a.done)out.push({owner:m,kind:"meeting",action:a});}));
  return out.sort((a,b)=>(a.action.due||"9999")<(b.action.due||"9999")?-1:1);
}
function renderToday(){
  const side=document.getElementById("side");
  side.innerHTML=`
    <div class="side-tools">
      <button class="primary" id="qNew" style="width:100%">＋ New ticket <span class="faint" style="font-weight:400">(Alt+N)</span></button>
      <button id="qSync" style="width:100%">🎙 Start / resume a sync</button>
      <button id="qAgenda" style="width:100%">📋 Point to raise in a sync</button>
    </div>
    <div class="stats" id="todayStats"></div>
    <div class="listwrap"><p class="faint" style="font-size:12px;padding:10px;line-height:1.6">
      Your cockpit. Everything needing attention across both teams — click anything to jump straight to it.</p></div>`;
  side.querySelector("#qNew").onclick=()=>openQuickAdd();
  side.querySelector("#qSync").onclick=()=>{view="sync";renderApp();};
  side.querySelector("#qAgenda").onclick=()=>openAgendaModal();

  const open=state.tickets.filter(isOpen);
  const blocked=open.filter(t=>openHurdles(t).length);
  const missed=open.filter(promiseMissed);
  document.getElementById("todayStats").innerHTML=`
    <div class="stat op"><b>${open.length}</b>open</div>
    <div class="stat bl"><b>${blocked.length}</b>blocked</div>
    <div class="stat ov"><b>${missed.length}</b>slipped</div>
    <div class="stat dl"><b>${state.tickets.filter(t=>t.myStatus==="done").length}</b>done</div>`;

  const det=document.getElementById("detail");
  if(contentCount()===0){det.innerHTML=gettingStarted();wireGettingStarted();return;}

  const cards=[];
  /* next call + prep */
  const ncBits=state.settings.teams.map(tm=>{
    const nx=nextSyncFor(tm.id);if(!nx)return null;
    return {team:tm,nx:nx};
  }).filter(Boolean).sort((a,b)=>a.nx.inDays-b.nx.inDays);

  /* points parked for upcoming syncs — prep, so it rides near the top */
  const agAll=state.agenda.filter(a=>!a.done);
  cards.push(dashCard("📋 To raise in upcoming syncs",agAll.map(a=>({
    main:a.text,sub:teamOf(a.team).name,go:()=>openCall(null,null)})),""));
  /* vendor: monthly hours you haven't approved */
  const pe=pendingEfforts();
  if(pe.length){const byT={};pe.forEach(e=>{byT[e.team]=(byT[e.team]||0)+1;});
    cards.push(dashCard("⏱ Vendor hours pending approval",Object.entries(byT).map(([tm,n])=>({
      main:teamOf(tm).name,sub:n+" line"+(n===1?"":"s")+" · "+sumHours(pe.filter(e=>e.team===tm))+"h",
      go:()=>{effortTeam=tm;effortTab="capacity";view="effort";renderApp();}})),"warn"));}
  /* vendor: forecast says adjust next quarter's contract */
  const fcCards=vendorTeams().map(tm=>{const sig=forecastSignal(tm.id);return sig&&sig.dir!=="hold"?{tm,sig}:null;}).filter(Boolean);
  cards.push(dashCard("📈 Forecast vs contract",fcCards.map(x=>({
    main:x.tm.name+" — "+quarterLabel(x.sig.nq),sub:(x.sig.dir==="up"?"negotiate ~"+Math.abs(x.sig.pct)+"% more":"could reduce ~"+Math.abs(x.sig.pct)+"%"),
    go:()=>{effortTeam=x.tm.id;effortTab="capacity";view="effort";renderApp();}})),""));
  /* roll-call figures that don't reconcile with the previous call. Not an accusation
     — arithmetic — but it's the thing to raise while the call is still recent. */
  const rollFlags=state.settings.teams.map(tm=>{
    const rs=rollRecorded(tm.id);
    if(rs.length<2)return null;
    const b=rollBalance(rs[rs.length-1],rs[rs.length-2],"demands");
    return (b&&b.gap!==0)?{tm,b,on:rs[rs.length-1].date}:null;
  }).filter(Boolean);
  cards.push(dashCard("📊 Their numbers don't add up",rollFlags.map(x=>({
    main:x.tm.name+" — "+fmtDate(x.on),
    sub:x.b.prevTotal+" − "+x.b.closed+" closed + "+x.b.added+" new = "+x.b.expected+", but they read out "+x.b.actual,
    go:()=>{view="insights";renderApp();}})),"warn"));
  /* performance failures the data can spot — log them while the detail is fresh */
  const pfc=detectPerf();
  cards.push(dashCard("⚑ Worth logging against the team",pfc.map(c=>({
    main:c.title,sub:esc(FAIL_KINDS[c.kind].label)+" · "+c.why,
    go:()=>{perfView="log";activeIncidentId=null;view="perf";renderApp();}})),"warn"));
  /* live high-severity risks, and any risk whose review date has come round */
  const hiRisks=liveRisks().filter(r=>r.severity==="high");
  cards.push(dashCard("⚠ High risks",hiRisks.map(r=>({
    main:r.title||"(untitled)",sub:RISK_STATUS[r.status].label+(r.owner?" · "+r.owner:""),
    go:()=>{activeRiskId=r.id;view="risks";renderApp();}})),"alert"));
  const rsug=suggestRisks();
  cards.push(dashCard("⚠ Possible systemic risk",rsug.map(x=>({
    main:x.title,sub:x.why,
    go:()=>{activeRiskId=null;view="risks";renderApp();}})),""));
  /* a blocker finished — the dependent can move, and nobody else will notice */
  const unblocked=state.tickets.filter(nowUnblocked);
  cards.push(dashCard("✅ Unblocked — blocker is done",unblocked.map(t=>({
    main:ticketLabel(t),sub:teamOf(t.team).name+" · was waiting on "+blockersOf(t).map(b=>b.ticketId||"?").join(", "),
    go:()=>gotoTicket(t.id,"work")})),"good"));
  /* handoffs stuck across the seam between his two teams */
  const crossBlocked=state.tickets.filter(t=>isOpen(t)&&crossTeamBlockers(t).length);
  cards.push(dashCard("⛓ Waiting on the other team",crossBlocked.map(t=>({
    main:ticketLabel(t),sub:"needs "+crossTeamBlockers(t).map(b=>b.ticketId||"?").join(", "),
    go:()=>gotoTicket(t.id,"work")})),"alert"));
  /* slipped commitments */
  cards.push(dashCard("⚠ Slipped commitments",missed.map(t=>({
    main:ticketLabel(t),sub:`ETA ${fmtDate(latestPromise(t).eta)} · ${slipCount(t)?slipCount(t)+"× slipped":"missed"}`,go:()=>gotoTicket(t.id)
  })),"alert"));
  /* blocked */
  cards.push(dashCard("🚧 Blocked",blocked.map(t=>{const h=openHurdles(t)[0];
    return {main:ticketLabel(t),sub:HURDLE_KINDS[h.kind].label,go:()=>gotoTicket(t.id,"hurdles")};}),"warn"));
  /* stale — not heard about in a while */
  const staleDays=state.settings.staleDays;
  const stalled=open.filter(isStalled).sort((a,b)=>lastMovementTs(a)-lastMovementTs(b));
  cards.push(dashCard("🧊 No movement in "+(state.settings.stallDays||14)+"+ days",stalled.map(t=>({
    main:ticketLabel(t),sub:daysSince(lastMovementTs(t))+"d · "+(gateNext(t)?"next gate: "+gateNext(t).text:"nothing has changed"),
    go:()=>gotoTicket(t.id,"work")})),"alert"));
  const stale=open.filter(t=>{if(isStalled(t))return false;
    const d=daysSince(lastUpdateTs(t));return d!==null&&d>=staleDays;})
    .sort((a,b)=>lastUpdateTs(a)-lastUpdateTs(b));
  cards.push(dashCard("🕰 No update in "+staleDays+"+ days",stale.map(t=>({
    main:ticketLabel(t),sub:daysSince(lastUpdateTs(t))+"d",go:()=>gotoTicket(t.id,"updates")})),"warn"));
  /* action items owed */
  cards.push(dashCard("⚑ Open action points",openActionsAll().filter(x=>!(x.action.due&&daysUntil(x.action.due)<=2)).map(x=>({
    main:x.action.text||"(untitled)",sub:(x.action.owner||"—")+(x.action.due?" · "+fmtDate(x.action.due):""),
    go:()=>openCall(x.kind,x.owner.id)})),""));
  /* due soon */
  const due=open.filter(t=>t.dueDate&&daysUntil(t.dueDate)<=7).sort((a,b)=>a.dueDate<b.dueDate?-1:1);
  cards.push(dashCard("📅 Due within a week",due.map(t=>({
    main:ticketLabel(t),sub:fmtDate(t.dueDate),go:()=>gotoTicket(t.id)})),""));
  /* boss-relevant */
  const boss=state.tickets.filter(t=>t.bossRelevant&&isOpen(t));
  cards.push(dashCard("👔 Flagged for my boss",boss.map(t=>({
    main:ticketLabel(t),sub:teamOf(t.team).name,go:()=>gotoTicket(t.id)})),""));
  /* closed but no resolution captured — this is how the knowledge base actually fills up */
  const noRes=state.tickets.filter(t=>t.myStatus==="done"&&!t.resolution);
  cards.push(dashCard("📝 Closed — resolution not captured",noRes.map(t=>({
    main:ticketLabel(t),sub:fmtDate(t.closedDate)||"",go:()=>gotoTicket(t.id,"resolution")})),"good"));
  /* open tickets that strongly resemble solved work — the highest-value nudge in the app */
  const known=state.tickets.filter(isOpen).map(t=>{
    if(patternForTicket(t.id))return null;
    const h=findLookalikes({title:t.title,description:t.description,tags:t.tags,team:t.team},t.id,1)[0];
    return h&&h.score>=2.2?{t,h}:null;}).filter(Boolean);
  cards.push(dashCard("⟲ We may have solved this before",known.map(x=>({
    main:ticketLabel(x.t),
    sub:x.h.kind==="pattern"?"pattern: "+x.h.item.title:"like "+(x.h.item.ticketId||"an earlier ticket"),
    go:()=>gotoTicket(x.t.id,"work")})),"good"));
  /* epics whose headline has gone stale — the line his boss hears must stay current */
  const staleEpics=state.epics.filter(e=>!e.closed&&headlineStale(e));
  cards.push(dashCard("🎯 Epic status line needs refreshing",staleEpics.map(e=>({
    main:e.name,sub:e.headline.text?"last updated "+fmtDate(e.headline.on):"never written",
    go:()=>{activeEpicId=e.id;view="epics";renderApp();}})),"warn"));
  /* epics he's marked healthier than the tickets suggest */
  const optimistic=state.epics.filter(e=>!e.closed&&healthDisagrees(e));
  cards.push(dashCard("⚠ Epics greener than their tickets",optimistic.map(e=>({
    main:e.name,sub:EPIC_HEALTH[e.health].label+" → tickets read "+EPIC_HEALTH[healthDisagrees(e)].label,
    go:()=>{activeEpicId=e.id;view="epics";renderApp();}})),"alert"));
  /* observation suggestions drawn from hurdles and slippage already captured */
  const sg=suggestObservations();
  cards.push(dashCard("👤 Worth noting about someone",sg.map(x=>({
    main:personName(x.personId)+" — "+x.why,sub:OBS_KINDS[x.kind].label,
    go:()=>{activePersonId=x.personId;peopleMatrix=false;view="people";renderApp();}})),""));
  /* skill ratings old enough to be fiction */
  const staleR=[];
  state.people.forEach(p=>p.skills.forEach(sk=>{if(ratingStale(sk))staleR.push({p,sk});}));
  cards.push(dashCard("🎚 Skill ratings over 6 months old",staleR.map(x=>({
    main:x.p.name+" — "+x.sk.skill,sub:curRating(x.sk).rating+"/10 · "+fmtDate(curRating(x.sk).on),
    go:()=>{activePersonId=x.p.id;peopleMatrix=false;view="people";renderApp();}})),""));

  const live=state.syncs.filter(s=>!s.closed);
  const shown=cards.filter(Boolean);
  const attn=shown.reduce((n,c)=>n+c.n,0),AG=agendaItems();
  det.innerHTML=`<div class="dash cockpit"><div class="ck-in">${cockpitHTML(agendaBlockHTML(AG))}<div class="ck-sech"><span class="ck-lbl">Watchlist · ${attn}</span></div>
    ${shown.length?`<div class="dash-grid">${shown.map(c=>c.html).join("")}</div>`
      :`<div class="dashcard good" style="max-width:440px"><h3>✓ All clear</h3><div class="dash-empty">Nothing needs your attention right now.</div></div>`}</div></div>`;
  shown.forEach(c=>c.wire());mountCockpit(det);wireAgenda(det,AG);
}
let _dashSeq=0;
function dashCard(title,items,cls){
  if(!items.length)return null;
  const id="dc"+(++_dashSeq);
  const shown=items.slice(0,8);
  const html=`<div class="dashcard ${cls}" id="${id}"><h3>${esc(title)}<span class="cnt">${items.length}</span></h3>
    ${shown.map((it,i)=>`<div class="dashitem" data-i="${i}"><span class="di-main">${esc(it.main)}</span><span class="di-sub">${esc(it.sub||"")}</span></div>`).join("")}
    ${items.length>shown.length?`<div class="dash-empty">+${items.length-shown.length} more</div>`:""}</div>`;
  return {html,n:items.length,wire(){const el=document.getElementById(id);if(!el)return;
    el.querySelectorAll(".dashitem").forEach(d=>d.onclick=()=>shown[+d.dataset.i].go());}};
}
function gotoTicket(id,tab){activeId=id;activeTab=tab||"work";view="tickets";renderApp();}
function gettingStarted(){
  /* no inline type styles here — the themes set the type scale, and an inline
     line-height would win over the instrument theme's own rhythm */
  return `<div class="dash"><div class="getting-started">
    <h2>Welcome to Team Desk</h2>
    <p class="gs-lede">A tracker for the two teams you oversee — the tickets they work, the people who work them, and the knowledge you'd otherwise lose.</p>
    <ul class="gs-list">
      <li><b>Tickets</b> — one record per JIRA/ServiceNow ticket, tagged to a team. Quick-add takes 5 seconds; fill in the rest during your calls.</li>
      <li><b>Sync</b> — your twice-weekly Portal call. Team Desk builds the ask-about list for you and writes the meeting record as you go.</li>
      <li><b>People</b> — the roster builds itself from whoever you name on a ticket.</li>
      <li><b>Commitment ledger</b> — every ETA you're given is logged, so slippage is visible instead of remembered.</li>
    </ul>
    <div class="row gs-actions">
      <button class="primary" id="gsNew">＋ Add your first ticket</button>
      <button id="gsSeed">Load example data</button>
      <button id="gsOpen">📂 Open existing file</button>
    </div>
    <p class="gs-foot">Your data stays in one .json file on your machine. Nothing leaves this page.</p>
  </div></div>`;
}
function wireGettingStarted(){
  const n=document.getElementById("gsNew");if(n)n.onclick=()=>openQuickAdd();
  const s=document.getElementById("gsSeed");if(s)s.onclick=()=>{seedDemo();markDirty();renderApp();toast("Example data loaded");};
  const o=document.getElementById("gsOpen");if(o)o.onclick=openFile;
}

