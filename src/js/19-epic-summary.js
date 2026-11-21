/* ===================== EPIC STEERING SUMMARY =====================
   One epic on one page, for the steering call about it (LUCA's is monthly). The Boss
   Brief covers every epic in a few lines each; a steering group needs the one epic in
   depth: the asks first, then what moved since they last heard, what's in the way,
   what lands next, the risks and the decisions on record. */
function epicSummaryData(e,since){
  const s=epicSignals(e),T=s.ts,today=todayStr(),tset=new Set(T.map(t=>t.id));
  const flat=(f)=>T.flatMap(f);
  const changes={
    closed:T.filter(t=>isClosed(t)&&t.closedDate>=since),
    added:T.filter(t=>raisedOn(t)>=since),
    etaMoves:flat(t=>{const ps=promisesInOrder(t);
      return ps.map((p,i)=>({t,p,prev:ps[i-1]})).filter(x=>x.prev&&x.p.givenOn>=since&&x.p.eta&&x.prev.eta&&x.p.eta!==x.prev.eta);}),
    gates:flat(t=>t.gates?t.gates.steps.filter(g=>g.done&&g.doneOn>=since).map(g=>({t,g})):[]),
    subtasks:flat(t=>t.subtasks.filter(x=>x.done&&x.doneOn>=since).map(x=>({t,x}))),
    raised:flat(t=>t.hurdles.filter(h=>h.raisedOn>=since).map(h=>({t,h}))),
    cleared:flat(t=>t.hurdles.filter(h=>h.resolvedOn&&h.resolvedOn>=since).map(h=>({t,h})))};
  changes.any=Object.values(changes).some(a=>a.length);
  const blockers=s.open.flatMap(t=>openHurdles(t).map(h=>({t,h}))).sort((a,b)=>a.h.raisedOn<b.h.raisedOn?-1:1);
  const horizon=addDays(30);
  const upcoming=s.open.map(t=>{const lp=latestPromise(t),eta=(lp&&lp.eta)||t.dueDate;
      return eta?{t,eta,late:eta<today,slips:slipCount(t),fromEta:!!(lp&&lp.eta)}:null;})
    .filter(x=>x&&x.eta<=horizon).sort((a,b)=>a.eta<b.eta?-1:1);
  const decisions=state.decisions.filter(x=>x.epicId===e.id||(x.ticketId&&tset.has(x.ticketId)))
    .sort((a,b)=>a.date<b.date?1:-1);
  const actions=meetingsForEpic(e.id).flatMap(m=>m.actions.filter(a=>!a.done).map(a=>({m,a})));
  const byTeam={};T.forEach(t=>{(byTeam[t.team]=byTeam[t.team]||[]).push(t);});
  Object.values(byTeam).forEach(l=>l.sort((a,b)=>(isOpen(b)?1:0)-(isOpen(a)?1:0)||(a.ticketId||"").localeCompare(b.ticketId||"")));
  return {e,s,since,today,changes,blockers,asks:blockers.filter(x=>x.h.kind==="decision"),
    deps:s.open.flatMap(t=>openBlockersOf(t).map(b=>({t,b,cross:b.team!==t.team}))),
    upcoming,risks:risksForEpic(e.id).filter(r=>r.status!=="closed").sort((a,b)=>sevRank(a)-sevRank(b)),
    decisions,decisionsSince:decisions.filter(x=>x.date>=since),actions,byTeam,
    dis:healthDisagrees(e),stale:headlineStale(e),
    toTarget:e.targetDate?daysUntil(e.targetDate):null};
}
/* where "what changed" starts by default: the last exported summary, else the last
   epic-review meeting, else a month back */
function epicSummarySince(e){
  if(e.summaryOn)return e.summaryOn;
  const m=meetingsForEpic(e.id).map(x=>x.date).sort().pop();
  return m||addDays(-30);
}
function sinceLabel(d){return d==="1970-01-01"?"the beginning":fmtDate(d);}
function blockerLine(x){return (x.t.ticketId||"—")+" — "+(x.h.text||HURDLE_KINDS[x.h.kind].label)+
  " ("+(x.h.owner||"unowned")+", "+Math.max(0,-daysUntil(x.h.raisedOn))+" days)";}
