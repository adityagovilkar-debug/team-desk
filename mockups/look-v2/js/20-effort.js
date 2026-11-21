/* ===================== EFFORT / CAPACITY (vendor teams) ===================== */
function renderEffort(){
  const vts=vendorTeams();
  const side=document.getElementById("side"),det=document.getElementById("detail");
  if(!vts.length){side.innerHTML="";det.innerHTML=nopick("No outsourced team.<br><br>Mark a team as outsourced in the ⋯ menu to track vendor hours, contract capacity and approvals.");return;}
  if(!effortTeam||!vts.some(t=>t.id===effortTeam))effortTeam=vts[0].id;
  if(!effortQuarter)effortQuarter=curQuarter();
  const team=teamOf(effortTeam);
  side.innerHTML=`
    <div class="side-tools">
      ${vts.length>1?`<div class="filters"><select id="ef-team">${vts.map(t=>`<option value="${esc(t.id)}" ${t.id===effortTeam?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>`:""}
      <div class="qnav"><button class="sm" id="ef-prevq">◀</button><b>${quarterLabel(effortQuarter)}</b><button class="sm" id="ef-nextq">▶</button></div>
      <div class="segmented">
        <button class="${effortTab==="capacity"?"on":""}" data-eft="capacity">⏱ Hours</button>
        <button class="${effortTab==="approvals"?"on":""}" data-eft="approvals">✅ Approvals</button></div>
      <button id="ef-score" style="width:100%">📋 Quarterly scorecard</button>
      ${effortTab==="capacity"
        ?`<button class="primary" id="ef-loghours" style="width:100%">＋ Log hours</button>
          <button id="ef-setcap" style="width:100%">📄 Contract &amp; forecast</button>`
        :`<button class="primary" id="ef-newappr" style="width:100%">＋ Log an approval</button>`}
    </div>
    <div class="stats">
      <div class="stat op"><b>${sumHours(pendingEfforts().filter(e=>e.team===effortTeam))}</b>hrs to approve</div>
      <div class="stat ov"><b>${state.approvals.filter(a=>a.team===effortTeam&&a.status==="pending").length}</b>appr. pending</div>
    </div>
    <div class="listwrap"><p class="faint" style="font-size:12px;padding:10px;line-height:1.6">
      ${esc(team.name)} is outsourced${team.vendorName?" to <b>"+esc(team.vendorName)+"</b>":""}. Log their monthly hours per demand, approve them, and track the forecast that decides next quarter's contracted hours.</p></div>`;
  const et=side.querySelector("#ef-team");if(et)et.onchange=e=>{effortTeam=e.target.value;renderApp();};
  side.querySelector("#ef-prevq").onclick=()=>{effortQuarter=shiftQuarter(effortQuarter,-1);renderApp();};
  side.querySelector("#ef-nextq").onclick=()=>{effortQuarter=shiftQuarter(effortQuarter,1);renderApp();};
  side.querySelectorAll("[data-eft]").forEach(b=>b.onclick=()=>{effortTab=b.dataset.eft;renderApp();});
  const lh=side.querySelector("#ef-loghours");if(lh)lh.onclick=()=>openEffortModal(effortTeam,effortQuarter);
  const scb=side.querySelector("#ef-setcap");if(scb)scb.onclick=()=>openContractModal(effortTeam,effortQuarter);
  const na=side.querySelector("#ef-newappr");if(na)na.onclick=()=>openApprovalModal(effortTeam,"");
  side.querySelector("#ef-score").onclick=()=>openScorecard(effortTeam,effortQuarter);
  if(effortTab==="capacity")renderEffortCapacity(det,effortTeam,effortQuarter);
  else renderEffortApprovals(det,effortTeam);
}
function renderEffortCapacity(det,team,q){
  const r=quarterRollup(team,q),byDemand=effortByDemand(team,q),sig=forecastSignal(team);
  const barMax=Math.max(r.contracted||0,r.total,1),over=r.contracted!=null&&r.total>r.contracted;
  det.innerHTML=`<div class="dash">
    <div class="dash-head"><h1>${esc(teamOf(team).name)} — ${quarterLabel(q)}</h1>
      <span style="flex:1"></span><button class="sm" id="efc-score">📋 Scorecard</button><button class="sm primary" id="efc-brief">👔 Boss brief</button></div>
    ${sig?`<div class="fcflag ${sig.dir}">${sig.dir==="up"?"📈":sig.dir==="down"?"📉":"✓"}
      <span>Next quarter (${quarterLabel(sig.nq)}): forecast <b>${sig.fc}h</b> vs contracted <b>${sig.cap}h</b> —
      ${sig.dir==="up"?`<b>negotiate ~${Math.abs(sig.pct)}% more hours.</b>`:sig.dir==="down"?`you could <b>reduce ~${Math.abs(sig.pct)}%.</b>`:"about right — hold steady."}</span></div>`:""}
    <div class="kpirow">
      <div class="kpi"><b>${r.contracted!=null?r.contracted+"h":"— "}</b><span>contracted this quarter</span></div>
      <div class="kpi good"><b>${r.approved}h</b><span>approved</span></div>
      <div class="kpi ${r.pending?"warn":""}"><b>${r.pending}h</b><span>pending your approval</span></div>
      <div class="kpi ${r.remaining!=null&&r.remaining<0?"bad":""}"><b>${r.remaining!=null?r.remaining+"h":"—"}</b><span>remaining vs contract</span></div>
    </div>
    ${r.contracted!=null&&r.total>0?`<div class="capbar">
        ${isInstrument()?capDotBank(r,barMax)
          :`${r.approved>0?`<div class="seg appr" style="width:${Math.min(100,r.approved/barMax*100)}%">${r.approved}h</div>`:""}
            ${r.pending>0?`<div class="seg pend" style="width:${Math.min(100,r.pending/barMax*100)}%">${r.pending}h</div>`:""}`}
      </div>
      <div class="caplegend"><span><i style="background:var(--green)"></i>approved</span><span><i style="background:var(--amber)"></i>pending</span>
        <span style="margin-left:auto">${over?`<b style="color:var(--red)">${r.total-r.contracted}h over contract</b>`:`${r.contracted-r.total}h of ${r.contracted}h unused`}</span></div>`
      :r.contracted==null?`<p class="faint" style="font-size:12px">No contract set for ${quarterLabel(q)} — use <b>📄 Contract &amp; forecast</b> to set one.</p>`:""}

    <div class="sec-title" style="margin-top:22px"><h3>Hours by demand</h3><div class="ln"></div>
      <button class="sm" id="efc-add">＋ Log hours</button></div>
    ${byDemand.length?`<div class="tbl-wrap"><table><thead><tr><th>Demand</th><th style="width:80px">Hours</th><th style="width:90px">Approved</th><th style="width:80px">Pending</th></tr></thead><tbody>
      ${byDemand.map(d=>{const t=d.ticketId?ticketByRef(d.ticketId):null;
        return `<tr><td>${t?`<span class="mono" style="color:var(--accent)">${esc(t.ticketId||"—")}</span> ${esc((t.title||"").slice(0,38))}`:`<span class="faint">Not tied to a demand</span>`}</td>
          <td style="font-variant-numeric:tabular-nums"><b>${d.hours}h</b></td>
          <td style="color:var(--green)">${d.approved}h</td>
          <td style="color:${d.pending?"var(--amber)":"var(--faint)"}">${d.pending}h</td></tr>`;}).join("")}
      <tr style="border-top:2px solid var(--line2)"><td style="text-align:right;font-weight:700">Total</td><td style="font-variant-numeric:tabular-nums"><b>${r.total}h</b></td><td style="color:var(--green)">${r.approved}h</td><td style="color:var(--amber)">${r.pending}h</td></tr>
    </tbody></table></div>`:`<p class="faint" style="font-size:12px">No hours logged for ${quarterLabel(q)}. Enter their monthly report with ＋ Log hours.</p>`}

    <div class="sec-title" style="margin-top:20px"><h3>Monthly report &amp; approval</h3><div class="ln"></div></div>
    ${quarterMonths(q).map(m=>{const es=effortsForMonth(team,m);if(!es.length)return "";
      const pend=es.filter(e=>!e.approved);
      return `<div style="margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
        <b style="font-size:13px">${monthLabel(m)}</b><span class="faint" style="font-size:11.5px">${sumHours(es)}h · ${es.length} line${es.length===1?"":"s"}</span>
        ${pend.length?`<button class="sm go" data-apprmonth="${m}" style="margin-left:auto">✓ Approve all ${pend.length} pending</button>`:`<span class="appstat approved" style="margin-left:auto">✓ all approved</span>`}</div>
        ${es.map(e=>{const t=e.ticketId?ticketByRef(e.ticketId):null;
          return `<div class="actitem"><span class="chk ${e.approved?"done":""}" data-efappr="${e.id}" style="cursor:pointer;width:16px;height:16px;flex:0 0 16px;border:1.5px solid var(--line2);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;${e.approved?"background:var(--green);border-color:var(--green);color:var(--on-accent)":""}">${e.approved?"✓":""}</span>
            <span class="at" style="min-width:120px">${t?`<span class="mono">${esc(t.ticketId||"demand")}</span> ${esc((t.title||"").slice(0,32))}`:esc(e.note||"(non-demand work)")}</span>
            <input class="ow" style="text-align:right;flex:0 0 74px" value="${e.hours}" data-efhrs="${e.id}"><span style="flex:0 0 12px;color:var(--faint);font-size:12px">h</span>
            ${e.approved?`<span class="appstat approved">✓ ${fmtDate(e.approvedOn)}</span>`:`<span class="appstat pending">pending</span>`}
            <button class="ghost sm nact" data-efdel="${e.id}">✕</button></div>`;}).join("")}</div>`;}).join("")||`<p class="faint" style="font-size:12px">Nothing logged this quarter.</p>`}
  </div>`;
  det.querySelector("#efc-brief").onclick=openBossBrief;
  det.querySelector("#efc-score").onclick=()=>openScorecard(team,q);
  det.querySelector("#efc-add").onclick=()=>openEffortModal(team,q);
  det.querySelectorAll("[data-efappr]").forEach(b=>b.onclick=()=>{const e=state.efforts.find(x=>x.id===b.dataset.efappr);
    e.approved=!e.approved;e.approvedOn=e.approved?todayStr():"";markDirty();renderApp();});
  det.querySelectorAll("[data-apprmonth]").forEach(b=>b.onclick=()=>{
    effortsForMonth(team,b.dataset.apprmonth).forEach(e=>{if(!e.approved){e.approved=true;e.approvedOn=todayStr();}});
    markDirty();renderApp();toast("Month approved");});
  det.querySelectorAll("[data-efhrs]").forEach(i=>i.onchange=e=>{state.efforts.find(x=>x.id===i.dataset.efhrs).hours=num(e.target.value);markDirty();renderApp();});
  det.querySelectorAll("[data-efdel]").forEach(b=>b.onclick=()=>{state.efforts=state.efforts.filter(x=>x.id!==b.dataset.efdel);markDirty();renderApp();});
}
function renderEffortApprovals(det,team){
  const list=state.approvals.filter(a=>a.team===team).sort((a,b)=>(a.status==="pending"?0:1)-(b.status==="pending"?0:1)||(a.requestedOn<b.requestedOn?1:-1));
  det.innerHTML=`<div class="dash">
    <div class="dash-head"><h1>${esc(teamOf(team).name)} — approvals</h1>
      <span class="faint">production moves, weekend patches</span>
      <span style="flex:1"></span><button class="sm primary" id="efa-new">＋ Log an approval</button></div>
    <p class="muted" style="font-size:12.5px;max-width:640px">Their changes need your sign-off to reach Production (you send it by email). Log each request here so there's a dated record of what you approved and when.</p>
    ${list.length?`<div class="tbl-wrap" style="margin-top:14px"><table><thead><tr><th style="width:130px">Kind</th><th>What</th><th style="width:120px">Requested</th><th style="width:130px">Status</th><th style="width:80px"></th></tr></thead><tbody>
      ${list.map(a=>{const t=a.ticketId?ticketByRef(a.ticketId):null;
        return `<tr><td><span class="mono" style="font-size:12px">${APPROVAL_KINDS[a.kind].icon} ${esc(APPROVAL_KINDS[a.kind].label)}</span></td>
          <td>${t?`<span class="mono" style="color:var(--accent);cursor:pointer" data-apgo="${esc(t.id)}">${esc(t.ticketId||"demand")}</span> `:""}${esc(a.title||(t?(t.title||""):"(untitled)"))}${a.note?`<div class="faint" style="font-size:11px">${esc(a.note)}</div>`:""}</td>
          <td class="mono" style="font-size:12px">${fmtDate(a.requestedOn)}</td>
          <td><span class="appstat ${a.status}">${a.status==="approved"?"✓ approved "+fmtDate(a.decidedOn):a.status==="rejected"?"✕ rejected":"pending"}</span>${a.status==="approved"?`<div class="faint" style="font-size:10.5px">via ${esc(a.via)}</div>`:""}</td>
          <td>${a.status==="pending"?`<button class="sm go" data-apok="${a.id}">Approve</button>`:`<button class="ghost sm" data-apreopen="${a.id}">↩</button>`}
            <button class="ghost sm nact" data-apdel="${a.id}">✕</button></td></tr>`;}).join("")}
    </tbody></table></div>`:`<p class="faint" style="font-size:12px;margin-top:14px">No approvals logged. Add one when they request a Production move or a weekend patch.</p>`}
  </div>`;
  det.querySelector("#efa-new").onclick=()=>openApprovalModal(team,"");
  det.querySelectorAll("[data-apok]").forEach(b=>b.onclick=()=>{const a=state.approvals.find(x=>x.id===b.dataset.apok);
    a.status="approved";a.decidedOn=todayStr();markDirty();renderApp();toast("Approved — recorded");});
  det.querySelectorAll("[data-apreopen]").forEach(b=>b.onclick=()=>{const a=state.approvals.find(x=>x.id===b.dataset.apreopen);
    a.status="pending";a.decidedOn="";markDirty();renderApp();});
  det.querySelectorAll("[data-apdel]").forEach(b=>b.onclick=()=>{state.approvals=state.approvals.filter(x=>x.id!==b.dataset.apdel);markDirty();renderApp();});
  det.querySelectorAll("[data-apgo]").forEach(c=>c.onclick=()=>gotoTicket(c.dataset.apgo));
}
function openEffortModal(team,q){
  let month=quarterMonths(q).find(m=>m<=curMonth())||quarterMonths(q)[0];
  let rows=[{ticketId:"",hours:"",note:""}];
  const root=document.getElementById("modalRoot");
  const draw=()=>{
    const tks=state.tickets.filter(t=>t.team===team).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:600px"><h2>Log monthly hours — ${esc(teamOf(team).name)}</h2>
      <p class="faint" style="font-size:12px;margin-top:-8px">Enter the demand + hours lines from their monthly report. Everything you add starts as <b>pending your approval</b>.</p>
      <div class="field" style="max-width:200px"><label>Month</label><select id="em-month">${quarterMonths(q).concat(quarterMonths(shiftQuarter(q,-1))).filter((v,i,a)=>a.indexOf(v)===i).sort().reverse().map(m=>`<option value="${m}" ${m===month?"selected":""}>${monthLabel(m)}</option>`).join("")}</select></div>
      <div class="tbl-wrap"><table><thead><tr><th>Demand (optional)</th><th style="width:90px">Hours</th><th style="width:34px"></th></tr></thead><tbody>
        ${rows.map((r,i)=>`<tr><td><select data-emtk="${i}"><option value="">— non-demand / general —</option>${tks.map(t=>`<option value="${esc(t.id)}" ${r.ticketId===t.id?"selected":""}>${clip(ticketLabel(t),46)}</option>`).join("")}</select>
          ${!r.ticketId?`<input data-emnote="${i}" value="${esc(r.note)}" placeholder="label (e.g. support)" style="margin-top:4px">`:""}</td>
          <td><input data-emhrs="${i}" value="${esc(r.hours)}" placeholder="0" style="text-align:right"></td>
          <td>${rows.length>1?`<button class="ghost sm" data-emdel="${i}">✕</button>`:""}</td></tr>`).join("")}
      </tbody></table></div>
      <button class="sm" id="em-addrow">＋ Add line</button>
      <div class="modal-foot"><button id="em-x" class="ghost">Cancel</button><button id="em-ok" class="primary">Save lines</button></div></div></div>`;
    root.querySelector("#em-month").onchange=e=>{month=e.target.value;};
    root.querySelectorAll("[data-emtk]").forEach(sel=>sel.onchange=e=>{rows[+sel.dataset.emtk].ticketId=e.target.value;draw();});
    root.querySelectorAll("[data-emnote]").forEach(inp=>inp.onchange=e=>{rows[+inp.dataset.emnote].note=e.target.value;});
    root.querySelectorAll("[data-emhrs]").forEach(inp=>inp.onchange=e=>{rows[+inp.dataset.emhrs].hours=e.target.value;});
    root.querySelectorAll("[data-emdel]").forEach(b=>b.onclick=()=>{rows.splice(+b.dataset.emdel,1);draw();});
    root.querySelector("#em-addrow").onclick=()=>{
      root.querySelectorAll("[data-emhrs]").forEach(inp=>rows[+inp.dataset.emhrs].hours=inp.value);
      rows.push({ticketId:"",hours:"",note:""});draw();};
    root.querySelector("#em-x").onclick=()=>root.innerHTML="";
    root.querySelector("#em-ok").onclick=()=>{
      root.querySelectorAll("[data-emhrs]").forEach(inp=>rows[+inp.dataset.emhrs].hours=inp.value);
      root.querySelectorAll("[data-emnote]").forEach(inp=>rows[+inp.dataset.emnote].note=inp.value);
      let n=0;rows.forEach(r=>{if(num(r.hours)>0){state.efforts.push(normEffort({team,month,ticketId:r.ticketId,hours:r.hours,note:r.note}));n++;}});
      if(!n){toast("Enter some hours first",true);return;}
      markDirty();root.innerHTML="";renderApp();toast(n+" line"+(n===1?"":"s")+" logged — pending approval");};
  };
  draw();
}
function openContractModal(team,q){
  const nq=shiftQuarter(q,1);
  const root=document.getElementById("modalRoot");
  const capNow=capacityFor(team,q),fcNext=forecastFor(team,nq);
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:460px"><h2>Contract &amp; forecast — ${esc(teamOf(team).name)}</h2>
    <div class="field"><label>Contracted hours for ${quarterLabel(q)}</label><input id="cm-cap" value="${capNow!=null?capNow:""}" placeholder="e.g. 480"></div>
    <div class="sec-title"><h3>Forecast (drives next quarter's hours)</h3><div class="ln"></div></div>
    <div class="row"><div class="field"><label>Quarter</label><select id="cm-fq">${[0,1,2].map(i=>{const qq=shiftQuarter(q,i);return `<option value="${qq}" ${qq===nq?"selected":""}>${quarterLabel(qq)}</option>`;}).join("")}</select></div>
      <div class="field"><label>Forecast hours</label><input id="cm-fc" value="${fcNext!=null?fcNext.hours:""}" placeholder="e.g. 560"></div></div>
    <p class="faint" style="font-size:11.5px">The vendor gives you the forecast in advance; recording it here flags whether to negotiate more or fewer hours before the quarter starts.</p>
    <div class="modal-foot"><button id="cm-x" class="ghost">Cancel</button><button id="cm-ok" class="primary">Save</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#cm-x").onclick=close;
  root.querySelector("#cm-ok").onclick=()=>{
    const capv=root.querySelector("#cm-cap").value.trim();
    if(capv!==""){let c=state.capacity.find(x=>x.team===team&&x.quarter===q);
      if(!c){c=normCapacity({team,quarter:q});state.capacity.push(c);}c.hours=num(capv);}
    const fq=root.querySelector("#cm-fq").value,fcv=root.querySelector("#cm-fc").value.trim();
    if(fcv!==""){let f=state.forecasts.find(x=>x.team===team&&x.quarter===fq);
      if(!f){f=normForecast({team,quarter:fq});state.forecasts.push(f);}f.hours=num(fcv);f.updatedOn=todayStr();}
    markDirty();close();renderApp();toast("Saved");};
  root.querySelector("#cm-cap").focus();
}
function openApprovalModal(team,prefTicketId){
  const root=document.getElementById("modalRoot");
  const tks=state.tickets.filter(t=>!team||t.team===team).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:500px"><h2>Log an approval request</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">Something the vendor needs your sign-off on — a Production move, a weekend patch, or other. Mark it approved when you send the mail.</p>
    <div class="row"><div class="field"><label>Kind</label><select id="ap-kind">${Object.entries(APPROVAL_KINDS).map(([k,v])=>`<option value="${k}">${v.icon} ${v.label}</option>`).join("")}</select></div>
      <div class="field" style="flex:0 0 150px"><label>Requested on</label><input type="date" id="ap-req" value="${todayStr()}"></div></div>
    <div class="field"><label>Demand (optional)</label><select id="ap-tk"><option value="">— none / non-demand —</option>${tks.map(t=>`<option value="${t.id}" ${prefTicketId===t.id?"selected":""}>${clip(ticketLabel(t),50)}</option>`).join("")}</select></div>
    <div class="field"><label>What (title / description)</label><input id="ap-title" placeholder="e.g. Move MYIN-2345 launchpad fix to Prod"></div>
    <div class="field"><label>Note (optional)</label><input id="ap-note" placeholder="e.g. CAB window Sat 02:00"></div>
    <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:13px;letter-spacing:0;color:var(--txt)">
      <input type="checkbox" id="ap-approved" style="width:auto"> Already approved (I've sent the mail)</label>
    <div class="modal-foot"><button id="ap-x" class="ghost">Cancel</button><button id="ap-ok" class="primary">Log it</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#ap-x").onclick=close;
  root.querySelector("#ap-ok").onclick=()=>{
    const done=root.querySelector("#ap-approved").checked;
    state.approvals.unshift(normApproval({team,kind:root.querySelector("#ap-kind").value,
      ticketId:root.querySelector("#ap-tk").value,title:root.querySelector("#ap-title").value.trim(),
      requestedOn:root.querySelector("#ap-req").value,note:root.querySelector("#ap-note").value.trim(),
      status:done?"approved":"pending",decidedOn:done?todayStr():""}));
    markDirty();close();
    if(view==="effort"){effortTab="approvals";}renderApp();toast("Approval logged");};
  root.querySelector("#ap-title").focus();
}

