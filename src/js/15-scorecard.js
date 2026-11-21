/* ===================== QUARTERLY VENDOR SCORECARD =====================
   The page for the quarterly contract / governance call. Every number here is
   already recorded — hours, ETAs, the performance log, the roll-call, incident notes,
   open actions — but spread over five screens. This is one team's quarter on one
   page, set against the quarter before, so the conversation is about the trend.
   Deliberately NOT included: incident narratives and his inferences (those live in
   the evidence pack), and anything from people's observations. */
function scoreData(team,q){
  const r=quarterRange(q),today=todayStr(),asOf=r.end<today?r.end:today;
  const tks=state.tickets.filter(t=>t.team===team);
  const closed=tks.filter(t=>isClosed(t)&&inRange(t.closedDate,r));
  const cyc=closed.map(cycleDays).filter(x=>x!==null);
  const etas=etaOutcomes(tks,r);
  const met=etas.filter(x=>x.res==="met"),broken=etas.filter(x=>x.res==="broken");
  const inc=state.incidents.filter(x=>x.team===team&&inRange(x.date,r)).sort((a,b)=>a.date<b.date?-1:1);
  const modes={};inc.forEach(x=>x.kinds.forEach(k=>{modes[k]=(modes[k]||0)+1;}));
  /* the balance check needs the call BEFORE each one, which may sit in the previous
     quarter — so walk the whole recorded list, judging only calls inside this one */
  const rcAll=rollRecorded(team),rcIn=[],rcBad=[];let rcCheck=0;
  rcAll.forEach((x,i)=>{if(!inRange(x.date,r))return;rcIn.push(x);if(!i)return;
    const b=rollBalance(x,rcAll[i-1],"demands");if(!b)return;rcCheck++;
    if(b.gap!==0)rcBad.push(Object.assign({date:x.date},b));});
  const notes=state.mentions.filter(m=>m.team===team&&inRange(m.mentionedOn,r));
  const acts=openActionsAll().filter(x=>x.owner.team===team);
  const isMine=a=>/^(me|myself|i)$/i.test(String(a.owner||"").trim());
  return {team:teamOf(team),q,r,asOf,vendor:isVendorTeam(team),
    hours:quarterRollup(team,q),byDemand:effortByDemand(team,q),
    nextFc:forecastFor(team,shiftQuarter(q,1)),nextCap:capacityFor(team,shiftQuarter(q,1)),
    delivery:{closed,raised:tks.filter(t=>inRange(raisedOn(t),r)),
      openAtEnd:tks.filter(t=>raisedOn(t)<=asOf&&!(isClosed(t)&&t.closedDate<=asOf)),
      median:cyc.length?medianOf(cyc):null},
    etas:{list:etas,met,broken,due:met.length+broken.length,
      rate:(met.length+broken.length)?Math.round(met.length/(met.length+broken.length)*100):null},
    conduct:{list:inc,days:inc.reduce((a,x)=>a+num(x.costDays),0),burned:inc.reduce((a,x)=>a+num(x.etasBurned),0),
      escalated:inc.filter(x=>x.escalated).length,customer:inc.filter(x=>x.customerVisible).length,
      modes:Object.entries(modes).sort((a,b)=>b[1]-a[1])},
    roll:{list:rcIn,bad:rcBad,checkable:rcCheck},
    notes:{list:notes,explained:notes.filter(m=>String(m.what||"").trim()).length,
      unexplained:notes.filter(m=>m.status==="unexplained"),waiting:notes.filter(mentionNeedsAnswer),
      recurring:notes.filter(m=>m.recurring)},
    approvals:state.approvals.filter(a=>a.team===team&&inRange(a.requestedOn,r)),
    actions:{theirs:acts.filter(x=>!isMine(x.action)),mine:acts.filter(x=>isMine(x.action))}};
}
/* the headline row, each figure against the previous quarter. `better` says which
   direction is good news, so the change can be read at a glance — hours have no
   better direction, they are simply what was used. */