function upcomingNote(x){return x.late?"already late"+(x.slips?", after being pushed back "+x.slips+"×":""):x.slips>=2?"pushed back "+x.slips+"×, treat with caution":x.slips===1?"pushed back once":x.fromEta?"held so far":"due date";}
function ticketEta(t){const lp=latestPromise(t);return (lp&&lp.eta)||t.dueDate||"";}
function epicSummaryHtml(d,o){
  const e=d.e,s=d.s,H=[],c=d.changes;
  const empty=t=>`<p class="dnone">${esc(t)}</p>`;
  const tk=t=>`<b>${esc(t.ticketId||"—")}</b> ${esc(t.title||"")}`;
  H.push(`<h1>Steering summary — ${esc(e.name)}</h1>
    <div class="meta">${e.code?esc(e.code)+" · ":""}${e.owner?"owner "+esc(e.owner)+" · ":""}${e.targetDate?`target ${fmtDate(e.targetDate)} (${
      d.toTarget<0?Math.abs(d.toTarget)+" days past":d.toTarget===0?"today":"in "+d.toTarget+" days"})`:"no target date"} · as at ${fmtDate(d.today)} · changes since ${sinceLabel(d.since)}</div>`);
  H.push(`<h4><span class="hpill h-${e.health}">${EPIC_HEALTH[e.health].label}</span>${
    d.dis?` <span class="warn" style="margin:0">The tickets read <b>${EPIC_HEALTH[d.dis].label}</b></span>`:""}</h4>`);
  if(e.headline.text)H.push(`<blockquote>${esc(e.headline.text)}<div class="asat">— as at ${e.headline.on?fmtDate(e.headline.on):"undated"}${d.stale?" · more than "+HEADLINE_STALE_DAYS+" days old":""}</div></blockquote>`);
  const done=s.done,open=s.open.length;
  H.push(`<div class="kpis">${[[s.ts.length,"tickets"],[done,"done"],[open,"open"],[s.blocked.length,"blocked"],[s.missed.length,"past their ETA"],[s.overdue.length,"past due date"]]
    .map(([v,l])=>`<div class="kp"><b>${v}</b><span>${l}</span></div>`).join("")}</div>`);
  if(o.asks){H.push(`<h3>Needs a decision</h3>`);
    H.push(d.asks.length?`<ul>${d.asks.map(x=>`<li>${esc(blockerLine(x))}</li>`).join("")}</ul>`:empty("Nothing is waiting on a decision."));}
  if(o.changes){H.push(`<h3>Since ${sinceLabel(d.since)}</h3>`);
    if(!c.any)H.push(empty("No recorded change on this epic since then."));
    else{const li=[];
      c.closed.forEach(t=>li.push(`<li>✓ Delivered ${tk(t)} <i>— ${fmtDate(t.closedDate)}</i></li>`));
      c.gates.forEach(x=>li.push(`<li>Passed “${esc(x.g.text)}” on ${tk(x.t)} <i>— ${fmtDate(x.g.doneOn)}</i></li>`));
      c.subtasks.forEach(x=>li.push(`<li>Finished “${esc(x.x.title)}” on ${tk(x.t)} <i>— ${fmtDate(x.x.doneOn)}</i></li>`));
      c.added.forEach(t=>li.push(`<li>New: ${tk(t)} <i>— ${esc(teamOf(t.team).name)}</i></li>`));
      c.etaMoves.forEach(x=>li.push(`<li>ETA ${x.p.eta>x.prev.eta?"pushed back":"brought forward"} on ${tk(x.t)}: ${fmtDate(x.prev.eta)} → <b>${fmtDate(x.p.eta)}</b></li>`));
      c.cleared.forEach(x=>li.push(`<li>Cleared: ${esc(HURDLE_KINDS[x.h.kind].label)} on ${tk(x.t)}${x.h.resolution?` <i>— ${esc(x.h.resolution)}</i>`:""}</li>`));
      c.raised.forEach(x=>li.push(`<li>New blocker: ${esc(x.h.text||HURDLE_KINDS[x.h.kind].label)} on ${tk(x.t)}</li>`));
      H.push(`<ul>${li.join("")}</ul>`);}}
  if(o.blockers){H.push(`<h3>Blockers &amp; dependencies</h3>`);
    const nb=d.blockers.filter(x=>x.h.kind!=="decision");
    if(!nb.length&&!d.deps.length)H.push(empty("Nothing is blocked."));
    if(nb.length)H.push(`<ul>${nb.map(x=>`<li>${esc(blockerLine(x))}</li>`).join("")}</ul>`);
    if(d.deps.length)H.push(`<ul>${d.deps.map(x=>`<li>${tk(x.t)} is waiting on <b>${esc(x.b.ticketId||"—")}</b>${x.cross?` <i>(${esc(teamOf(x.b.team).name)} — cross-team)</i>`:""}${ticketEta(x.b)?` <i>— its ETA ${fmtDate(ticketEta(x.b))}</i>`:""}</li>`).join("")}</ul>`);}
  if(o.upcoming){H.push(`<h3>Coming up — next 30 days</h3>`);
    H.push(d.upcoming.length?`<ul>${d.upcoming.map(x=>`<li><b>${fmtDate(x.eta)}</b> — ${tk(x.t)} <i>— ${esc(upcomingNote(x))}</i></li>`).join("")}</ul>`:empty("Nothing has a date in the next 30 days."));}
  if(o.risks){H.push(`<h3>Risks</h3>`);
    H.push(d.risks.length?`<ul>${d.risks.map(r=>`<li><b>${RISK_SEV[r.severity].label}</b> — ${esc(r.title)} <i>(${esc(RISK_STATUS[r.status].label)}${r.owner?", "+esc(r.owner):""})</i>${r.mitigation?`<br><i>Mitigation: ${esc(r.mitigation)}</i>`:""}</li>`).join("")}</ul>`:empty("No open risks recorded against this epic."));}
  if(o.decisions){H.push(`<h3>Decisions</h3>`);
    const list=d.decisionsSince.length?d.decisionsSince:d.decisions.slice(0,5);
    H.push(list.length?`${d.decisionsSince.length?"":`<p class="nums"><i>None since ${sinceLabel(d.since)} — the most recent on record:</i></p>`}<ul>${list.map(x=>`<li><b>${fmtDate(x.date)}</b> — ${esc(x.text)}${x.by?` <i>(${esc(x.by)})</i>`:""}</li>`).join("")}</ul>`:empty("No decisions recorded for this epic."));}
  if(o.actions){H.push(`<h3>Open actions from epic meetings</h3>`);
    H.push(d.actions.length?`<ul>${d.actions.map(x=>`<li>${esc(x.a.text||"(untitled)")} <i>— ${esc(x.a.owner||"unassigned")}${x.a.due?", due "+fmtDate(x.a.due)+(x.a.due<d.today?" (overdue)":""):""}; ${esc(x.m.title||"meeting")}, ${fmtDate(x.m.date)}</i></li>`).join("")}</ul>`:empty("Nothing outstanding."));}
  if(o.tickets){H.push(`<h3>All tickets</h3>`);
    if(!s.ts.length)H.push(empty("No tickets linked to this epic."));
    Object.entries(d.byTeam).forEach(([tm,list])=>{
      H.push(`<p class="nums"><b>${esc(teamOf(tm).name)}</b></p><table class="dt" style="table-layout:fixed"><colgroup><col style="width:38%"><col style="width:12%"><col style="width:12%"><col style="width:18%"><col style="width:20%"></colgroup><thead><tr><th>Ticket</th><th>Status</th><th>Who</th><th class="n">ETA</th><th>Note</th></tr></thead><tbody>${
        list.map(t=>{const sp=subProg(t),gn=gateNext(t),eta=ticketEta(t);
          const note=[slipCount(t)?"pushed back "+slipCount(t)+"×":"",openHurdles(t).length?"blocked":"",
            sp&&isOpen(t)?sp.done+"/"+sp.total+" steps"+(subNext(t)?" — next: "+subNext(t).title:""):"",
            gn&&isOpen(t)?"next gate: "+gn.text:""].filter(Boolean).join(" · ");
          return `<tr><td>${tk(t)}</td><td>${esc(MY_STATUS[t.myStatus].label)}</td><td>${esc(t.assignees.map(personName).join(", ")||"—")}</td>
            <td class="n">${isOpen(t)&&eta?fmtDate(eta):isClosed(t)?"closed "+fmtDate(t.closedDate):"—"}</td><td>${esc(note)}</td></tr>`;}).join("")}</tbody></table>`);});}
  return H.join("");
}
function epicSummaryMarkdown(d,o){
  const e=d.e,s=d.s,c=d.changes,L=[],bl=()=>L.push("");
  const tk=t=>"**"+(t.ticketId||"—")+"** "+(t.title||"");
  L.push("# Steering summary — "+e.name);bl();
  L.push("_"+(e.code?e.code+" · ":"")+(e.owner?"owner "+e.owner+" · ":"")+(e.targetDate?"target "+fmtDate(e.targetDate)+" ("+
    (d.toTarget<0?Math.abs(d.toTarget)+" days past":d.toTarget===0?"today":"in "+d.toTarget+" days")+")":"no target date")+
    " · as at "+fmtDate(d.today)+" · changes since "+sinceLabel(d.since)+"_");bl();
  L.push("**Health: "+EPIC_HEALTH[e.health].label+"**"+(d.dis?" — the tickets read **"+EPIC_HEALTH[d.dis].label+"**":""));bl();
  if(e.headline.text){L.push("> "+e.headline.text);L.push("> _— as at "+(e.headline.on?fmtDate(e.headline.on):"undated")+(d.stale?" · more than "+HEADLINE_STALE_DAYS+" days old":"")+"_");bl();}
  L.push(s.ts.length+" tickets · "+s.done+" done · "+s.open.length+" open · "+s.blocked.length+" blocked · "+s.missed.length+" past their ETA · "+s.overdue.length+" past due date");bl();
  const sec=(title,items,none)=>{L.push("## "+title);bl();if(items.length){items.forEach(x=>L.push("- "+x));}else L.push("_"+none+"_");bl();};
  if(o.asks)sec("Needs a decision",d.asks.map(blockerLine),"Nothing is waiting on a decision.");
  if(o.changes){const li=[];
    c.closed.forEach(t=>li.push("Delivered "+tk(t)+" — "+fmtDate(t.closedDate)));
    c.gates.forEach(x=>li.push("Passed \""+x.g.text+"\" on "+tk(x.t)+" — "+fmtDate(x.g.doneOn)));
    c.subtasks.forEach(x=>li.push("Finished \""+x.x.title+"\" on "+tk(x.t)+" — "+fmtDate(x.x.doneOn)));
    c.added.forEach(t=>li.push("New: "+tk(t)+" — "+teamOf(t.team).name));
    c.etaMoves.forEach(x=>li.push("ETA "+(x.p.eta>x.prev.eta?"pushed back":"brought forward")+" on "+tk(x.t)+": "+fmtDate(x.prev.eta)+" → **"+fmtDate(x.p.eta)+"**"));
    c.cleared.forEach(x=>li.push("Cleared: "+HURDLE_KINDS[x.h.kind].label+" on "+tk(x.t)+(x.h.resolution?" — "+x.h.resolution:"")));
    c.raised.forEach(x=>li.push("New blocker: "+(x.h.text||HURDLE_KINDS[x.h.kind].label)+" on "+tk(x.t)));
    sec("Since "+sinceLabel(d.since),li,"No recorded change on this epic since then.");}
  if(o.blockers)sec("Blockers & dependencies",
    d.blockers.filter(x=>x.h.kind!=="decision").map(blockerLine).concat(d.deps.map(x=>tk(x.t)+" is waiting on **"+(x.b.ticketId||"—")+"**"+
      (x.cross?" ("+teamOf(x.b.team).name+" — cross-team)":"")+(ticketEta(x.b)?" — its ETA "+fmtDate(ticketEta(x.b)):""))),"Nothing is blocked.");
  if(o.upcoming)sec("Coming up — next 30 days",d.upcoming.map(x=>"**"+fmtDate(x.eta)+"** — "+tk(x.t)+" — "+upcomingNote(x)),"Nothing has a date in the next 30 days.");
  if(o.risks)sec("Risks",d.risks.map(r=>"**"+RISK_SEV[r.severity].label+"** — "+r.title+" ("+RISK_STATUS[r.status].label+(r.owner?", "+r.owner:"")+")"+
    (r.mitigation?"  \n  _Mitigation: "+r.mitigation+"_":"")),"No open risks recorded against this epic.");
  if(o.decisions){const list=d.decisionsSince.length?d.decisionsSince:d.decisions.slice(0,5);
    sec("Decisions"+(d.decisionsSince.length||!list.length?"":" (none since "+sinceLabel(d.since)+" — most recent on record)"),
      list.map(x=>"**"+fmtDate(x.date)+"** — "+x.text+(x.by?" _("+x.by+")_":"")),"No decisions recorded for this epic.");}
  if(o.actions)sec("Open actions from epic meetings",d.actions.map(x=>(x.a.text||"(untitled)")+" — "+(x.a.owner||"unassigned")+
    (x.a.due?", due "+fmtDate(x.a.due)+(x.a.due<d.today?" (overdue)":""):"")+"; "+(x.m.title||"meeting")+", "+fmtDate(x.m.date)),"Nothing outstanding.");
  if(o.tickets){L.push("## All tickets");bl();
    Object.entries(d.byTeam).forEach(([tm,list])=>{L.push("**"+teamOf(tm).name+"**");bl();
      L.push("| Ticket | Status | Who | ETA |","|---|---|---|--:|");
      list.forEach(t=>{const eta=ticketEta(t);
        L.push("| "+((t.ticketId||"—")+" "+(t.title||"")).replace(/\|/g,"/")+" | "+MY_STATUS[t.myStatus].label+" | "+(t.assignees.map(personName).join(", ")||"—")+
          " | "+(isOpen(t)&&eta?fmtDate(eta):isClosed(t)?"closed "+fmtDate(t.closedDate):"—")+" |");});
      bl();});}
  return L.join("\n");
}
function openEpicSummary(e){
  let since=epicSummarySince(e);
  const opts={asks:true,changes:true,blockers:true,upcoming:true,risks:true,decisions:true,actions:true,tickets:true};
  openDocModal({
    title:"📄 Steering summary",opts,
    chips:[["asks","Needs a decision"],["changes","What changed"],["blockers","Blockers"],["upcoming","Coming up"],
      ["risks","Risks"],["decisions","Decisions"],["actions","Open actions"],["tickets","All tickets"]],
    note:"One epic in depth for its steering call. People notes are never included. "+
      (e.summaryOn?"“What changed” starts from your last exported summary ("+fmtDate(e.summaryOn)+").":"Exporting it records today's date, so the next one covers what changed since."),
    build:()=>epicSummaryData(e,since),
    controls:()=>`<div class="field" style="margin:0;flex:0 0 170px"><label>What changed since</label><input type="date" id="es-since" value="${esc(since)}"></div>
      <div style="display:flex;gap:6px;align-items:flex-end;padding-bottom:1px;flex-wrap:wrap">
        ${e.summaryOn?`<button class="sm" data-esper="last">Last summary</button>`:""}
        <button class="sm" data-esper="14">14d</button><button class="sm" data-esper="30">30d</button><button class="sm" data-esper="all">All</button></div>`,
    wire:(root,draw)=>{
      root.querySelector("#es-since").onchange=ev=>{since=ev.target.value||addDays(-30);draw();};
      root.querySelectorAll("[data-esper]").forEach(b=>b.onclick=()=>{const v=b.dataset.esper;
        since=v==="last"?e.summaryOn:v==="all"?"1970-01-01":addDays(-(+v));draw();});},
    html:epicSummaryHtml,md:epicSummaryMarkdown,
    onExport:()=>{if(e.summaryOn!==todayStr()){e.summaryOn=todayStr();touch(e);}},
    filename:()=>"steering-"+(e.code||e.name).toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+todayStr()+".md"});
}

