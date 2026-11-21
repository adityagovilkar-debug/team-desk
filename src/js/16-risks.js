/* ===================== RISK REGISTER ===================== */
function activeRisk(){return state.risks.find(r=>r.id===activeRiskId);}
function newRisk(pre){
  const r=normRisk(Object.assign({title:"",reviewOn:addDays(RISK_REVIEW_DAYS)},pre||{}));
  state.risks.unshift(r);activeRiskId=r.id;view="risks";markDirty();renderApp();
  toast("Risk added — give it a title");
}
function renderRiskDetail(det){
  const r=activeRisk();
  if(!r){
    const sg=suggestRisks();
    det.innerHTML=`<div class="dash">
      <div class="dash-head"><h1>Risk register</h1><span class="faint">what threatens delivery, beyond any one ticket</span>
        <span style="flex:1"></span><button class="primary sm" id="rk-new">＋ New risk</button></div>
      <p class="muted" style="font-size:12.5px;max-width:640px">Hurdles belong to a ticket. These don't — a team that is reliably slow, an exposure you're carrying into next quarter, a dependency you can't control. They feed Today and the Boss Brief.</p>
      ${sg.length?`<div class="sec-title" style="margin-top:20px"><h3>Suggested from your data</h3><div class="ln"></div></div>
        ${sg.map(x=>`<div class="sugg" data-rsk="${esc(x.key)}">
          <div class="sg-why">Suggested — ${esc(x.why)}</div>
          <div class="sg-txt"><b>${esc(x.title)}</b><br>${esc(x.detail)}</div>
          <div class="sg-act"><button class="sm primary" data-rsacc="${esc(x.key)}">Add as a risk</button>
            <button class="sm ghost" data-rsdis="${esc(x.key)}">Not a risk</button></div></div>`).join("")}`:""}
      ${state.risks.length?`<div class="sec-title" style="margin-top:20px"><h3>All risks</h3><div class="ln"></div></div>
        ${state.risks.slice().sort((a,b)=>(a.status==="closed"?1:0)-(b.status==="closed"?1:0)||sevRank(a)-sevRank(b)).map(x=>`<div class="dashitem" data-rgo="${x.id}">
          <span class="pill ${RISK_SEV[x.severity].cls}">${RISK_SEV[x.severity].label}</span>
          <span class="di-main">${esc(x.title||"(untitled)")}</span>
          <span class="di-sub">${esc(RISK_STATUS[x.status].label)}${x.owner?" · "+esc(x.owner):""}</span></div>`).join("")}`
        :`<p class="faint" style="font-size:12px;margin-top:16px">Nothing logged yet.</p>`}
    </div>`;
    det.querySelector("#rk-new").onclick=()=>newRisk();
    det.querySelectorAll("[data-rgo]").forEach(d=>d.onclick=()=>{activeRiskId=d.dataset.rgo;renderApp();});
    det.querySelectorAll("[data-rsacc]").forEach(b=>b.onclick=()=>{
      const x=sg.find(y=>y.key===b.dataset.rsacc);
      dismissSuggestion(x.key);
      newRisk({title:x.title,detail:x.detail,severity:"medium",ticketIds:x.ticketIds});});
    det.querySelectorAll("[data-rsdis]").forEach(b=>b.onclick=()=>{dismissSuggestion(b.dataset.rsdis);renderApp();});
    return;
  }
  const tks=r.ticketIds.map(ticketByRef).filter(Boolean);
  const eps=r.epicIds.map(epicById).filter(Boolean);
  det.innerHTML=`
    <div class="detail-head">
      <div class="dh-top"><div style="flex:1;min-width:0">
        <div class="dh-id"><span class="pill ${RISK_SEV[r.severity].cls}">${RISK_SEV[r.severity].label} risk</span>
          <span class="faint" style="font-weight:400">${esc(RISK_STATUS[r.status].label)}</span>
          ${riskNeedsReview(r)?`<span class="revchip">review due</span>`:""}
          ${r.team?teamPill(r.team):""}</div>
        <h1 id="rk-title" style="cursor:text">${esc(r.title||"(untitled risk)")}</h1></div>
        <button class="sm" id="rk-back">← All risks</button>
        <button class="ghost" id="rk-del" title="Delete risk">🗑</button></div>
      <div class="dh-dates"><span>Raised <b>${fmtDate(r.raisedOn)}</b></span>
        <span>Review <b class="due ${r.reviewOn&&daysUntil(r.reviewOn)<=0?"over":""}">${r.reviewOn?fmtDate(r.reviewOn):"—"}</b></span>
        ${r.closedOn?`<span>Closed <b>${fmtDate(r.closedOn)}</b></span>`:""}</div>
      <div class="tabs"></div>
    </div>
    <div class="detail-body">
      <div class="grid3">
        <div class="field"><label>Severity</label><select id="rk-sev">${Object.entries(RISK_SEV).map(([k,v])=>`<option value="${k}" ${r.severity===k?"selected":""}>${v.label}</option>`).join("")}</select></div>
        <div class="field"><label>Status</label><select id="rk-status">${Object.entries(RISK_STATUS).map(([k,v])=>`<option value="${k}" ${r.status===k?"selected":""}>${v.label}</option>`).join("")}</select></div>
        <div class="field"><label>Owner</label><input id="rk-owner" value="${esc(r.owner)}" placeholder="who's carrying it"></div>
      </div>
      <div class="grid3">
        <div class="field"><label>Team (optional)</label><select id="rk-team"><option value="">— none —</option>${state.settings.teams.map(t=>`<option value="${esc(t.id)}" ${r.team===t.id?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>
        <div class="field"><label>Raised on</label><input type="date" id="rk-raised" value="${esc(r.raisedOn)}"></div>
        <div class="field"><label>Review on</label><input type="date" id="rk-review" value="${esc(r.reviewOn)}"></div>
      </div>
      <div class="field"><label>What's the risk?</label><textarea id="rk-detail" style="min-height:80px">${esc(r.detail)}</textarea></div>
      <div class="field"><label>What are we doing about it?</label><textarea id="rk-mit" style="min-height:80px">${esc(r.mitigation)}</textarea></div>
      <div class="row" style="margin-bottom:16px">
        <button id="rk-reviewed" style="flex:0 0 auto">✓ Reviewed today — remind me in ${RISK_REVIEW_DAYS} days</button>
        <span style="flex:1"></span></div>

      <div class="sec-title"><h3>Linked demands</h3><div class="ln"></div></div>
      <div class="chiprow">
        ${tks.map(t=>`<span class="chip" data-rtdel="${esc(t.id)}">${esc(t.ticketId||"ticket")} <span class="x">✕</span></span>`).join("")}
        <select id="rk-taddsel" style="width:auto;padding:3px 9px"><option value="">+ link a demand</option>
          ${state.tickets.filter(t=>!r.ticketIds.includes(t.id)).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(t=>`<option value="${esc(t.id)}">${clip(ticketLabel(t),50)}</option>`).join("")}</select></div>

      <div class="sec-title" style="margin-top:20px"><h3>Linked epics</h3><div class="ln"></div></div>
      <div class="chiprow">
        ${eps.map(e=>`<span class="chip" data-redel="${esc(e.id)}">◆ ${esc(e.name)} <span class="x">✕</span></span>`).join("")}
        ${state.epics.filter(e=>!r.epicIds.includes(e.id)).length?`<select id="rk-eaddsel" style="width:auto;padding:3px 9px"><option value="">+ link an epic</option>
          ${state.epics.filter(e=>!r.epicIds.includes(e.id)).map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join("")}</select>`:""}</div>
    </div>`;
  const q=x=>det.querySelector(x);
  q("#rk-back").onclick=()=>{activeRiskId=null;renderApp();};
  q("#rk-title").onclick=e=>editInline(e.target,r.title,v=>{r.title=v;touch(r);renderApp();});
  q("#rk-sev").onchange=e=>{r.severity=e.target.value;touch(r);renderApp();};
  q("#rk-status").onchange=e=>{r.status=e.target.value;
    r.closedOn=r.status==="closed"?todayStr():"";touch(r);renderApp();};
  q("#rk-owner").onchange=e=>{r.owner=e.target.value.trim();touch(r);};
  q("#rk-team").onchange=e=>{r.team=e.target.value;touch(r);renderApp();};
  q("#rk-raised").onchange=e=>{r.raisedOn=e.target.value;touch(r);renderApp();};
  q("#rk-review").onchange=e=>{r.reviewOn=e.target.value;touch(r);renderApp();};
  q("#rk-detail").onchange=e=>{r.detail=e.target.value;touch(r);};
  q("#rk-mit").onchange=e=>{r.mitigation=e.target.value;touch(r);};
  q("#rk-reviewed").onclick=()=>{r.reviewOn=addDays(RISK_REVIEW_DAYS);touch(r);renderApp();toast("Review date pushed out");};
  q("#rk-del").onclick=()=>{if(!confirm("Delete this risk?"))return;
    state.risks=state.risks.filter(x=>x.id!==r.id);activeRiskId=null;markDirty();renderApp();};
  det.querySelectorAll("[data-rtdel]").forEach(c=>c.onclick=()=>{r.ticketIds=r.ticketIds.filter(x=>x!==c.dataset.rtdel);touch(r);renderApp();});
  det.querySelectorAll("[data-redel]").forEach(c=>c.onclick=()=>{r.epicIds=r.epicIds.filter(x=>x!==c.dataset.redel);touch(r);renderApp();});
  const ta=q("#rk-taddsel");if(ta)ta.onchange=e=>{if(e.target.value){r.ticketIds.push(e.target.value);touch(r);renderApp();}};
  const ea=q("#rk-eaddsel");if(ea)ea.onchange=e=>{if(e.target.value){r.epicIds.push(e.target.value);touch(r);renderApp();}};
}