function scoreKpis(D){
  const c=D.cur,p=D.prev,pq=quarterLabel(p.q).split(" ")[0];
  const k=(l,v,cv,pv,better,unit)=>{
    let d="",cls="";
    if(cv!=null&&pv!=null){const x=cv-pv;
      d=x===0?"same as "+pq:(x>0?"▲ ":"▼ ")+Math.abs(x)+(unit||"")+" vs "+pq;
      if(x&&better)cls=(x>0)===(better==="up")?"good":"bad";}
    else if(pv==null&&cv!=null)d="nothing to compare in "+pq;
    return {l,v,d,cls};};
  const out=[];
  if(c.vendor)out.push(k(c.hours.contracted!=null?"hours used of "+c.hours.contracted+"h contracted":"hours used (no contract set)",
    c.hours.total+"h",c.hours.total,p.hours.total,null,"h"));
  out.push(k("demands delivered",String(c.delivery.closed.length),c.delivery.closed.length,p.delivery.closed.length,"up"));
  out.push(k(c.etas.due?"ETAs met ("+c.etas.met.length+" of "+c.etas.due+")":"ETAs met — none fell due",
    c.etas.rate===null?"—":c.etas.rate+"%",c.etas.rate,p.etas.rate,"up"," pts"));
  out.push(k("failures logged",String(c.conduct.list.length),c.conduct.list.length,p.conduct.list.length,"down"));
  out.push(k("days lost to failures",String(c.conduct.days),c.conduct.days,p.conduct.days,"down","d"));
  return out;
}
function scoreHtml(D,o){
  const d=D.cur,H=[];
  const empty=t=>`<p class="dnone">${esc(t)}</p>`;
  H.push(`<h1>Quarterly scorecard — ${esc(d.team.name)}</h1>
    <div class="meta">${d.team.vendorName?esc(d.team.vendorName)+" · ":""}${quarterLabel(d.q)}, ${fmtDate(d.r.start)} – ${fmtDate(d.r.end)}${
      d.asOf<d.r.end?" · <b>quarter in progress</b>, figures to "+fmtDate(d.asOf):""} · compiled ${fmtDate(todayStr())}</div>`);
  H.push(`<div class="kpis">${scoreKpis(D).map(x=>`<div class="kp"><b>${esc(x.v)}</b><span>${esc(x.l)}</span>${x.d?`<em class="${x.cls}">${esc(x.d)}</em>`:""}</div>`).join("")}</div>`);
  if(o.hours){H.push(`<h3>Hours against contract</h3>`);
    if(!d.vendor)H.push(empty("Not an outsourced team — no hours are tracked for it."));
    else{const h=d.hours;
      H.push(`<p class="nums">${h.contracted!=null?`<b>${h.contracted}h</b> contracted · `:"No contract recorded for this quarter · "}<b>${h.approved}h</b> approved · <b>${h.pending}h</b> awaiting approval${
        h.contracted!=null?` · ${h.total>h.contracted?`<b>${h.total-h.contracted}h over contract</b>`:`${h.contracted-h.total}h unused`}`:""}</p>`);
      if(d.nextFc)H.push(`<p class="nums">Their forecast for ${quarterLabel(shiftQuarter(d.q,1))}: <b>${d.nextFc.hours}h</b>${d.nextCap!=null?` against ${d.nextCap}h contracted`:""}.</p>`);
      H.push(d.byDemand.length?`<table class="dt"><thead><tr><th>Demand</th><th class="n">Hours</th><th class="n">Approved</th><th class="n">Pending</th></tr></thead><tbody>${
        d.byDemand.slice(0,10).map(x=>{const t=x.ticketId?ticketByRef(x.ticketId):null;
          return `<tr><td>${t?`<b>${esc(t.ticketId||"—")}</b> ${esc(t.title)}`:"<i>not tied to a demand</i>"}</td><td class="n">${x.hours}h</td><td class="n">${x.approved}h</td><td class="n">${x.pending}h</td></tr>`;}).join("")}</tbody></table>${
        d.byDemand.length>10?`<p class="nums">+ ${d.byDemand.length-10} smaller lines.</p>`:""}`:empty("No hours logged this quarter."));}}
  if(o.delivery){const v=d.delivery;H.push(`<h3>Delivery</h3>
    <p class="nums"><b>${v.raised.length}</b> raised · <b>${v.closed.length}</b> delivered · <b>${v.openAtEnd.length}</b> open at ${fmtDate(d.asOf)}${
      v.median!==null?` · median <b>${v.median} days</b> from raised to closed`:""}</p>`);
    H.push(v.closed.length?`<ul>${v.closed.map(t=>`<li><b>${esc(t.ticketId||"—")}</b> ${esc(t.title)} <i>— closed ${fmtDate(t.closedDate)}${cycleDays(t)!==null?", "+cycleDays(t)+" days":""}</i></li>`).join("")}</ul>`:empty("Nothing delivered this quarter."));}
  if(o.etas){const e=d.etas;H.push(`<h3>Commitments</h3>`);
    H.push(e.due?`<p class="nums">Of <b>${e.due}</b> ETA${e.due===1?"":"s"} that fell due, <b>${e.met.length}</b> ${e.met.length===1?"was":"were"} met and <b>${e.broken.length}</b> broken.</p>`:empty("No committed dates fell due this quarter."));
    if(e.broken.length)H.push(`<ul>${e.broken.map(x=>`<li><b>${esc(x.t.ticketId||"—")}</b> ${esc(x.t.title)} — due ${fmtDate(x.p.eta)} <i>(given ${fmtDate(x.p.givenOn)}; ${esc(x.how)})</i></li>`).join("")}</ul>`);}
  if(o.conduct){const c=d.conduct;H.push(`<h3>Performance log</h3>`);
    if(!c.list.length)H.push(empty("No failures logged this quarter."));
    else{H.push(`<p class="nums"><b>${c.list.length}</b> failure${c.list.length===1?"":"s"} · <b>${c.days}</b> days lost · <b>${c.burned}</b> ETAs burned · <b>${c.escalated}</b> needed escalation · <b>${c.customer}</b> reached the end user</p>`);
      if(c.modes.length)H.push(`<p class="nums">Most frequent: ${c.modes.slice(0,5).map(([k2,n])=>esc(FAIL_KINDS[k2].label)+" ×"+n).join(" · ")}</p>`);
      H.push(`<ul>${c.list.map(x=>`<li>${fmtDate(x.date)} — ${esc(x.title||"(untitled)")}${x.kinds.length?` <i>(${esc(x.kinds.map(k2=>FAIL_KINDS[k2].label).join(", "))})</i>`:""}</li>`).join("")}</ul>
        <p class="nums"><i>Narratives and evidence are in the separate evidence pack.</i></p>`);}}
  if(o.roll){const rc=d.roll;H.push(`<h3>Their roll-call figures</h3>`);
    if(!rc.list.length)H.push(empty("No roll-calls recorded this quarter."));
    else{const f=rc.list[0],l=rc.list[rc.list.length-1];
      H.push(`<p class="nums"><b>${rc.list.length}</b> recorded · their total went from <b>${rollTotal(f.demands)}</b> (${fmtDate(f.date)}) to <b>${rollTotal(l.demands)}</b> (${fmtDate(l.date)}) · <b>${rc.checkable}</b> could be checked, <b>${rc.bad.length}</b> didn't add up</p>`);
      if(rc.bad.length)H.push(`<ul>${rc.bad.map(b=>`<li>${fmtDate(b.date)} — ${b.prevTotal} − ${b.closed} closed + ${b.added} new = ${b.expected}, but they read out ${b.actual}</li>`).join("")}</ul>`);
      if(!rc.checkable)H.push(`<p class="nums"><i>None could be checked — that needs both "closed since" and "new since" on the call.</i></p>`);}}
  if(o.notes){const n=d.notes;H.push(`<h3>Incidents raised in calls</h3>`);
    if(!n.list.length)H.push(empty("None mentioned this quarter."));
    else{H.push(`<p class="nums"><b>${n.list.length}</b> mentioned · <b>${n.explained}</b> with a cause on record · <b>${n.unexplained.length}</b> closed without an explanation · <b>${n.waiting.length}</b> still awaiting one · <b>${n.recurring.length}</b> recurring</p>`);
      const show=[...new Set(n.unexplained.concat(n.recurring))];
      if(show.length)H.push(`<ul>${show.map(m=>`<li>${fmtDate(m.mentionedOn)} — ${esc(m.title||"(unnamed)")}${m.area?` <i>(${esc(m.area)})</i>`:""}${m.status==="unexplained"?" <i>— never explained</i>":""}${m.recurring?" <i>— recurring</i>":""}</li>`).join("")}</ul>`);}}
  if(o.actions){const a=d.actions;H.push(`<h3>Open commitments from calls — as at ${fmtDate(todayStr())}</h3>`);
    const row=x=>{const late=x.action.due&&x.action.due<todayStr();
      return `<li>${esc(x.action.text||"(untitled)")} <i>— ${esc(x.action.owner||"unassigned")}${x.action.due?`, due ${fmtDate(x.action.due)}${late?" (overdue)":""}`:""}; from ${esc(x.owner.title||"a call")}, ${fmtDate(x.owner.date)}</i></li>`;};
    if(!a.theirs.length&&!a.mine.length)H.push(empty("Nothing outstanding."));
    if(a.theirs.length)H.push(`<p class="nums"><b>Owed by them</b></p><ul>${a.theirs.map(row).join("")}</ul>`);
    if(a.mine.length)H.push(`<p class="nums"><b>Owed by me</b></p><ul>${a.mine.map(row).join("")}</ul>`);}
  if(o.approvals){H.push(`<h3>Approvals</h3>`);
    H.push(d.approvals.length?`<ul>${d.approvals.map(a=>{const t=a.ticketId?ticketByRef(a.ticketId):null;
      return `<li>${fmtDate(a.requestedOn)} — ${esc(APPROVAL_KINDS[a.kind].label)}: ${esc(a.title||(t?t.title:"(untitled)"))} <i>— ${a.status==="approved"?"approved "+fmtDate(a.decidedOn):esc(a.status)}</i></li>`;}).join("")}</ul>`:empty("No approval requests this quarter."));}
  return H.join("");
}
function scoreMarkdown(D,o){
  const d=D.cur,L=[],bl=()=>L.push("");
  L.push("# Quarterly scorecard — "+d.team.name);bl();
  L.push("_"+(d.team.vendorName?d.team.vendorName+" · ":"")+quarterLabel(d.q)+", "+fmtDate(d.r.start)+" – "+fmtDate(d.r.end)+
    (d.asOf<d.r.end?" · quarter in progress, figures to "+fmtDate(d.asOf):"")+" · compiled "+fmtDate(todayStr())+"_");bl();
  scoreKpis(D).forEach(x=>L.push("- **"+x.v+"** "+x.l+(x.d?" _("+x.d+")_":"")));bl();
  if(o.hours){L.push("## Hours against contract");bl();
    if(!d.vendor)L.push("_Not an outsourced team — no hours are tracked for it._");
    else{const h=d.hours;
      L.push((h.contracted!=null?h.contracted+"h contracted · ":"No contract recorded · ")+h.approved+"h approved · "+h.pending+"h awaiting approval"+
        (h.contracted!=null?" · "+(h.total>h.contracted?(h.total-h.contracted)+"h over contract":(h.contracted-h.total)+"h unused"):""));
      if(d.nextFc)L.push("","Their forecast for "+quarterLabel(shiftQuarter(d.q,1))+": "+d.nextFc.hours+"h"+(d.nextCap!=null?" against "+d.nextCap+"h contracted":"")+".");
      if(d.byDemand.length){bl();L.push("| Demand | Hours | Approved | Pending |","|---|--:|--:|--:|");
        d.byDemand.slice(0,10).forEach(x=>{const t=x.ticketId?ticketByRef(x.ticketId):null;
          L.push("| "+(t?(t.ticketId||"—")+" "+t.title:"not tied to a demand").replace(/\|/g,"/")+" | "+x.hours+"h | "+x.approved+"h | "+x.pending+"h |");});}}
    bl();}
  if(o.delivery){const v=d.delivery;L.push("## Delivery");bl();
    L.push(v.raised.length+" raised · "+v.closed.length+" delivered · "+v.openAtEnd.length+" open at "+fmtDate(d.asOf)+
      (v.median!==null?" · median "+v.median+" days from raised to closed":""));bl();
    v.closed.forEach(t=>L.push("- **"+(t.ticketId||"—")+"** "+t.title+" — closed "+fmtDate(t.closedDate)));
    if(v.closed.length)bl();}
  if(o.etas){const e=d.etas;L.push("## Commitments");bl();
    L.push(e.due?"Of "+e.due+" ETA"+(e.due===1?"":"s")+" that fell due, "+e.met.length+" met and "+e.broken.length+" broken.":"_No committed dates fell due this quarter._");bl();
    e.broken.forEach(x=>L.push("- **"+(x.t.ticketId||"—")+"** "+x.t.title+" — due "+fmtDate(x.p.eta)+" (given "+fmtDate(x.p.givenOn)+"; "+x.how+")"));
    if(e.broken.length)bl();}
  if(o.conduct){const c=d.conduct;L.push("## Performance log");bl();
    if(!c.list.length)L.push("_No failures logged this quarter._");
    else{L.push(c.list.length+" failures · "+c.days+" days lost · "+c.burned+" ETAs burned · "+c.escalated+" needed escalation · "+c.customer+" reached the end user");
      if(c.modes.length)L.push("","Most frequent: "+c.modes.slice(0,5).map(([k2,n])=>FAIL_KINDS[k2].label+" ×"+n).join(" · "));
      bl();c.list.forEach(x=>L.push("- "+fmtDate(x.date)+" — "+(x.title||"(untitled)")+(x.kinds.length?" ("+x.kinds.map(k2=>FAIL_KINDS[k2].label).join(", ")+")":"")));
      bl();L.push("_Narratives and evidence are in the separate evidence pack._");}
    bl();}
  if(o.roll){const rc=d.roll;L.push("## Their roll-call figures");bl();
    if(!rc.list.length)L.push("_No roll-calls recorded this quarter._");
    else{const f=rc.list[0],l=rc.list[rc.list.length-1];
      L.push(rc.list.length+" recorded · their total went from "+rollTotal(f.demands)+" ("+fmtDate(f.date)+") to "+rollTotal(l.demands)+" ("+fmtDate(l.date)+") · "+
        rc.checkable+" could be checked, "+rc.bad.length+" didn't add up");
      rc.bad.forEach(b=>L.push("- "+fmtDate(b.date)+" — "+b.prevTotal+" - "+b.closed+" closed + "+b.added+" new = "+b.expected+", but they read out "+b.actual));}
    bl();}
  if(o.notes){const n=d.notes;L.push("## Incidents raised in calls");bl();
    if(!n.list.length)L.push("_None mentioned this quarter._");
    else{L.push(n.list.length+" mentioned · "+n.explained+" with a cause on record · "+n.unexplained.length+" closed without an explanation · "+
        n.waiting.length+" still awaiting one · "+n.recurring.length+" recurring");
      [...new Set(n.unexplained.concat(n.recurring))].forEach(m=>L.push("- "+fmtDate(m.mentionedOn)+" — "+(m.title||"(unnamed)")+
        (m.status==="unexplained"?" — never explained":"")+(m.recurring?" — recurring":"")));}
    bl();}
  if(o.actions){const a=d.actions;L.push("## Open commitments from calls — as at "+fmtDate(todayStr()));bl();
    const row=x=>"- "+(x.action.text||"(untitled)")+" — "+(x.action.owner||"unassigned")+
      (x.action.due?", due "+fmtDate(x.action.due)+(x.action.due<todayStr()?" (overdue)":""):"")+"; from "+(x.owner.title||"a call")+", "+fmtDate(x.owner.date);
    if(!a.theirs.length&&!a.mine.length)L.push("_Nothing outstanding._");
    if(a.theirs.length){L.push("**Owed by them**");bl();a.theirs.forEach(x=>L.push(row(x)));bl();}
    if(a.mine.length){L.push("**Owed by me**");bl();a.mine.forEach(x=>L.push(row(x)));}
    bl();}
  if(o.approvals){L.push("## Approvals");bl();
    if(!d.approvals.length)L.push("_No approval requests this quarter._");
    d.approvals.forEach(a=>{const t=a.ticketId?ticketByRef(a.ticketId):null;
      L.push("- "+fmtDate(a.requestedOn)+" — "+APPROVAL_KINDS[a.kind].label+": "+(a.title||(t?t.title:"(untitled)"))+" — "+(a.status==="approved"?"approved "+fmtDate(a.decidedOn):a.status));});
    bl();}
  return L.join("\n");
}
function openScorecard(team,q){
  team=team||(vendorTeams()[0]||state.settings.teams[0]).id;
  q=q||curQuarter();
  const opts={hours:true,delivery:true,etas:true,conduct:true,roll:true,notes:true,actions:true,approvals:true};
  openDocModal({
    title:"📋 Quarterly scorecard",opts,
    chips:[["hours","Hours"],["delivery","Delivery"],["etas","Commitments"],["conduct","Performance log"],
      ["roll","Roll-call"],["notes","Call incidents"],["actions","Open commitments"],["approvals","Approvals"]],
    note:"For the quarterly contract or governance call. Every figure is set against the previous quarter. "+
      "It carries counts and titles from the performance log but never the narratives or your inferences — those stay in the evidence pack. "+
      "Switch sections off before sharing it with the vendor if you'd rather.",
    build:()=>({cur:scoreData(team,q),prev:scoreData(team,shiftQuarter(q,-1))}),
    controls:()=>`<div class="field" style="margin:0;flex:0 0 200px"><label>Team</label>
        <select id="sc-team">${state.settings.teams.map(t=>`<option value="${esc(t.id)}" ${t.id===team?"selected":""}>${esc(t.name)}${t.outsourced?"":" (in-house)"}</option>`).join("")}</select></div>
      <div class="field" style="margin:0;flex:0 0 auto"><label>Quarter</label>
        <div class="qnav" style="margin:0;justify-content:flex-start"><button class="sm" id="sc-prev">◀</button><b>${quarterLabel(q)}</b><button class="sm" id="sc-next" ${q>=curQuarter()?"disabled":""}>▶</button></div></div>`,
    wire:(root,draw)=>{
      root.querySelector("#sc-team").onchange=e=>{team=e.target.value;draw();};
      root.querySelector("#sc-prev").onclick=()=>{q=shiftQuarter(q,-1);draw();};
      root.querySelector("#sc-next").onclick=()=>{if(q<curQuarter()){q=shiftQuarter(q,1);draw();}};},
    html:scoreHtml,md:scoreMarkdown,
    filename:()=>"scorecard-"+teamOf(team).name.toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+q+".md"});
}

