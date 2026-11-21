/* ===================== DECISIONS ===================== */
function openDecisionModal(pre){
  pre=pre||{};
  const root=document.getElementById("modalRoot");
  const tks=state.tickets.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:520px"><h2>🧭 Log a decision</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">What was decided, by whom, when. This is the record you'll want when someone asks "why did we do it this way?" a year from now.</p>
    <div class="field"><label>The decision</label><textarea id="dm-t" style="min-height:70px" placeholder="Route the LUCA extract through AC3 rather than direct RFC — auth team won't approve a new RFC user before September"></textarea></div>
    <div class="row"><div class="field"><label>Decided by</label><input id="dm-by" placeholder="Me / Thomas / steering call"></div>
      <div class="field"><label>Date</label><input type="date" id="dm-date" value="${todayStr()}"></div></div>
    <div class="row"><div class="field"><label>Ticket (optional)</label><select id="dm-tk"><option value="">—</option>
        ${tks.map(t=>`<option value="${t.id}" ${pre.ticketId===t.id?"selected":""}>${clip(ticketLabel(t),60)}</option>`).join("")}</select></div>
      <div class="field"><label>Epic (optional)</label><select id="dm-ep"><option value="">—</option>
        ${state.epics.map(e=>`<option value="${e.id}" ${pre.epicId===e.id?"selected":""}>${esc(e.name)}</option>`).join("")}</select></div></div>
    <div class="modal-foot"><button id="dm-x" class="ghost">Cancel</button><button id="dm-ok" class="primary">Log it</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#dm-x").onclick=close;
  root.querySelector("#dm-ok").onclick=()=>{
    const txt=root.querySelector("#dm-t").value.trim();
    if(!txt){toast("What was decided?",true);return;}
    state.decisions.unshift(normDecision({text:txt,by:root.querySelector("#dm-by").value.trim(),
      date:root.querySelector("#dm-date").value,ticketId:root.querySelector("#dm-tk").value,
      epicId:root.querySelector("#dm-ep").value,syncId:pre.syncId||"",meetingId:pre.meetingId||""}));
    markDirty();close();renderApp();toast("Decision logged");};
  root.querySelector("#dm-t").focus();
}
function renderDecisionLedger(det){
  const f=renderDecisionLedger;
  let list=state.decisions.slice().sort((a,b)=>a.date<b.date?1:-1);
  if(f._q){const q=f._q.toLowerCase();
    list=list.filter(x=>(x.text+" "+x.by).toLowerCase().includes(q));}
  det.innerHTML=`
    <div class="detail-head">
      <div class="dh-top"><div style="flex:1">
        <div class="dh-id"><span class="tpbadge" style="font-size:11px">🧭 DECISION LOG</span></div>
        <h1>What was decided, and by whom</h1></div>
        <button class="primary" id="dc-new">＋ Log a decision</button></div>
      <div class="dh-dates"><span>${state.decisions.length} decision${state.decisions.length===1?"":"s"} on record</span></div>
      <div class="tabs"></div>
    </div>
    <div class="detail-body">
      ${list.length?list.map(x=>{
        const tk=x.ticketId?ticketByRef(x.ticketId):null;
        const ep=x.epicId?epicById(x.epicId):null;
        const sy=x.syncId?state.syncs.find(s2=>s2.id===x.syncId):(x.meetingId?state.meetings.find(m2=>m2.id===x.meetingId):null);
        return `<div class="decrow" id="dec-${x.id}">
          <span class="dc-date">${fmtDate(x.date)}</span>
          <div style="flex:1;min-width:0">
            <div class="dc-t" data-dct="${x.id}">${linkify(x.text)}</div>
            <div class="chiprow" style="margin-top:5px">
              ${tk?`<span class="chip" data-dcgo="${esc(tk.id)}" style="font-size:11px;padding:2px 8px">${esc(tk.ticketId||"ticket")}</span>`:""}
              ${ep?`<span class="chip" data-dcep="${esc(ep.id)}" style="font-size:11px;padding:2px 8px">◆ ${esc(ep.name)}</span>`:""}
              ${sy?`<span class="faint" style="font-size:10.5px;padding-top:3px">from ${sy.title?esc(sy.title):fmtDate(sy.date)}</span>`:""}
            </div></div>
          <input class="dc-by" value="${esc(x.by)}" placeholder="by whom" data-dcby="${x.id}">
          <button class="ghost sm nact" data-dcdel="${x.id}">✕</button></div>`;}).join("")
        :`<div class="nopick" style="height:auto;padding:50px 20px"><div>
          <p style="color:var(--muted);max-width:420px;line-height:1.7">Nothing recorded yet.<br><br>
          Log decisions from a sync (🧭 button), from a ticket's capture pane, or right here.
          Six months from now, "why did we route it through AC3?" has an answer with a date and a name on it.</p>
          <button class="primary" id="dc-new2" style="margin-top:8px">＋ Log the first one</button></div></div>`}
    </div>`;
  const wire=id=>{const b=det.querySelector(id);if(b)b.onclick=()=>openDecisionModal({});};
  wire("#dc-new");wire("#dc-new2");
  det.querySelectorAll("[data-dct]").forEach(el=>el.onclick=()=>{
    const x=state.decisions.find(d2=>d2.id===el.dataset.dct);
    editInline(el,x.text,v=>{x.text=v;markDirty();renderApp();},true);});
  det.querySelectorAll("[data-dcby]").forEach(i=>i.onchange=e=>{
    state.decisions.find(d2=>d2.id===i.dataset.dcby).by=e.target.value;markDirty();});
  det.querySelectorAll("[data-dcdel]").forEach(b=>b.onclick=()=>{
    if(!confirm("Delete this decision record?"))return;
    state.decisions=state.decisions.filter(d2=>d2.id!==b.dataset.dcdel);markDirty();renderApp();});
  det.querySelectorAll("[data-dcgo]").forEach(c=>c.onclick=()=>gotoTicket(c.dataset.dcgo));
  det.querySelectorAll("[data-dcep]").forEach(c=>c.onclick=()=>{
    activeEpicId=c.dataset.dcep;view="epics";renderApp();});
}

