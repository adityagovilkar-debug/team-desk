/* ===================== BOSS BRIEF =====================
   His real recurring deliverable. Structured per-epic first, then loose tickets,
   because that's the shape the conversation with his boss actually takes. */
function briefData(sinceDate){
  const since=sinceDate||"1970-01-01";
  const sinceTs=new Date(since+"T00:00:00").getTime();
  const changedSince=t=>
    (isClosed(t)&&t.closedDate>=since)||
    (t.createdAt>=sinceTs)||
    t.updates.some(u=>u.ts>=sinceTs)||
    t.promises.some(p=>p.givenOn>=since)||
    t.hurdles.some(h=>h.raisedOn>=since||(h.resolvedOn&&h.resolvedOn>=since));
  const epics=state.epics.filter(e=>!e.closed).map(e=>{
    const s=epicSignals(e);
    return {e,s,
      closed:s.ts.filter(t=>isClosed(t)&&t.closedDate>=since),
      hurdles:s.blocked.flatMap(t=>openHurdles(t).map(h=>({t,h})))};
  }).sort((a,b)=>HEALTH_ORDER.indexOf(b.e.health)-HEALTH_ORDER.indexOf(a.e.health));
  const loose=state.tickets.filter(t=>!t.epicId);
  const byTeam=state.settings.teams.map(tm=>{
    const all=loose.filter(t=>t.team===tm.id);
    return {tm,open:all.filter(isOpen),closed:all.filter(t=>isClosed(t)&&t.closedDate>=since),
      boss:all.filter(t=>t.bossRelevant&&isOpen(t))};
  }).filter(x=>x.open.length||x.closed.length);
  /* decisions he needs FROM his boss — the asks, not the status */
  const decisions=state.tickets.flatMap(t=>openHurdles(t).filter(h=>h.kind==="decision").map(h=>({t,h})));
  const risks=state.tickets.filter(t=>isOpen(t)&&(promiseMissed(t)||slipCount(t)>=2));
  /* decisions taken in the period — the institutional-memory section */
  const taken=state.decisions.filter(x=>x.date>=since).sort((a,b)=>a.date<b.date?1:-1);
  /* forward look: what the current ETAs say lands in the next 14 days, tinted by
     how trustworthy each ticket's promises have been so far */
  const landing=state.tickets.filter(isOpen).map(t=>{
    const lp=latestPromise(t);const eta=(lp&&lp.eta)||t.dueDate;
    if(!eta)return null;const d=daysUntil(eta);
    return (d!==null&&d<=14)?{t,eta,late:d<0,slips:slipCount(t)}:null;
  }).filter(Boolean).sort((a,b)=>a.eta<b.eta?-1:1);
  /* observations are excluded unless he unlocked one individually */
  const obs=state.people.flatMap(p=>p.observations.filter(o=>o.includeInBrief&&o.date>=since).map(o=>({p,o})));
  /* vendor effort — current quarter rollup + forward forecast signal per outsourced team */
  const vendorEffort=vendorTeams().map(tm=>{const q=curQuarter();
    return {team:tm,q,r:quarterRollup(tm.id,q),sig:forecastSignal(tm.id),
      pendAppr:state.approvals.filter(a=>a.team===tm.id&&a.status==="pending").length};});
  const register=liveRisks().sort((a,b)=>sevRank(a)-sevRank(b));
  /* the roll-call, stated as their claim. Only where two calls exist, because a
     single snapshot with no movement is a number without a story. */
  const rolls=state.settings.teams.map(tm=>{
    const rs=rollRecorded(tm.id);
    if(!rs.length)return null;
    const cur=rs[rs.length-1],prev=rs.length>1?rs[rs.length-2]:null;
    /* every call in the period whose arithmetic failed, not just the latest — the
       brief covers a window, and a mismatch three weeks ago is still the thing to
       raise if it has not been explained since */
    const bad=[];
    for(let i=1;i<rs.length;i++){
      if(rs[i].date<since)continue;
      const b2=rollBalance(rs[i],rs[i-1],"demands");
      if(b2&&b2.gap!==0)bad.push(Object.assign({date:rs[i].date},b2));}
    return {tm,cur,prev,bad,
      deltas:rollDeltas(cur,prev,"demands").filter(x=>x.d).sort((x,y)=>Math.abs(y.d)-Math.abs(x.d))};
  }).filter(Boolean);
  /* incident notes worth his boss hearing: the ones that keep coming back, and the
     ones they closed without ever saying what happened. Routine ones stay out. */
  const notes=state.mentions.filter(m=>m.recurring||m.status==="unexplained")
    .sort((a,b2)=>a.mentionedOn<b2.mentionedOn?1:-1);
  const notesUnexplained=state.mentions.filter(m=>m.status==="unexplained"&&m.mentionedOn>=since).length;
  return {since,epics,byTeam,decisions,taken,landing,risks,register,obs,vendorEffort,rolls,notes,notesUnexplained,
    changed:state.tickets.filter(changedSince),
    closedAll:state.tickets.filter(t=>isClosed(t)&&t.closedDate>=since)};
}
function briefMarkdown(d,opts){
  const L=[];
  L.push("# Status brief — "+fmtDate(todayStr()));
  L.push("");
  L.push("_Covering "+(d.since==="1970-01-01"?"everything to date":"changes since "+fmtDate(d.since))+"._");
  L.push("");
  if(opts.epics&&d.epics.length){
    L.push("## Programmes");L.push("");
    d.epics.forEach(({e,s,hurdles})=>{
      L.push("### "+e.name+(e.code?" ("+e.code+")":"")+" — "+EPIC_HEALTH[e.health].label);
      if(e.headline.text)L.push("> "+e.headline.text+"  \n> _— as at "+(e.headline.on?fmtDate(e.headline.on):"undated")+"_");
      L.push("");
      L.push("- "+s.ts.length+" tickets · "+s.done+" done · "+s.blocked.length+" blocked · "+s.overdue.length+" overdue"+
        (e.targetDate?" · target "+fmtDate(e.targetDate):""));
      const dis=healthDisagrees(e);
      if(dis)L.push("- ⚠ Ticket data reads **"+EPIC_HEALTH[dis].label+"**");
      hurdles.forEach(({t,h})=>L.push("- **Blocked:** "+(t.ticketId||"")+" — "+(h.text||HURDLE_KINDS[h.kind].label)+
        " ("+(h.owner||"unowned")+", "+Math.max(0,-daysUntil(h.raisedOn))+"d)"));
      L.push("");
    });
  }
  if(opts.decisions&&d.decisions.length){
    L.push("## Needs a decision");L.push("");
    d.decisions.forEach(({t,h})=>L.push("- "+(t.ticketId||"")+" — "+(h.text||"awaiting decision")+
      " ("+(h.owner||"unowned")+", "+Math.max(0,-daysUntil(h.raisedOn))+"d)"));
    L.push("");
  }
  if(opts.effort&&d.vendorEffort.length){
    L.push("## Vendor effort & capacity");L.push("");
    d.vendorEffort.forEach(v=>{
      L.push("**"+v.team.name+(v.team.vendorName?" ("+v.team.vendorName+")":"")+" — "+quarterLabel(v.q)+"**  ");
      L.push("- "+(v.r.contracted!=null?v.r.contracted+"h contracted":"no contract set")+" · "+v.r.approved+"h approved · "+v.r.pending+"h pending approval"+(v.r.remaining!=null?" · "+v.r.remaining+"h remaining":""));
      if(v.sig&&v.sig.dir!=="hold")L.push("- Forecast "+quarterLabel(v.sig.nq)+": "+v.sig.fc+"h vs "+v.sig.cap+"h contracted — "+(v.sig.dir==="up"?"negotiate ~"+Math.abs(v.sig.pct)+"% more":"could reduce ~"+Math.abs(v.sig.pct)+"%"));
      if(v.pendAppr)L.push("- "+v.pendAppr+" approval(s) awaiting my sign-off");
      L.push("");});
  }
  if(opts.taken&&d.taken.length){
    L.push("## Decisions taken");L.push("");
    d.taken.forEach(x=>{const tk=x.ticketId?ticketByRef(x.ticketId):null;const ep=x.epicId?epicById(x.epicId):null;
      L.push("- "+fmtDate(x.date)+" — "+x.text+(x.by?" _("+x.by+")_":"")+(tk?" ["+(tk.ticketId||"ticket")+"]":"")+(ep?" ["+ep.name+"]":""));});
    L.push("");
  }
  if(opts.landing&&d.landing.length){
    L.push("## Landing soon (next 14 days)");L.push("");
    d.landing.forEach(x=>L.push("- "+fmtDate(x.eta)+" — "+(x.t.ticketId||"")+" "+x.t.title+
      (x.late?" — **already late**":x.slips>=2?" — has slipped "+x.slips+"×, treat with caution":x.slips===1?" — slipped once":" — held so far")));
    L.push("");
  }
  if(opts.roll&&d.rolls.length){
    L.push("## Their own numbers");L.push("");
    L.push("_As read out by each team. Their figures, not a measurement._");L.push("");
    d.rolls.forEach(x=>{
      L.push("### "+x.tm.name+" - as at "+fmtDate(x.cur.date));
      L.push("");
      L.push("- "+(x.cur.demands.counts.map(c=>c.n+" "+c.status.toLowerCase()).join(", ")||"no demand figures")+
        " (**"+rollTotal(x.cur.demands)+"** in total)");
      if(rollTotal(x.cur.incidents))L.push("- Incidents: "+x.cur.incidents.counts.filter(c=>c.n).map(c=>c.n+" "+c.status.toLowerCase()).join(", "));
      if(x.prev)L.push("- Since "+fmtDate(x.prev.date)+": "+(x.deltas.length?x.deltas.map(y=>(y.d>0?"+":"")+y.d+" "+y.status.toLowerCase()).join(", "):"no change in any status"));
      x.bad.forEach(b3=>L.push("- **"+fmtDate(b3.date)+" did not reconcile:** "+b3.prevTotal+" - "+b3.closed+" closed + "+b3.added+
        " new = "+b3.expected+", but "+b3.actual+" was read out."));
      L.push("");
    });
  }
  if(opts.notes&&d.notes.length){
    L.push("## Incidents raised in calls");L.push("");
    L.push("_Never opened as demands. Listed here only where they recur or were closed without an explanation._");L.push("");
    d.notes.forEach(m=>L.push("- **"+(m.title||"(unnamed)")+"**"+(m.area?" ("+m.area+")":"")+" - "+fmtDate(m.mentionedOn)+
      (m.recurring?" - recurring":"")+(m.status==="unexplained"?" - **closed without an explanation**":"")+
      (m.what?"  "+String.fromCharCode(10)+"  "+m.what:"")));
    L.push("");
  }
  if(opts.teams&&d.byTeam.length){
    L.push("## By team");L.push("");
    d.byTeam.forEach(({tm,open,closed,boss})=>{
      L.push("### "+tm.name);
      L.push("");
      L.push("- "+open.length+" open · "+closed.length+" closed this period");
      boss.forEach(t=>L.push("- **"+(t.ticketId||"")+"** "+t.title+(t.bossNote?" — "+t.bossNote:"")));
      open.filter(t=>!t.bossRelevant&&openHurdles(t).length).forEach(t=>
        L.push("- "+(t.ticketId||"")+" "+t.title+" — blocked ("+(openHurdles(t)[0].owner||"unowned")+")"));
      L.push("");
    });
  }
  if(opts.risks&&(d.register.length||d.risks.length)){
    L.push("## Risks");L.push("");
    d.register.forEach(r=>{
      L.push("- **"+RISK_SEV[r.severity].label+"** — "+r.title+(r.owner?" _("+r.owner+")_":""));
      if(r.mitigation)L.push("  - Mitigation: "+r.mitigation);});
    if(d.register.length&&d.risks.length)L.push("");
    d.risks.forEach(t=>{const lp=latestPromise(t);
      L.push("- "+(t.ticketId||"")+" "+t.title+" — "+(slipCount(t)?slipCount(t)+"× slipped":"ETA missed")+
        (lp&&lp.eta?", now "+fmtDate(lp.eta):""));});
    L.push("");
  }
  if(opts.closed&&d.closedAll.length){
    L.push("## Closed this period");L.push("");
    d.closedAll.forEach(t=>L.push("- "+(t.ticketId||"")+" "+t.title+" ("+teamOf(t.team).name+
      (t.actHours?", "+t.actHours+"h":"")+")"));
    L.push("");
  }
  if(opts.obs&&d.obs.length){
    L.push("## People notes");L.push("");
    d.obs.forEach(({p,o})=>L.push("- **"+p.name+"** ("+fmtDate(o.date)+", "+OBS_KINDS[o.kind].label.toLowerCase()+"): "+o.text));
    L.push("");
  }
  return L.join("\n");
}
function briefHtml(d,opts){
  const H=[];
  H.push(`<h1>Status brief</h1><div class="meta">${fmtDate(todayStr())} · ${d.since==="1970-01-01"?"everything to date":"changes since "+fmtDate(d.since)}</div>`);
  if(opts.epics&&d.epics.length){
    H.push(`<h3>Programmes</h3>`);
    d.epics.forEach(({e,s,hurdles})=>{
      const dis=healthDisagrees(e);
      H.push(`<div class="bblock"><h4>${esc(e.name)}${e.code?` <span class="code">${esc(e.code)}</span>`:""}
        <span class="hpill h-${e.health}">${EPIC_HEALTH[e.health].label}</span></h4>
        ${e.headline.text?`<blockquote>${esc(e.headline.text)}<div class="asat">— as at ${e.headline.on?fmtDate(e.headline.on):"undated"}</div></blockquote>`:""}
        <p class="nums">${s.ts.length} tickets · ${s.done} done · ${s.blocked.length} blocked · ${s.overdue.length} overdue${e.targetDate?` · target ${fmtDate(e.targetDate)}`:""}</p>
        ${dis?`<p class="warn">⚠ Ticket data reads <b>${EPIC_HEALTH[dis].label}</b></p>`:""}
        ${hurdles.length?`<ul>${hurdles.map(({t,h})=>`<li><b>Blocked:</b> ${esc(t.ticketId||"")} — ${esc(h.text||HURDLE_KINDS[h.kind].label)}
          <i>(${esc(h.owner||"unowned")}, ${Math.max(0,-daysUntil(h.raisedOn))}d)</i></li>`).join("")}</ul>`:""}
      </div>`);});
  }
  if(opts.decisions&&d.decisions.length)
    H.push(`<h3>Needs a decision</h3><ul>${d.decisions.map(({t,h})=>`<li>${esc(t.ticketId||"")} — ${esc(h.text||"awaiting decision")}
      <i>(${esc(h.owner||"unowned")}, ${Math.max(0,-daysUntil(h.raisedOn))}d)</i></li>`).join("")}</ul>`);
  if(opts.effort&&d.vendorEffort.length)
    H.push(`<h3>Vendor effort &amp; capacity</h3>`+d.vendorEffort.map(v=>`<div class="bblock"><h4>${esc(v.team.name)}${v.team.vendorName?` <span class="code">${esc(v.team.vendorName)}</span>`:""} — ${quarterLabel(v.q)}</h4>
      <p class="nums">${v.r.contracted!=null?v.r.contracted+"h contracted":"no contract set"} · ${v.r.approved}h approved · ${v.r.pending}h pending${v.r.remaining!=null?` · ${v.r.remaining}h remaining`:""}</p>
      ${v.sig&&v.sig.dir!=="hold"?`<p class="warn">Forecast ${quarterLabel(v.sig.nq)}: ${v.sig.fc}h vs ${v.sig.cap}h — ${v.sig.dir==="up"?"negotiate ~"+Math.abs(v.sig.pct)+"% more":"could reduce ~"+Math.abs(v.sig.pct)+"%"}</p>`:""}
      ${v.pendAppr?`<p class="nums">${v.pendAppr} approval(s) awaiting sign-off</p>`:""}</div>`).join(""));
  if(opts.taken&&d.taken.length)
    H.push(`<h3>Decisions taken</h3><ul>${d.taken.map(x=>{const tk=x.ticketId?ticketByRef(x.ticketId):null;const ep=x.epicId?epicById(x.epicId):null;
      return `<li><b>${fmtDate(x.date)}</b> — ${esc(x.text)}${x.by?` <i>(${esc(x.by)})</i>`:""}${tk?` <i>[${esc(tk.ticketId||"ticket")}]</i>`:""}${ep?` <i>[${esc(ep.name)}]</i>`:""}</li>`;}).join("")}</ul>`);
  if(opts.landing&&d.landing.length)
    H.push(`<h3>Landing soon (next 14 days)</h3><ul>${d.landing.map(x=>
      `<li><b>${fmtDate(x.eta)}</b> — ${esc(x.t.ticketId||"")} ${esc(x.t.title)} <i>${x.late?"— already late":x.slips>=2?"— slipped "+x.slips+"×, treat with caution":x.slips===1?"— slipped once":"— held so far"}</i></li>`).join("")}</ul>`);
  if(opts.roll&&d.rolls.length){
    H.push(`<h3>Their own numbers</h3><p class="nums">As read out by each team — their figures, not a measurement.</p>`);
    d.rolls.forEach(x=>H.push(`<div class="bblock"><h4>${esc(x.tm.name)} <i>as at ${fmtDate(x.cur.date)}</i></h4>
      <p class="nums">${esc(x.cur.demands.counts.map(c=>c.n+" "+c.status.toLowerCase()).join(" · ")||"no demand figures")} — <b>${rollTotal(x.cur.demands)}</b> in total${
        rollTotal(x.cur.incidents)?" · "+rollTotal(x.cur.incidents)+" incidents":""}</p>
      ${x.prev?`<p class="nums">Since ${fmtDate(x.prev.date)}: ${x.deltas.length?esc(x.deltas.map(y=>(y.d>0?"+":"")+y.d+" "+y.status.toLowerCase()).join(", ")):"no change in any status"}</p>`:""}
      ${x.bad.map(b3=>`<p class="nums"><b>${fmtDate(b3.date)} did not reconcile:</b> ${b3.prevTotal} − ${b3.closed} closed + ${b3.added} new = ${b3.expected}, but ${b3.actual} was read out.</p>`).join("")}
    </div>`));
  }
  if(opts.notes&&d.notes.length)
    H.push(`<h3>Incidents raised in calls</h3><p class="nums">Never opened as demands. Listed only where they recur or were closed without an explanation.</p>
      <ul>${d.notes.map(m=>`<li><b>${esc(m.title||"(unnamed)")}</b>${m.area?` <i>(${esc(m.area)})</i>`:""} — ${fmtDate(m.mentionedOn)}${
        m.recurring?" <i>— recurring</i>":""}${m.status==="unexplained"?" <i>— closed without an explanation</i>":""}${
        m.what?`<br>${esc(m.what)}`:""}</li>`).join("")}</ul>`);
  if(opts.teams&&d.byTeam.length){
    H.push(`<h3>By team</h3>`);
    d.byTeam.forEach(({tm,open,closed,boss})=>{
      H.push(`<div class="bblock"><h4>${esc(tm.name)}</h4>
        <p class="nums">${open.length} open · ${closed.length} closed this period</p>
        ${boss.length||open.some(t=>openHurdles(t).length)?`<ul>
          ${boss.map(t=>`<li><b>${esc(t.ticketId||"")}</b> ${esc(t.title)}${t.bossNote?` — ${esc(t.bossNote)}`:""}</li>`).join("")}
          ${open.filter(t=>!t.bossRelevant&&openHurdles(t).length).map(t=>`<li>${esc(t.ticketId||"")} ${esc(t.title)} — blocked <i>(${esc(openHurdles(t)[0].owner||"unowned")})</i></li>`).join("")}
        </ul>`:""}</div>`);});
  }
  if(opts.risks&&(d.register.length||d.risks.length))
    H.push(`<h3>Risks</h3>`+(d.register.length?`<ul>${d.register.map(r=>
      `<li><b>${RISK_SEV[r.severity].label}</b> — ${esc(r.title)}${r.owner?` <i>(${esc(r.owner)})</i>`:""}${r.mitigation?`<br><i>Mitigation: ${esc(r.mitigation)}</i>`:""}</li>`).join("")}</ul>`:"")
      +`<ul>${d.risks.map(t=>{const lp=latestPromise(t);
      return `<li>${esc(t.ticketId||"")} ${esc(t.title)} — ${slipCount(t)?slipCount(t)+"× slipped":"ETA missed"}${lp&&lp.eta?`, now ${fmtDate(lp.eta)}`:""}</li>`;}).join("")}</ul>`);
  if(opts.closed&&d.closedAll.length)
    H.push(`<h3>Closed this period</h3><ul>${d.closedAll.map(t=>`<li>${esc(t.ticketId||"")} ${esc(t.title)} <i>(${esc(teamOf(t.team).name)}${t.actHours?", "+esc(t.actHours)+"h":""})</i></li>`).join("")}</ul>`);
  if(opts.obs&&d.obs.length)
    H.push(`<h3>People notes</h3><ul>${d.obs.map(({p,o})=>`<li><b>${esc(p.name)}</b> <i>(${fmtDate(o.date)}, ${OBS_KINDS[o.kind].label.toLowerCase()})</i>: ${esc(o.text)}</li>`).join("")}</ul>`);
  return H.join("");
}
function openBossBrief(){
  const S=state.settings;
  let since=S.lastBriefOn||addDays(-7);
  let opts={epics:true,effort:true,decisions:true,taken:true,landing:true,teams:true,roll:true,notes:true,risks:true,closed:true,obs:false};
  const root=document.getElementById("modalRoot");
  const draw=()=>{
    const d=briefData(since);
    const lockedOut=state.people.flatMap(p=>p.observations.filter(o=>!o.includeInBrief)).length;
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:860px">
      <h2>👔 Boss brief</h2>
      <div class="row" style="align-items:flex-end;margin-bottom:12px;flex-wrap:wrap">
        <div class="field" style="margin:0;flex:0 0 160px"><label>Covering since</label><input type="date" id="bb-since" value="${esc(since)}"></div>
        <div style="flex:0 0 auto;display:flex;gap:6px;align-items:flex-end;padding-bottom:1px">
          <button class="sm" data-per="7">7d</button><button class="sm" data-per="14">14d</button>
          <button class="sm" data-per="30">30d</button><button class="sm" data-per="all">All</button></div>
        <div style="flex:1"></div>
      </div>
      <div class="chiprow" style="margin-bottom:12px">
        ${[["epics","Programmes"],["effort","Vendor effort"],["decisions","Needs deciding"],["taken","Decisions taken"],["landing","Landing soon"],["roll","Their numbers"],["notes","Call incidents"],["teams","By team"],["risks","Risks"],["closed","Closed"],["obs","People notes"]]
          .map(([k,l])=>`<span class="chip ${opts[k]?"on":""}" data-opt="${k}" style="${opts[k]?"border-color:var(--accent);color:var(--txt)":"opacity:.55"}">${opts[k]?"✓":"○"} ${l}</span>`).join("")}
      </div>
      ${opts.obs?`<div class="banner" style="margin-bottom:12px">🔓 <b>People notes are included.</b> ${d.obs.length} unlocked observation${d.obs.length===1?"":"s"} will appear${lockedOut?` · ${lockedOut} stay${lockedOut===1?"s":""} locked out`:""}.</div>`
        :(lockedOut?`<p class="faint" style="font-size:11.5px;margin:-4px 0 12px">🔒 ${lockedOut} observation${lockedOut===1?"":"s"} held back — People notes is off, and locked observations never export even when it's on.</p>`:"")}
      <div class="specpaper"><div class="briefdoc" id="bb-doc">${briefHtml(d,opts)}</div></div>
      <div class="modal-foot">
        <button id="bb-x" class="ghost">Close</button>
        <button id="bb-md">📋 Copy Markdown</button>
        <button id="bb-dl">⬇ .md</button>
        <button id="bb-print" class="primary">🖨 Print / PDF</button></div>
    </div></div>`;
    root.querySelector("#bb-since").onchange=e=>{since=e.target.value;draw();};
    root.querySelectorAll("[data-per]").forEach(b=>b.onclick=()=>{
      since=b.dataset.per==="all"?"1970-01-01":addDays(-(+b.dataset.per));draw();});
    root.querySelectorAll("[data-opt]").forEach(c=>c.onclick=()=>{opts[c.dataset.opt]=!opts[c.dataset.opt];draw();});
    root.querySelector("#bb-x").onclick=()=>{root.innerHTML="";};
    root.querySelector("#bb-md").onclick=()=>{
      const md=briefMarkdown(d,opts);
      navigator.clipboard.writeText(md).then(()=>toast("Markdown copied")).catch(()=>toast("Copy blocked — use ⬇ .md",true));
      S.lastBriefOn=todayStr();markDirty();};
    root.querySelector("#bb-dl").onclick=()=>{
      const b=new Blob([briefMarkdown(d,opts)],{type:"text/markdown"});
      const a=document.createElement("a");a.href=URL.createObjectURL(b);
      a.download="status-brief-"+todayStr()+".md";a.click();URL.revokeObjectURL(a.href);
      S.lastBriefOn=todayStr();markDirty();toast("Downloaded");};
    root.querySelector("#bb-print").onclick=()=>{
      const pa=document.getElementById("printArea");
      pa.className="briefdoc";pa.innerHTML=briefHtml(d,opts);
      S.lastBriefOn=todayStr();markDirty();
      setTimeout(()=>window.print(),60);};
  };
  draw();
}

