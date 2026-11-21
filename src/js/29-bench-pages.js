/* ---------- Bench pages: readouts, bands, status segments ---------- */
function roHTML(k,v,sub,cls){return `<div class="bro-i ${cls||""}"><span class="k">${k}</span><span class="v">${v}${sub?`<small>${sub}</small>`:""}</span></div>`;}
function agoTxt(days){return days==null?"—":days<=0?"today":days===1?"1 d":days+" d";}
function ticketStatusSeg(t){return `<div class="seg" id="tk-seg" title="My status">${Object.entries(MY_STATUS).map(([k,v])=>`<button data-s="${k}" class="${k===t.myStatus?"on":""}" style="--pen:${MY_PEN[k]}"><i></i>${esc(v.label.split(" /")[0])}</button>`).join("")}</div>`;}
/* a status change flies from the segment to the ticket's card in the list, which then flashes */
function setTicketStatusBench(t,v,fromEl){if(v===t.myStatus)return;
  const card=document.querySelector(`#tkList .tcard[data-id="${t.id}"]`);
  setStatus(t,v);touch(t);flyDot(fromEl,card,MY_PEN[v]);
  const after=()=>{renderApp();const c=document.querySelector(`#tkList .tcard[data-id="${t.id}"]`);if(c&&benchOn()&&motionOn())c.classList.add("flash");};
  if(benchOn()&&motionOn()&&card)setTimeout(after,600);else after();
  toast("My status → "+MY_STATUS[v].label);}
function ticketHeadBench(t,tabs){
  const lp=latestPromise(t),ep=t.epicId?state.epics.find(x=>x.id===t.epicId):null,gp=gateProg(t),sp=subProg(t);
  const openH=openHurdles(t),lu=t.updates.length?daysSince(lastUpdateTs(t)):null;
  const ageD=t.raisedDate?Math.max(0,Math.round((new Date((t.closedDate||todayStr())+"T00:00:00")-new Date(t.raisedDate+"T00:00:00"))/86400000)):null;
  const dueN=t.dueDate?daysUntil(t.dueDate):null,missed=promiseMissed(t),sl=slipCount(t);
  const people=t.assignees.map(personName).filter(x=>x&&x!=="—");
  const bands=[];
  if(missed)bands.push(`<div class="bband alert"><span class="k">ETA missed</span><span class="tx">They committed to <b>${fmtDate(lp.eta)}</b> — ${-daysUntil(lp.eta)} d ago${sl?`, after ${sl} earlier slip${sl===1?"":"s"}`:""}. Ask for a new date and log it.</span></div>`);
  if(isOpen(t)&&openH.length){const h=openH[0];bands.push(`<div class="bband watch"><span class="k">Blocked</span><span class="tx"><b>${esc(HURDLE_KINDS[h.kind].label)}</b> — ${esc(clip(h.text||"(no detail)",140))}${h.owner?" · "+esc(h.owner):""} · ${Math.max(0,-daysUntil(h.raisedOn))} d open${openH.length>1?` · +${openH.length-1} more`:""}</span></div>`);}
  if(t.bossRelevant)bands.push(`<div class="bband note"><span class="k">Boss</span><span class="tx">Flagged for your boss — it rides in the Boss brief.</span></div>`);
  return `<div class="detail-head bhead" style="--pen:${teamColor(t.team)}">
    <div class="bh-top"><div class="bh-l">
      <div class="bh-no"><span>${esc(t.ticketId||"—")} · ${esc(t.source)}</span>${teamPill(t.team)}${ep?`<a data-goep="${esc(ep.id)}" title="Open the epic">◆ ${esc(ep.code||ep.name)}</a>`:""}${t.bossRelevant?`<span class="bossflag">BOSS</span>`:""}</div>
      <h1 id="tkTitle">${esc(t.title||"(untitled)")}</h1>
      <div class="bh-sub">${esc(t.priority)} · ${people.length?esc(people.join(", ")):"unassigned"}${t.theirStatus?` · they say “${esc(t.theirStatus)}”`:""}</div></div>
      <div class="bh-acts">${ticketStatusSeg(t)}
        <div class="bh-btns"><button class="ghost" id="tkDup" title="Duplicate — reuse this ticket's subtasks/steps for another system">⧉ Duplicate</button><button class="ghost danger" id="tkDel" title="Delete ticket">Delete</button></div></div></div>
    <div class="bro">
      ${roHTML("Raised",t.raisedDate?shortDate(t.raisedDate):"—")}
      ${roHTML("Due",t.dueDate?shortDate(t.dueDate):"—",dueN==null||!isOpen(t)?"":dueN<0?(-dueN)+" d late":"in "+dueN+" d",isOpen(t)&&dueN!=null?(dueN<0?"bad":dueN<=7?"warn":""):"")}
      ${roHTML(t.closedDate?"Took":"Age",ageD==null?"—":ageD,ageD==null?"":"d")}
      ${roHTML("ETA",lp&&lp.eta?shortDate(lp.eta):"—",sl?sl+"× slipped":lp&&lp.eta?"held":"",missed?"bad":sl?"warn":"")}
      ${roHTML("Gates",gp?gp.done+"/"+gp.total:"—","",gp&&gp.done===gp.total?"good":"")}
      ${roHTML("Subtasks",sp?sp.done+"/"+sp.total:"—","",sp&&sp.done===sp.total?"good":"")}
      ${roHTML("Hurdles",openH.length,openH.length?"open":"",openH.length?"bad":"")}
      ${roHTML("Last update",lu==null?"never":agoTxt(lu),lu!=null&&lu>0?"ago":"",lu==null||lu>=state.settings.staleDays?"warn":"")}
    </div>
    ${bands.join("")}
    <div class="tabs">${tabs.map(([k,l,c])=>`<button class="tab ${activeTab===k?"active":""}" data-tab="${k}">${l}${c?`<span class="count">${c}</span>`:""}</button>`).join("")}<span class="tind"></span></div>
  </div>`;}
