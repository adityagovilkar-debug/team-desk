/* ===================== PERFORMANCE LOG ===================== */
function renderPerf(){
  const side=document.getElementById("side"),det=document.getElementById("detail");
  const teams=state.settings.teams;
  const list=state.incidents
    .filter(x=>(!perfTeam||x.team===perfTeam)&&(!perfKind||x.kinds.includes(perfKind))&&(!perfSince||x.date>=perfSince))
    .sort((a,b)=>a.date<b.date?1:-1);
  const det0=detectPerf();
  side.innerHTML=`
    <div class="side-tools">
      <div class="segmented">
        <button class="${perfView==="log"?"on":""}" data-pv="log">Log</button>
        <button class="${perfView==="patterns"?"on":""}" data-pv="patterns">Failure trends</button></div>
      <button class="primary" id="pf-new" style="width:100%">＋ Log a failure</button>
      <div class="filters">
        <select id="pf-team"><option value="">All teams</option>${teams.map(t=>`<option value="${esc(t.id)}" ${perfTeam===t.id?"selected":""}>${esc(t.name)}</option>`).join("")}</select>
        <select id="pf-since"><option value="">All time</option>
          ${[["3 months",addDays(-90)],["6 months",addDays(-182)],["12 months",addDays(-365)]].map(([l,d])=>`<option value="${d}" ${perfSince===d?"selected":""}>Last ${l}</option>`).join("")}</select>
      </div>
      <select id="pf-kind"><option value="">Any failure kind</option>
        ${Object.entries(FAIL_KINDS).map(([k,v])=>`<option value="${k}" ${perfKind===k?"selected":""}>${esc(v.label)}</option>`).join("")}</select>
    </div>
    <div class="stats">
      <div class="stat ov"><b>${list.length}</b>logged</div>
      <div class="stat bl"><b>${list.reduce((a,x)=>a+num(x.costDays),0)}</b>days lost</div>
      <div class="stat op"><b>${det0.length}</b>detected</div>
    </div>
    <div class="listwrap">
      ${list.length?list.map(x=>`<div class="icard sev-${x.severity} ${x.id===activeIncidentId?"active":""}" data-iid="${x.id}">
        <div class="it">${esc(x.title||"(untitled)")}</div>
        <div class="im"><span class="mono">${fmtDate(x.date)}</span>${x.team?teamPill(x.team):""}
          ${x.costDays?`<span class="warnchip">${x.costDays}d lost</span>`:""}</div>
        <div class="im">${x.kinds.slice(0,3).map(k=>`<span class="kchip g-${FAIL_KINDS[k].group}">${esc(FAIL_KINDS[k].label)}</span>`).join("")}
          ${x.kinds.length>3?`<span class="faint">+${x.kinds.length-3}</span>`:""}</div>
      </div>`).join("")
      :`<div class="empty">Nothing logged.<br><br>Record what actually went wrong — the missed commitment, the "done" that wasn't, the wrong root cause — and the pattern builds itself.</div>`}
    </div>`;
  side.querySelectorAll("[data-pv]").forEach(b=>b.onclick=()=>{perfView=b.dataset.pv;activeIncidentId=null;renderApp();});
  side.querySelector("#pf-new").onclick=()=>newIncident();
  side.querySelector("#pf-team").onchange=e=>{perfTeam=e.target.value;renderApp();};
  side.querySelector("#pf-since").onchange=e=>{perfSince=e.target.value;renderApp();};
  side.querySelector("#pf-kind").onchange=e=>{perfKind=e.target.value;renderApp();};
  side.querySelectorAll("[data-iid]").forEach(c=>c.onclick=()=>{activeIncidentId=c.dataset.iid;perfView="log";renderApp();});
  if(perfView==="patterns")renderPerfPatterns(det);
  else if(activeIncidentId)renderIncidentDetail(det);
  else renderPerfOverview(det,det0);
}
function newIncident(pre){
  const x=normIncident(Object.assign({team:(vendorTeams()[0]||{}).id||"",date:todayStr()},pre||{}));
  state.incidents.unshift(x);activeIncidentId=x.id;perfView="log";view="perf";markDirty();renderApp();
  toast("Failure logged — give it a title");
}
function renderPerfOverview(det,cands){
  det.innerHTML=`<div class="dash">
    <div class="dash-head"><h1>Performance log</h1><span class="faint">how this team actually fails, with evidence</span>
      <span style="flex:1"></span><button class="primary sm" id="pf-new2">＋ Log a failure</button></div>
    <p class="muted" style="font-size:12.5px;max-width:660px">One episode usually contains several distinct failures — a late ETA, then a "done" that wasn't, then a wrong root cause. Tag them all and the pattern emerges over months. Evidence from your own records is attached automatically.</p>
    ${cands.length?`<div class="sec-title" style="margin-top:20px"><h3>Detected from your data</h3><div class="ln"></div></div>
      ${cands.map(c=>`<div class="sugg">
        <div class="sg-why">${esc(FAIL_KINDS[c.kind].label)} — ${esc(c.why)}</div>
        <div class="sg-txt"><b>${esc(c.title)}</b><br>${esc(c.detail)}</div>
        <div class="sg-act"><button class="sm primary" data-pfacc="${esc(c.key)}">Log as a failure</button>
          <button class="sm ghost" data-pfdis="${esc(c.key)}">Not an issue</button></div></div>`).join("")}`:""}
    ${state.incidents.length?`<div class="sec-title" style="margin-top:20px"><h3>Recent</h3><div class="ln"></div>
        <button class="sm" id="pf-pat">▦ See failure trends</button></div>
      ${state.incidents.slice().sort((a,b)=>a.date<b.date?1:-1).slice(0,12).map(x=>`<div class="dashitem" data-igo="${x.id}">
        <span class="pill ${INC_SEV[x.severity].cls}">${INC_SEV[x.severity].label}</span>
        <span class="di-main">${esc(x.title||"(untitled)")}</span>
        <span class="di-sub">${fmtDate(x.date)}${x.costDays?" · "+x.costDays+"d":""}</span></div>`).join("")}`
      :`<p class="faint" style="font-size:12px;margin-top:16px">Nothing logged yet.</p>`}
  </div>`;
  det.querySelector("#pf-new2").onclick=()=>newIncident();
  const pb=det.querySelector("#pf-pat");if(pb)pb.onclick=()=>{perfView="patterns";renderApp();};
  det.querySelectorAll("[data-igo]").forEach(d=>d.onclick=()=>{activeIncidentId=d.dataset.igo;renderApp();});
  det.querySelectorAll("[data-pfacc]").forEach(b=>b.onclick=()=>{
    const c=cands.find(y=>y.key===b.dataset.pfacc);
    dismissSuggestion(c.key);
    const t=ticketByRef(c.ticketId);
    newIncident({title:c.title,kinds:[c.kind],ticketIds:c.ticketId?[c.ticketId]:[],
      team:t?t.team:"",narrative:c.detail,date:todayStr()});});
  det.querySelectorAll("[data-pfdis]").forEach(b=>b.onclick=()=>{dismissSuggestion(b.dataset.pfdis);renderApp();});
}
function renderIncidentDetail(det){
  const x=activeIncident();
  if(!x){activeIncidentId=null;renderPerf();return;}
  const derived=derivedEvidence(x);
  const tks=x.ticketIds.map(ticketByRef).filter(Boolean);
  const groups={};Object.entries(FAIL_KINDS).forEach(([k,v])=>{(groups[v.group]=groups[v.group]||[]).push(k);});
  det.innerHTML=`
    <div class="detail-head">
      <div class="dh-top"><div style="flex:1;min-width:0">
        <div class="dh-id"><span class="pill ${INC_SEV[x.severity].cls}">${INC_SEV[x.severity].label}</span>
          <span class="faint" style="font-weight:400">${esc(INC_STATUS[x.status].label)}</span>
          ${x.team?teamPill(x.team):""}
          ${x.customerVisible?`<span class="warnchip bad">reached the end user</span>`:""}
          ${x.escalated?`<span class="warnchip">escalated</span>`:""}</div>
        <h1 id="in-title" style="cursor:text">${esc(x.title||"(untitled failure)")}</h1></div>
        <button class="sm" id="in-back">← All failures</button>
        <button class="ghost" id="in-del" title="Delete">🗑</button></div>
      <div class="dh-dates"><span>Occurred <b>${fmtDate(x.date)}</b></span>
        ${x.costDays?`<span>Cost <b>${x.costDays} days</b></span>`:""}
        ${x.etasBurned?`<span>ETAs burned <b>${x.etasBurned}</b></span>`:""}
        ${x.raisedOn?`<span>Raised <b>${fmtDate(x.raisedOn)}</b></span>`:""}</div>
      <div class="tabs"></div>
    </div>
    <div class="detail-body">
      <div class="grid3">
        <div class="field"><label>Date it happened</label><input type="date" id="in-date" value="${esc(x.date)}"></div>
        <div class="field"><label>Team</label><select id="in-team"><option value="">— none —</option>${state.settings.teams.map(t=>`<option value="${esc(t.id)}" ${x.team===t.id?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>
        <div class="field"><label>Severity</label><select id="in-sev">${Object.entries(INC_SEV).map(([k,v])=>`<option value="${k}" ${x.severity===k?"selected":""}>${v.label}</option>`).join("")}</select></div>
      </div>

      <div class="sec-title"><h3>How it failed</h3><div class="ln"></div>
        <span class="faint" style="font-size:11px">tag every mode that applies</span></div>
      ${Object.entries(groups).map(([g,ks])=>`<div style="margin-bottom:7px">
        <div class="faint" style="font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:4px">${esc(g)}</div>
        <div class="chiprow">${ks.map(k=>`<span class="chip ${x.kinds.includes(k)?"":""}" data-kind="${k}"
          style="${x.kinds.includes(k)?"border-color:var(--red);color:var(--red);font-weight:600":"opacity:.6"}">${x.kinds.includes(k)?"✓ ":""}${esc(FAIL_KINDS[k].label)}</span>`).join("")}</div></div>`).join("")}

      <div class="field" style="margin-top:16px"><label>What happened — dated facts only</label>
        <textarea id="in-narr" style="min-height:96px" placeholder="Delivered 27 Jun and declared complete; the tile did not render. Root cause was in their own code, per the BTP team's analysis on 29 Jun.">${esc(x.narrative)}</textarea></div>

      <div class="inferbox">
        <div class="ib-h">What I take from it — my reading, not a fact</div>
        <textarea id="in-infer" style="min-height:56px;border:none;padding:0;background:transparent"
          placeholder="They almost certainly never tested it before declaring done.">${esc(x.inference)}</textarea>
        <p class="faint" style="font-size:10.5px;margin:6px 0 0">Kept separate on purpose. The facts above are what survive being challenged; this is the conclusion you draw from them.</p>
      </div>

      <div class="grid3">
        <div class="field"><label>Days lost</label><input id="in-cost" value="${esc(x.costDays||"")}" placeholder="0"></div>
        <div class="field"><label>ETAs burned</label><input id="in-etas" value="${esc(x.etasBurned||"")}" placeholder="0"></div>
        <div class="field"><label>Status</label><select id="in-status">${Object.entries(INC_STATUS).map(([k,v])=>`<option value="${k}" ${x.status===k?"selected":""}>${v.label}</option>`).join("")}</select></div>
      </div>
      <div class="row" style="margin-bottom:16px;gap:18px">
        <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:12.5px;letter-spacing:0;color:var(--txt);margin:0">
          <input type="checkbox" id="in-esc" style="width:auto" ${x.escalated?"checked":""}> Needed escalation to move</label>
        <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:12.5px;letter-spacing:0;color:var(--txt);margin:0">
          <input type="checkbox" id="in-cust" style="width:auto" ${x.customerVisible?"checked":""}> Reached the end user</label>
      </div>

      <div class="sec-title"><h3>Demands involved</h3><div class="ln"></div></div>
      <div class="chiprow" style="margin-bottom:6px">
        ${tks.map(t=>`<span class="chip" data-itdel="${esc(t.id)}">${esc(t.ticketId||"demand")} <span class="x">✕</span></span>`).join("")}
        <select id="in-tadd" style="width:auto;padding:3px 9px"><option value="">+ link a demand</option>
          ${state.tickets.filter(t=>!x.ticketIds.includes(t.id)).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(t=>`<option value="${esc(t.id)}">${clip(ticketLabel(t),52)}</option>`).join("")}</select></div>
      <p class="faint" style="font-size:11px">Linking a demand cites its ETA history, logged hours and hurdles automatically, below.</p>

      <div class="sec-title" style="margin-top:20px"><h3>Sequence of events</h3><div class="ln"></div>
        <button class="sm" id="in-addstep">＋ Step</button></div>
      ${x.timeline.length?x.timeline.slice().sort((a,b)=>(a.date||"")<(b.date||"")?-1:1).map(s=>`<div class="tlrow">
        <input class="tl-d" type="date" value="${esc(s.date)}" data-tld="${s.id}">
        <input class="tl-w" value="${esc(s.who)}" placeholder="who" data-tlw="${s.id}">
        <div class="tl-t" data-tlt="${s.id}">${linkify(s.what||"(what happened)")}</div>
        <button class="ghost sm nact" data-tldel="${s.id}">✕</button></div>`).join("")
        :`<p class="faint" style="font-size:12px">No steps yet. The back-and-forth is usually the story — who said what, and when.</p>`}

      <div class="sec-title" style="margin-top:22px"><h3>Evidence</h3><div class="ln"></div>
        <button class="sm" id="in-addev">＋ Add evidence</button></div>
      ${derived.length?`<div class="faint" style="font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:6px">Cited from your records — always current</div>
        ${derived.map(e=>`<div class="evrow k-derived">
          <span class="ev-k">${EV_KINDS.derived.icon} ${esc(EV_KINDS.derived.label)}</span>
          <div style="flex:1;min-width:0"><div class="ev-t">${esc(e.text)}</div>
            <div class="ev-s">${esc(e.source)}${e.on?" · "+fmtDate(e.on):""}</div></div></div>`).join("")}`
        :`<p class="faint" style="font-size:11.5px">Link a demand above and its ETA history, hours and hurdles appear here automatically.</p>`}
      ${x.evidence.length?`<div class="faint" style="font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;margin:12px 0 6px">Added by you</div>
        ${x.evidence.map(e=>`<div class="evrow k-${e.kind}">
          <select class="ev-k" data-evk="${e.id}" style="font-size:10px;padding:2px 4px">${Object.entries(EV_KINDS).filter(([k])=>k!=="derived").map(([k,v])=>`<option value="${k}" ${e.kind===k?"selected":""}>${v.label}</option>`).join("")}</select>
          <div style="flex:1;min-width:0"><div class="ev-t" data-evt="${e.id}">${linkify(e.text||"(the evidence)")}</div>
            <div class="ev-s"><input value="${esc(e.source)}" placeholder="source (who / where)" data-evs="${e.id}" style="font-size:10px;padding:1px 4px;width:60%">
              <input type="date" value="${esc(e.on)}" data-evo="${e.id}" style="font-size:10px;padding:1px 4px;width:auto"></div></div>
          <button class="ghost sm nact" data-evdel="${e.id}">✕</button></div>`).join("")}`:""}

      <div class="sec-title" style="margin-top:22px"><h3>Raised with them</h3><div class="ln"></div></div>
      <div class="grid2">
        <div class="field"><label>Raised on</label><input type="date" id="in-raised" value="${esc(x.raisedOn)}"></div>
        <div class="field"><label>Their response</label><input id="in-resp" value="${esc(x.vendorResponse)}" placeholder="what they said"></div>
      </div>
    </div>`;
  const q=s=>det.querySelector(s);
  q("#in-back").onclick=()=>{activeIncidentId=null;renderApp();};
  q("#in-title").onclick=e=>editInline(e.target,x.title,v=>{x.title=v;touch(x);renderApp();});
  q("#in-del").onclick=()=>{if(!confirm("Delete this failure and its evidence?"))return;
    state.incidents=state.incidents.filter(y=>y.id!==x.id);purgeDeadLinks(state);
    activeIncidentId=null;markDirty();renderApp();};
  q("#in-date").onchange=e=>{x.date=e.target.value;touch(x);renderApp();};
  q("#in-team").onchange=e=>{x.team=e.target.value;touch(x);renderApp();};
  q("#in-sev").onchange=e=>{x.severity=e.target.value;touch(x);renderApp();};
  q("#in-status").onchange=e=>{x.status=e.target.value;touch(x);renderApp();};
  q("#in-narr").onchange=e=>{x.narrative=e.target.value;touch(x);};
  q("#in-infer").onchange=e=>{x.inference=e.target.value;touch(x);};
  q("#in-cost").onchange=e=>{x.costDays=num(e.target.value);touch(x);renderApp();};
  q("#in-etas").onchange=e=>{x.etasBurned=num(e.target.value);touch(x);renderApp();};
  q("#in-esc").onchange=e=>{x.escalated=e.target.checked;touch(x);renderApp();};
  q("#in-cust").onchange=e=>{x.customerVisible=e.target.checked;touch(x);renderApp();};
  q("#in-raised").onchange=e=>{x.raisedOn=e.target.value;touch(x);renderApp();};
  q("#in-resp").onchange=e=>{x.vendorResponse=e.target.value;touch(x);};
  det.querySelectorAll("[data-kind]").forEach(c=>c.onclick=()=>{
    const k=c.dataset.kind;
    x.kinds=x.kinds.includes(k)?x.kinds.filter(y=>y!==k):x.kinds.concat(k);
    touch(x);renderApp();});
  det.querySelectorAll("[data-itdel]").forEach(c=>c.onclick=()=>{
    x.ticketIds=x.ticketIds.filter(y=>y!==c.dataset.itdel);touch(x);renderApp();});
  q("#in-tadd").onchange=e=>{if(e.target.value){x.ticketIds.push(e.target.value);touch(x);renderApp();}};
  q("#in-addstep").onclick=()=>{x.timeline.push(normIncStep({date:x.date}));touch(x);renderApp();};
  det.querySelectorAll("[data-tld]").forEach(i=>i.onchange=e=>{x.timeline.find(s=>s.id===i.dataset.tld).date=e.target.value;touch(x);renderApp();});
  det.querySelectorAll("[data-tlw]").forEach(i=>i.onchange=e=>{x.timeline.find(s=>s.id===i.dataset.tlw).who=e.target.value;touch(x);});
  det.querySelectorAll("[data-tlt]").forEach(el=>el.onclick=()=>{const s=x.timeline.find(y=>y.id===el.dataset.tlt);
    editInline(el,s.what,v=>{s.what=v;touch(x);renderApp();},true);});
  det.querySelectorAll("[data-tldel]").forEach(b=>b.onclick=()=>{x.timeline=x.timeline.filter(s=>s.id!==b.dataset.tldel);touch(x);renderApp();});
  q("#in-addev").onclick=()=>{x.evidence.push(normEvidence({kind:"quote",on:x.date}));touch(x);renderApp();};
  det.querySelectorAll("[data-evk]").forEach(s=>s.onchange=e=>{x.evidence.find(y=>y.id===s.dataset.evk).kind=e.target.value;touch(x);renderApp();});
  det.querySelectorAll("[data-evt]").forEach(el=>el.onclick=()=>{const e2=x.evidence.find(y=>y.id===el.dataset.evt);
    editInline(el,e2.text,v=>{e2.text=v;touch(x);renderApp();},true);});
  det.querySelectorAll("[data-evs]").forEach(i=>i.onchange=e=>{x.evidence.find(y=>y.id===i.dataset.evs).source=e.target.value;touch(x);});
  det.querySelectorAll("[data-evo]").forEach(i=>i.onchange=e=>{x.evidence.find(y=>y.id===i.dataset.evo).on=e.target.value;touch(x);});
  det.querySelectorAll("[data-evdel]").forEach(b=>b.onclick=()=>{x.evidence=x.evidence.filter(y=>y.id!==b.dataset.evdel);touch(x);renderApp();});
}
function renderPerfPatterns(det){
  const r=perfRollup(perfTeam,perfSince);
  /* floor of 3, or one incident tagged once would draw a full-width bar and every
     mode would look equally dominant */
  const maxN=Math.max(3,...r.kinds.map(k=>k.n));
  det.innerHTML=`<div class="dash">
    <div class="dash-head"><h1>Failure trends</h1>
      <span class="faint">${perfTeam?esc(teamOf(perfTeam).name):"all teams"}${perfSince?" · since "+fmtDate(perfSince):" · all time"}</span>
      <span style="flex:1"></span><button class="primary sm" id="pp-pack">📄 Evidence pack</button></div>
    ${r.totals.n?`
      <div class="kpirow">
        <div class="kpi"><b>${r.totals.n}</b><span>failures</span></div>
        <div class="kpi bad"><b>${r.totals.days}</b><span>days lost</span></div>
        <div class="kpi warn"><b>${r.totals.etas}</b><span>ETAs burned</span></div>
        <div class="kpi ${r.totals.customer?"bad":""}"><b>${r.totals.customer}</b><span>reached the end user</span></div>
      </div>
      <div class="dashcard" style="margin-bottom:14px"><h3>Recurring failure modes<span class="cnt">${r.kinds.length}</span></h3>
        <div class="patrow" style="border:none;padding-bottom:2px">
          <span class="pr-k faint" style="font-size:9px;letter-spacing:.12em;text-transform:uppercase">Mode</span>
          <span class="patbar"></span>
          <span class="pr-n faint" style="font-size:9px;letter-spacing:.1em;font-weight:600">N</span>
          <span class="pr-d faint" style="font-size:9px;letter-spacing:.06em;text-transform:uppercase">In those</span></div>
        ${r.kinds.map(k=>`<div class="patrow" data-pk="${esc(k.kind)}" style="cursor:pointer">
          <span class="pr-k">${esc(FAIL_KINDS[k.kind].label)} <span class="faint" style="font-size:10px">${esc(FAIL_KINDS[k.kind].group)}</span></span>
          <span class="patbar">${Array.from({length:10},(_,i)=>`<i class="${i<Math.round(k.n/maxN*10)?"on":""}"></i>`).join("")}</span>
          <span class="pr-n">${k.n}</span><span class="pr-d">${k.days?k.days+"d":"—"}</span></div>`).join("")}
        <p class="faint" style="font-size:11px;margin-top:9px">Click a mode to filter the log to it.
          <b>“In those”</b> is the days lost by the failures carrying that mode — one failure usually carries several, so these overlap and must not be added up. The headline figure is ${r.totals.days} days across ${r.totals.n} failures.</p></div>
      <div class="chgrid">
        <div class="dashcard"><h3>By area</h3>
          ${r.groups.map(g=>`<div class="patrow"><span class="pr-k">${esc(g.group)}</span>
            <span class="pr-n">${g.n}</span><span class="pr-d">${g.days?g.days+"d":"—"}</span></div>`).join("")}</div>
        <div class="dashcard chcard"><h3>When they happened</h3><p class="chq">Is it getting better or worse?</p>
          ${r.months.length>1?chCols(r.months.map(m=>({label:m.label,n:m.n})),[{key:"n",label:"Failures",color:"var(--red)"}],{w:520,h:170,unit:""}):`<div class="dash-empty">Needs a couple of months of data.</div>`}</div>
      </div>
      <div class="sec-title" style="margin-top:20px"><h3>Failures behind these numbers</h3><div class="ln"></div></div>
      ${r.list.sort((a,b)=>a.date<b.date?1:-1).map(x=>`<div class="dashitem" data-igo2="${x.id}">
        <span class="pill ${INC_SEV[x.severity].cls}">${INC_SEV[x.severity].label}</span>
        <span class="di-main">${esc(x.title||"(untitled)")}</span>
        <span class="di-sub">${fmtDate(x.date)}${x.costDays?" · "+x.costDays+"d":""}${x.kinds.length?" · "+x.kinds.length+" modes":""}</span></div>`).join("")}
      `:`<div class="nopick" style="height:auto;padding:50px 20px"><div>
        <p style="color:var(--muted);max-width:440px;line-height:1.7">No failures in this window.<br><br>
        Log them as they happen and this becomes the answer to "how does this team keep failing?" — with the dated evidence behind every number.</p></div></div>`}
  </div>`;
  det.querySelector("#pp-pack").onclick=()=>openEvidencePack(perfTeam,perfSince);
  det.querySelectorAll("[data-pk]").forEach(d=>d.onclick=()=>{perfKind=d.dataset.pk;perfView="log";renderApp();});
  det.querySelectorAll("[data-igo2]").forEach(d=>d.onclick=()=>{activeIncidentId=d.dataset.igo2;perfView="log";renderApp();});
}
/* ---- evidence pack: the document he takes into the conversation ---- */
function packMarkdown(team,since){
  const r=perfRollup(team,since);
  const L=[];
  L.push("# Performance evidence pack — "+(team?teamOf(team).name:"all teams"));
  L.push("");
  L.push("_Compiled "+fmtDate(todayStr())+". Covering "+(since?"since "+fmtDate(since):"all recorded failures")+"._");
  L.push("");
  L.push("## Summary");L.push("");
  L.push("- **"+r.totals.n+" failures** logged");
  L.push("- **"+r.totals.days+" days** lost");
  L.push("- **"+r.totals.etas+" committed ETAs** missed");
  L.push("- **"+r.totals.customer+"** reached the end user");
  L.push("- **"+r.totals.escalated+"** required escalation to move");
  L.push("");
  L.push("## Recurring failure modes");L.push("");
  r.kinds.forEach(k=>L.push("- **"+FAIL_KINDS[k.kind].label+"** ("+FAIL_KINDS[k.kind].group+") — "+
    k.n+" failure"+(k.n===1?"":"s")));
  L.push("");
  /* one incident usually carries several modes, so per-mode day counts overlap and
     must never be presented as if they add up */
  L.push("_A single failure usually involves several of these, so the counts overlap. The totals above are the non-overlapping figures._");
  L.push("");
  L.push("## Failures");L.push("");
  r.list.slice().sort((a,b)=>a.date<b.date?1:-1).forEach(x=>{
    L.push("### "+fmtDate(x.date)+" — "+(x.title||"(untitled)"));
    L.push("");
    L.push("_"+INC_SEV[x.severity].label+" severity"+(x.costDays?" · "+x.costDays+" days lost":"")+
      (x.etasBurned?" · "+x.etasBurned+" ETAs burned":"")+(x.customerVisible?" · reached the end user":"")+
      (x.escalated?" · needed escalation":"")+"_");
    L.push("");
    if(x.kinds.length){L.push("**Failure modes:** "+x.kinds.map(k=>FAIL_KINDS[k].label).join(" · "));L.push("");}
    if(x.narrative){L.push(x.narrative);L.push("");}
    if(x.timeline.length){
      L.push("**Sequence**");L.push("");
      x.timeline.slice().sort((a,b)=>(a.date||"")<(b.date||"")?-1:1)
        .forEach(s=>L.push("- "+(s.date?fmtDate(s.date):"—")+(s.who?" · "+s.who:"")+" — "+s.what));
      L.push("");}
    const dv=derivedEvidence(x);
    if(dv.length||x.evidence.length){
      L.push("**Evidence**");L.push("");
      dv.forEach(e=>L.push("- ["+e.source+"] "+e.text));
      x.evidence.forEach(e=>L.push("- ["+EV_KINDS[e.kind].label+(e.source?" · "+e.source:"")+
        (e.on?" · "+fmtDate(e.on):"")+"] "+e.text));
      L.push("");}
    if(x.raisedOn){L.push("**Raised with them** "+fmtDate(x.raisedOn)+
      (x.vendorResponse?" — response: "+x.vendorResponse:"")+".");L.push("");}
    /* the inference is labelled as such, never presented as a finding */
    if(x.inference){L.push("> _My reading (not a documented fact): "+x.inference+"_");L.push("");}
  });
  return L.join("\n");
}
function packHtml(team,since){
  const r=perfRollup(team,since);
  const H=[];
  H.push(`<h1>Performance evidence pack</h1><div class="meta">${esc(team?teamOf(team).name:"All teams")} · compiled ${fmtDate(todayStr())} · ${since?"since "+fmtDate(since):"all recorded failures"}</div>`);
  H.push(`<h3>Summary</h3><p class="nums"><b>${r.totals.n}</b> failures · <b>${r.totals.days}</b> days lost ·
    <b>${r.totals.etas}</b> ETAs missed · <b>${r.totals.customer}</b> reached the end user · <b>${r.totals.escalated}</b> needed escalation</p>`);
  H.push(`<h3>Recurring failure modes</h3><ul>${r.kinds.map(k=>`<li><b>${esc(FAIL_KINDS[k.kind].label)}</b> <i>(${esc(FAIL_KINDS[k.kind].group)})</i> — ${k.n} failure${k.n===1?"":"s"}</li>`).join("")}</ul>
    <p class="nums"><i>A single failure usually involves several of these, so the counts overlap. The totals above are the non-overlapping figures.</i></p>`);
  H.push(`<h3>Failures</h3>`);
  r.list.slice().sort((a,b)=>a.date<b.date?1:-1).forEach(x=>{
    const dv=derivedEvidence(x);
    H.push(`<div class="bblock"><h4>${fmtDate(x.date)} — ${esc(x.title||"(untitled)")}</h4>
      <p class="nums">${INC_SEV[x.severity].label} severity${x.costDays?` · ${x.costDays} days lost`:""}${x.etasBurned?` · ${x.etasBurned} ETAs burned`:""}${x.customerVisible?" · reached the end user":""}${x.escalated?" · needed escalation":""}</p>
      ${x.kinds.length?`<p class="nums"><b>Failure modes:</b> ${x.kinds.map(k=>esc(FAIL_KINDS[k].label)).join(" · ")}</p>`:""}
      ${x.narrative?`<p>${esc(x.narrative)}</p>`:""}
      ${x.timeline.length?`<p class="nums"><b>Sequence</b></p><ul>${x.timeline.slice().sort((a,b)=>(a.date||"")<(b.date||"")?-1:1).map(s=>`<li>${s.date?fmtDate(s.date):"—"}${s.who?` · <i>${esc(s.who)}</i>`:""} — ${esc(s.what)}</li>`).join("")}</ul>`:""}
      ${(dv.length||x.evidence.length)?`<p class="nums"><b>Evidence</b></p><ul>
        ${dv.map(e=>`<li><i>[${esc(e.source)}]</i> ${esc(e.text)}</li>`).join("")}
        ${x.evidence.map(e=>`<li><i>[${esc(EV_KINDS[e.kind].label)}${e.source?" · "+esc(e.source):""}${e.on?" · "+fmtDate(e.on):""}]</i> ${esc(e.text)}</li>`).join("")}</ul>`:""}
      ${x.raisedOn?`<p class="nums">Raised with them ${fmtDate(x.raisedOn)}${x.vendorResponse?` — response: ${esc(x.vendorResponse)}`:""}.</p>`:""}
      ${x.inference?`<blockquote>My reading (not a documented fact): ${esc(x.inference)}</blockquote>`:""}
    </div>`);});
  return H.join("");
}
function openEvidencePack(team,since){
  const root=document.getElementById("modalRoot");
  const draw=()=>{
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:860px">
      <h2>📄 Evidence pack</h2>
      <div class="row" style="align-items:flex-end;margin-bottom:12px;flex-wrap:wrap">
        <div class="field" style="margin:0;flex:0 0 200px"><label>Team</label>
          <select id="ep-team"><option value="">All teams</option>${state.settings.teams.map(t=>`<option value="${esc(t.id)}" ${team===t.id?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>
        <div class="field" style="margin:0;flex:0 0 190px"><label>Period</label>
          <select id="ep-since"><option value="">All time</option>
            ${[["3 months",addDays(-90)],["6 months",addDays(-182)],["12 months",addDays(-365)]].map(([l,d])=>`<option value="${d}" ${since===d?"selected":""}>Last ${l}</option>`).join("")}</select></div>
        <div style="flex:1"></div>
      </div>
      <p class="faint" style="font-size:11.5px;margin:-4px 0 10px">Separate from the Boss Brief on purpose — conduct never rides along in a routine status update. Your inferences are included but labelled as inferences.</p>
      <div class="specpaper"><div class="briefdoc" id="ep-doc">${packHtml(team,since)}</div></div>
      <div class="modal-foot">
        <button id="ep-x" class="ghost">Close</button>
        <button id="ep-md">📋 Copy Markdown</button>
        <button id="ep-dl">⬇ .md</button>
        <button id="ep-print" class="primary">🖨 Print / PDF</button></div></div></div>`;
    root.querySelector("#ep-team").onchange=e=>{team=e.target.value;draw();};
    root.querySelector("#ep-since").onchange=e=>{since=e.target.value;draw();};
    root.querySelector("#ep-x").onclick=()=>{root.innerHTML="";};
    root.querySelector("#ep-md").onclick=()=>{
      navigator.clipboard.writeText(packMarkdown(team,since))
        .then(()=>toast("Markdown copied")).catch(()=>toast("Copy blocked — use ⬇ .md",true));};
    root.querySelector("#ep-dl").onclick=()=>{
      const b=new Blob([packMarkdown(team,since)],{type:"text/markdown"});
      const a=document.createElement("a");a.href=URL.createObjectURL(b);
      a.download="performance-pack-"+todayStr()+".md";a.click();URL.revokeObjectURL(a.href);toast("Downloaded");};
    root.querySelector("#ep-print").onclick=()=>{
      const pa=document.getElementById("printArea");
      pa.className="briefdoc";pa.innerHTML=packHtml(team,since);
      setTimeout(()=>window.print(),60);};
  };
  draw();
}