function shortDate(iso){return fmtDate(iso);}
/* Updates as a drawn timeline: a spine, a pen dot per update (ochre from a sync, blue by hand), month headers */
function updatesTimelineHTML(ups){let lastM="",out="";
  ups.forEach(u=>{const d=new Date(u.ts),m=d.getFullYear()+"-"+p2(d.getMonth()+1);
    if(m!==lastM){lastM=m;out+=`<div class="btl-mo">${esc(monthLabel(m))}</div>`;}
    const s=u.syncId?state.syncs.find(x=>x.id===u.syncId):null;
    out+=`<div class="upd" style="--pen:${s?"var(--pen-4)":"var(--pen-2)"}"><div class="uts">${fmtTs(u.ts)}</div><div class="ubody">
        <div class="utxt" data-utxt="${u.id}">${linkify(u.text)}</div>
        <div class="usrc">${s?`🎙 from ${esc(s.title||teamOf(s.team).name)} · ${fmtDate(s.date)}`:"manual entry"}${u.by?" · "+esc(u.by):""}</div>
      </div><button class="ghost sm nact" data-udel="${u.id}">✕</button></div>`;});
  return `<div class="btl">${out}</div>`;}

/* Epic page (Bench): header with a health segment + readouts + the headline as a band,
   then the tickets and the dependency chain on the left, what's in the way beside it */
function epicBenchHTML(e,s,dis,stale,byTeam){
  const tgtN=e.targetDate?daysUntil(e.targetDate):null;
  const rs=risksForEpic(e.id).filter(r=>r.status!=="closed").sort((a,b)=>sevRank(a)-sevRank(b));
  const edges=s.ts.filter(t=>(t.blockedBy||[]).length).flatMap(t=>blockersOf(t).map(b=>({t,b})));
  const ms=meetingsForEpic(e.id).sort((a,b)=>a.date<b.date?1:-1);
  const HPEN={green:"var(--good)",amber:"var(--watch)",red:"var(--bad)",unknown:"var(--ink-3)"};
  const row=t=>{const eta=ticketETA(t),n=eta?daysUntil(eta):null;
    return `<div class="dem2" data-goto2="${t.id}" style="--pen:${MY_PEN[t.myStatus]}" title="${esc(MY_STATUS[t.myStatus].label)}"><i></i><span class="di">${esc(t.ticketId||"—")}</span>
      <span class="dt">${esc(t.title||"(untitled)")}<span class="faint" style="font-size:10.5px"> · ${t.assignees.length?esc(t.assignees.map(personName).join(", ")):"unassigned"}${openHurdles(t).length&&isOpen(t)?" · blocked":""}</span></span>
      <span class="dd ${promiseMissed(t)?"bad":slipCount(t)?"warn":""}">${isOpen(t)?(eta?"ETA "+fmtDate(eta).slice(0,5)+(slipCount(t)?" · "+slipCount(t)+"×":""):"no ETA"):esc(MY_STATUS[t.myStatus].label)}</span></div>`;};
  return `<div class="detail-head bhead" style="--pen:var(--pen-5)">
    <div class="bh-top"><div class="bh-l">
      <div class="bh-no"><span>◆ ${esc(e.code||"EPIC")}</span>${s.teams.map(t=>teamPill(t)).join("")}${e.closed?`<span class="pill done">Closed</span>`:""}</div>
      <h1 id="epName">${esc(e.name||"(unnamed epic)")}</h1>
      <div class="bh-sub">Owner ${esc(e.owner||"—")} · ${s.people.length} people · ${s.ts.length} tickets across ${s.teams.length} team${s.teams.length===1?"":"s"}</div></div>
      <div class="bh-acts"><div class="seg" id="ep-hseg" title="Health — your call">${HEALTH_ORDER.slice(1).concat("unknown").map(k=>`<button data-h="${k}" class="${e.health===k?"on":""}" style="--pen:${HPEN[k]}"><i></i>${esc(EPIC_HEALTH[k].label)}</button>`).join("")}</div>
        <div class="bh-btns"><button id="epSum" title="One page on this epic for its steering call">Steering summary</button><button id="ep-link">Link tickets</button><button id="ep-meet">＋ Meeting</button><button class="ghost danger" id="epDel" title="Delete epic">Delete</button></div></div></div>
    <div class="bro">
      ${roHTML("Tickets",s.ts.length)}
      ${roHTML("Done",s.done,s.ts.length?Math.round(s.done/s.ts.length*100)+"%":"",s.ts.length&&s.done===s.ts.length?"good":"")}
      ${roHTML("Blocked",s.blocked.length,"",s.blocked.length?"bad":"")}
      ${roHTML("Missed ETA",s.missed.length,"",s.missed.length?"bad":"")}
      ${roHTML("Overdue",s.overdue.length,"",s.overdue.length?"warn":"")}
      ${roHTML("Slipping",s.slipped.length,"2+ slips",s.slipped.length?"warn":"")}
      ${roHTML("Target",e.targetDate?fmtDate(e.targetDate):"—",tgtN==null||e.closed?"":tgtN<0?(-tgtN)+" d past":"in "+tgtN+" d",!e.closed&&tgtN!=null&&tgtN<0?"bad":"")}
    </div>
    <div class="bband hl ${stale?"watch":"good"}"><span class="k">Headline</span><span class="tx" id="ep-headline" title="Click to edit">${e.headline.text?esc(e.headline.text):`<span class="faint">Write the one sentence you'd say if your boss asked right now. Click to add.</span>`}</span>
      <span class="faint" style="font-size:10.5px;white-space:nowrap">${e.headline.on?fmtDate(e.headline.on)+(stale?" · over "+HEADLINE_STALE_DAYS+" d old":""):"never written"}</span></div>
    ${dis?`<div class="bband alert"><span class="k">Disagrees</span><span class="tx">You have this as <b>${esc(EPIC_HEALTH[e.health].label)}</b>, but the tickets read <b>${esc(EPIC_HEALTH[dis].label)}</b>${s.blocked.length?` — ${s.blocked.length} blocked`:""}${s.missed.length?`, ${s.missed.length} missed ETA`:""}${s.overdue.length?`, ${s.overdue.length} overdue`:""}.</span></div>`:""}
  </div>
  <div class="detail-body"><div class="ep2"><div class="ep-main">
    <div class="sec-title"><h3>Tickets by team</h3><div class="ln"></div><span class="faint" style="font-size:11px">${s.open.length} open</span></div>
    ${s.ts.length?Object.entries(byTeam).map(([tm,list])=>`<div class="dem2-team">${teamPill(tm)}<span class="faint" style="font-size:11px">${list.length} ticket${list.length===1?"":"s"}</span></div>
      ${list.slice().sort((a,b)=>(isOpen(b)?1:0)-(isOpen(a)?1:0)).map(row).join("")}`).join("")
      :`<div class="bempty">No tickets linked yet — use Link tickets, or set the epic on a ticket's Work tab.</div>`}
    ${edges.length?`<div class="sec-title"><h3>Dependency chain</h3><div class="ln"></div>${edges.filter(x=>isOpen(x.b)).length?`<span class="warnchip">${edges.filter(x=>isOpen(x.b)).length} still waiting</span>`:`<span class="warnchip good">all cleared</span>`}</div>
      ${edges.map(({t,b})=>`<div class="deprow ${isOpen(b)?"open":"closed"}" data-epdep="${esc(t.id)}">
        <span class="dp-id" style="color:${teamColor(t.team)}">${esc(t.ticketId||"—")}</span><span class="faint" style="font-size:11.5px">waits on</span>
        <span class="dp-id" style="color:${teamColor(b.team)}">${esc(b.ticketId||"—")}</span>${b.team!==t.team?`<span class="warnchip bad">cross-team</span>`:""}
        <span class="dp-t">${esc(b.title||"")}</span><span class="pill ${MY_STATUS[b.myStatus].cls}">${MY_STATUS[b.myStatus].label}</span></div>`).join("")}`:""}
    </div><div class="ep-side">
    <div class="sec-title"><h3>Open hurdles</h3><div class="ln"></div></div>
    ${s.blocked.length?s.blocked.flatMap(t=>openHurdles(t).map(h=>`<div class="hurdle" data-goh="${t.id}" style="cursor:pointer">
        <div class="htop"><span class="kindtag">${HURDLE_KINDS[h.kind].label}</span><b style="font-size:12.5px">${esc(t.ticketId||"")}</b>
          <span class="faint" style="font-size:11.5px">${esc(h.owner||"unowned")}</span><span style="flex:1"></span><span class="faint" style="font-size:11.5px">${Math.max(0,-daysUntil(h.raisedOn))}d open</span></div>
        <div class="htxt">${esc(h.text||"(no detail)")}</div></div>`)).join(""):`<div class="bempty">Nothing in the way.</div>`}
    <div class="sec-title"><h3>Risks</h3><div class="ln"></div></div>
    ${rs.length?rs.map(r=>`<div class="dashitem" data-eprisk="${r.id}"><span class="pill ${RISK_SEV[r.severity].cls}">${RISK_SEV[r.severity].label}</span>
        <span class="di-main">${esc(r.title)}</span><span class="di-sub">${esc(RISK_STATUS[r.status].label)}${r.owner?" · "+esc(r.owner):""}</span></div>`).join(""):`<div class="bempty">No live risks on this epic.</div>`}
    <div class="sec-title"><h3>Meetings</h3><div class="ln"></div></div>
    ${ms.length?ms.map(mm=>`<div class="callcard" data-epmt="${mm.id}"><span class="mkind">${MEETING_KINDS[mm.kind].icon} ${MEETING_KINDS[mm.kind].label}</span>
        <span class="cc-main">${esc(mm.title||MEETING_KINDS[mm.kind].label)}</span><span class="cc-sub">${fmtDate(mm.date)} · ${mm.actions.filter(a=>!a.done).length} open</span></div>`).join(""):`<div class="bempty">None yet — ＋ Meeting logs a check-in about this epic.</div>`}
    </div></div>
    <div class="sec-title"><h3>About this epic</h3><div class="ln"></div></div>
    <div class="grid2"><div class="field"><label>Description</label><textarea id="ep-desc2" style="min-height:70px">${esc(e.description)}</textarea></div>
      <div class="field"><label>Notes</label><textarea id="ep-notes" style="min-height:70px">${esc(e.notes)}</textarea></div></div>
    <div class="row"><div class="field" style="flex:0 0 190px"><label>Owner</label><input id="ep-owner" value="${esc(e.owner)}"></div>
      <div class="field" style="flex:0 0 190px"><label>Target date</label><input type="date" id="ep-target" value="${esc(e.targetDate)}"></div>
      <div class="field" style="display:flex;align-items:flex-end"><label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:13px;letter-spacing:0;color:var(--txt);margin:0">
        <input type="checkbox" id="ep-closed" style="width:auto" ${e.closed?"checked":""}> Closed</label></div></div>
  </div>`;}

/* Bench panels: every .sec-title section inside a page gets its own framed panel.
   The markup stays as each tab writes it; this regroups a title and the siblings
   up to the next title into a .bsec. Runs after each render (MutationObserver). */
function wrapSections(root){if(!benchOn()||!root)return;
  root.querySelectorAll(".sec-title").forEach(h=>{const p=h.parentElement;if(!p||p.classList.contains("bsec"))return;
    if(h.closest(".modal,.bsec,.dashcard,.gatebox,.headline,.syncwrap .queue"))return;
    const box=document.createElement("div");box.className="bsec";p.insertBefore(box,h);
    let n=h;while(n){const nx=n.nextElementSibling;box.appendChild(n);n=nx;if(n&&(n.classList.contains("sec-title")||n.classList.contains("ep2")||n.classList.contains("bsec")||(n.classList.contains("field")&&n.querySelector(":scope>textarea"))))break;}});}
{let busy=false;const mo=new MutationObserver(()=>{if(busy||!benchOn())return;busy=true;
  try{wrapSections(document.getElementById("main"));}finally{mo.takeRecords();busy=false;}});
  mo.observe(document.getElementById("main"),{childList:true,subtree:true});}

