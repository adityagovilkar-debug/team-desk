/* ===================== SYNC v2 — the call as an instrument =====================
   Syncs are most of the use, so the call gets an instrument of its own: a header that
   says how far through you are, what you've captured, how long you've been on and
   what's next; keys so the hands stay on the keyboard; a "last time" pane so a call
   starts where the previous one ended; and a close sheet that keeps what changed. */
let syncKeyNav=false;   /* a J/K move leaves focus off the note, so the next J/K still works */
/* the open ticket pane's "keep what's typed" — called before ANY move, rather than
   trusting the field's blur event, which doesn't fire in every case */
let capDraftSave=null;
/* the pending tickets in the order the queue shows them — epic groups kept together,
   each ordered by its most urgent ticket. keepId stays listed even if covered, so
   "the one after this" can be found from a ticket just marked covered. */
function queueOrder(s,keepId){
  const q=queueFor(s.team),cov=new Set(s.covered.filter(c=>c.done).map(c=>c.ticketId));
  const listed=q.filter(x=>!cov.has(x.t.id)||x.t.id===keepId),blocks=[],byEpic={};
  listed.forEach(x=>{const e=x.t.epicId?epicById(x.t.epicId):null;
    if(e){(byEpic[e.id]=byEpic[e.id]||{epic:e,items:[]}).items.push(x);}
    else blocks.push({kind:"t",score:x.score,x});});
  Object.values(byEpic).forEach(g=>blocks.push({kind:"e",score:Math.max(...g.items.map(i=>i.score)),epic:g.epic,items:g.items}));
  blocks.sort((a,b)=>b.score-a.score);
  return {blocks,pending:q.filter(x=>!cov.has(x.t.id)),done:q.filter(x=>cov.has(x.t.id)),
    ids:blocks.flatMap(b=>b.kind==="t"?[b.x.t.id]:b.items.map(i=>i.t.id))};
}
function stepQueue(s,fromId,dir){
  const cov=new Set(s.covered.filter(c=>c.done).map(c=>c.ticketId));
  const ids=queueOrder(s,fromId).ids.filter(id=>id===fromId||!cov.has(id));
  const rest=ids.filter(id=>id!==fromId);
  if(!rest.length){syncSelect(null);if(!queueOrder(s).pending.length)toast("All covered ✓");return;}
  const i=ids.indexOf(fromId);
  let j=i<0?(dir>0?0:ids.length-1):(i+dir+ids.length)%ids.length;
  if(ids[j]===fromId)j=(j+dir+ids.length)%ids.length;
  syncSelect("ticket",ids[j]);
}
function syncStep(s,dir,byKey){
  if(capDraftSave)capDraftSave();
  const a=document.activeElement;if(a&&a!==document.body&&a.blur)a.blur();
  syncKeyNav=!!byKey;stepQueue(s,syncFocusId,dir);
}
/* the previous CLOSED call with this team, by date then creation */
function syncKey(x){return (x.date||"")+"|"+String(x.createdAt||0).padStart(15,"0");}
function previousSync(s){
  return state.syncs.filter(x=>x.team===s.team&&x.id!==s.id&&x.closed&&syncKey(x)<syncKey(s))
    .sort((a,b)=>syncKey(a)<syncKey(b)?1:-1)[0]||null;
}
function syncBaseline(team){
  const t={};
  state.tickets.forEach(x=>{if(x.team===team&&isOpen(x)){const lp=latestPromise(x);
    t[x.id]={st:x.myStatus,eta:lp?lp.eta:"",h:openHurdles(x).map(h=>h.id)};}});
  return {at:Date.now(),t};
}
/* What changed on the tickets during the call. With a baseline it also catches what
   was changed on the full ticket page mid-call; without one (a call started before
   this existed) it uses what was captured in the call itself. */
function syncRecap(s){
  const B=s.baseline,R={status:[],etas:[],hRaised:[],hCleared:[],closed:[],added:[]};
  state.tickets.forEach(t=>{
    const b=B&&B.t?B.t[t.id]:null;
    promisesInOrder(t).forEach((p,i,arr)=>{if(p.syncId!==s.id)return;
      const prev=i>0?arr[i-1].eta:"";R.etas.push({id:t.id,eta:p.eta,prev,slip:!!(prev&&p.eta&&p.eta>prev)});});
    t.hurdles.forEach(h=>{const txt=h.text||HURDLE_KINDS[h.kind].label;
      if(h.syncId===s.id||(b&&!h.resolvedOn&&!b.h.includes(h.id)))R.hRaised.push({id:t.id,text:txt});
      if(h.clearedSyncId===s.id||(b&&h.resolvedOn&&b.h.includes(h.id)))R.hCleared.push({id:t.id,text:txt});});
    if(b&&b.st!==t.myStatus){if(t.myStatus==="done")R.closed.push(t.id);else R.status.push({id:t.id,from:b.st,to:t.myStatus});}
    if(B&&!b&&t.team===s.team&&isOpen(t)&&(t.createdAt||0)>=B.at)R.added.push(t.id);});
  return R;
}
function syncCaptured(s){
  let updates=0,etas=0,hRaised=0,hCleared=0;
  state.tickets.forEach(t=>{t.updates.forEach(u=>{if(u.syncId===s.id)updates++;});
    t.promises.forEach(p=>{if(p.syncId===s.id)etas++;});
    t.hurdles.forEach(h=>{if(h.syncId===s.id)hRaised++;if(h.clearedSyncId===s.id)hCleared++;});});
  return {updates,etas,hRaised,hCleared,notes:state.mentions.filter(m=>m.syncId===s.id).length};
}
function durTxt(ms){const m=Math.max(1,Math.round(ms/60000));return m<60?m+" min":Math.floor(m/60)+" h "+p2(m%60);}
function syncElapsed(s){
  if(!s.startedAt||(s.closed&&!s.closedAt))return "—";
  const ms=Math.max(0,(s.closed?s.closedAt:Date.now())-s.startedAt);
  if(ms>6*3600000)return s.closed?durTxt(ms):"since "+new Date(s.startedAt).toTimeString().slice(0,5);
  const t=Math.floor(ms/1000),h=Math.floor(t/3600),m=Math.floor(t%3600/60);
  return (h?h+":"+p2(m):p2(m))+":"+p2(t%60);
}
function lastTimeLine(p){
  const C=syncCaptured(p),R=p.recap,bits=[];
  if(C.updates)bits.push(C.updates+" said");
  const et=R?R.etas.length:C.etas,sl=R?R.etas.filter(x=>x.slip).length:0;
  if(et)bits.push(et+" ETA"+(et===1?"":"s")+(sl?" ("+sl+" slipped)":""));
  if(R&&R.closed.length)bits.push(R.closed.length+" closed");
  const hr=R?R.hRaised.length:C.hRaised;if(hr)bits.push(hr+" hurdle"+(hr===1?"":"s"));
  const oa=p.actions.filter(a=>!a.done).length;if(oa)bits.push(oa+" action"+(oa===1?"":"s")+" open");
  return bits.join(" · ")||"nothing captured on tickets";
}
/* the most recent earlier roll-call of this team that noted what the incidents were */
function lastRollLines(team,cur){
  const k=x=>(x.date||"")+"|"+String(x.createdAt||0).padStart(15,"0");
  return state.rollcalls.filter(r=>r.team===team&&r.incidents.items.length&&(!cur||(r.id!==cur.id&&k(r)<k(cur))))
    .sort((a,b)=>k(a)<k(b)?1:-1)[0]||null;
}
function recapHTML(R){
  if(!R)return "";
  const L=id=>{const t=ticketByRef(id);return t?`<span class="mono">${esc(t.ticketId||"—")}</span> ${esc(clip(t.title||"",56))}`:null;};
  const SL=k=>MY_STATUS[k]?MY_STATUS[k].label:k,rows=[];
  R.closed.forEach(id=>{const l=L(id);if(l)rows.push(["good","Closed",l]);});
  R.status.forEach(x=>{const l=L(x.id);if(l)rows.push(["","Status",l+` <span class="faint">${esc(SL(x.from))} →</span> <b>${esc(SL(x.to))}</b>`]);});
  R.etas.forEach(x=>{const l=L(x.id);if(l)rows.push([x.slip?"bad":"","ETA",l+` → <b>${fmtDate(x.eta)}</b>${x.prev?` <span class="faint">was ${fmtDate(x.prev)}</span>`:""}${x.slip?` <span class="warnchip bad">slipped</span>`:""}`]);});
  R.hRaised.forEach(x=>{const l=L(x.id);if(l)rows.push(["warn","Hurdle",l+` — ${esc(x.text)}`]);});
  R.hCleared.forEach(x=>{const l=L(x.id);if(l)rows.push(["good","Cleared",l+` — ${esc(x.text)}`]);});
  R.added.forEach(id=>{const l=L(id);if(l)rows.push(["","New",l]);});
  if(!rows.length)return `<p class="faint" style="font-size:12px;margin:0">Nothing changed on the tickets.</p>`;
  return `<div class="recap">${rows.map(([c,k,h])=>`<div class="rcp ${c}"><span class="rk">${k}</span><span class="rv">${h}</span></div>`).join("")}</div>`;
}
function capChip(n,label){return `<span class="capc ${n?"on":""}"><b>${n}</b> ${label}${n===1?"":"s"}</span>`;}
function syncHeadHTML(s,O){
  const all=O.pending.length+O.done.length,C=syncCaptured(s),rc=rollcallForSync(s.id);
  const nx=O.ids.find(id=>id!==syncFocusId),nt=nx?ticketByRef(nx):null;
  return `<div class="shead">
    <div class="sh-l">
      <div class="sh-no">${s.closed?`<span class="sh-state">closed</span>`:`<span class="sh-live"><i></i>live</span>`}${teamPill(s.team)}<span>${fmtDate(s.date)}</span></div>
      <div class="sh-title" id="sh-title" title="Click to rename">${esc(s.title||"(untitled sync)")}</div>
      <div class="sh-btns">
        <button class="sm" id="sq-new">＋ Ticket</button>
        <button class="sm" id="sq-ment">＋ Incident note</button>
        <button class="sm" id="sq-agenda" title="Park a point for a later sync">Point to raise</button>
        <button class="sm" id="sq-notes" title="Points, actions, notes (N)">Notes</button>
        <button class="sm" id="sq-keys" title="Keys (?)">Keys</button>
        ${s.closed?`<button class="sm" id="sq-reopen">Reopen</button>`:`<button class="sm go" id="sq-close">Close sync</button>`}</div></div>
    <div class="sh-cov" title="${O.done.length} of ${all} tickets covered">
      <div class="k">Covered</div>
      <div class="sh-dots">${O.done.map(()=>`<i class="on"></i>`).join("")}${O.ids.map(id=>`<i class="${id===syncFocusId?"cur":""}"></i>`).join("")}</div>
      <div class="v">${O.done.length}<small>of ${all} · ${O.pending.length} to go</small></div></div>
    <div class="sh-cap"><div class="k">Captured this call</div><div class="v">
      ${capChip(C.updates,"update")}${capChip(C.etas,"ETA")}${capChip(C.hRaised,"hurdle")}${C.hCleared?capChip(C.hCleared,"cleared"):""}${capChip(s.actions.length,"action")}${capChip(C.notes,"incident note")}
      <span class="capc ${rc&&rc.recorded?"on":""}">roll-call ${rc&&rc.recorded?"✓":"—"}</span></div></div>
    <div class="sh-time"><div class="k">${s.closed?"Took":"On the call"}</div><div class="v" id="syncTimer">${syncElapsed(s)}</div></div>
    <div class="sh-next"><div class="k">Next up <kbd>J</kbd></div>${nt?`<button class="sh-nextbtn" id="sh-next" title="Next ticket (J, or Alt+↓ while typing)"><span class="mono">${esc(nt.ticketId||"—")}</span> ${esc(clip(nt.title||"",30))} ›</button>`
      :`<div class="v" style="font-size:12px;font-family:var(--sans)">${O.pending.length?"—":"All covered ✓"}</div>`}</div>
  </div>`;
}
function etaLedgerHTML(t){
  const ps=promisesInOrder(t).filter(p=>p.eta);
  if(!ps.length)return `<div class="etaled none"><span class="k">ETA</span><span>none given yet — ask for one <kbd>E</kbd></span></div>`;
  const cur=ps[ps.length-1],d=daysUntil(cur.eta),miss=promiseMissed(t),sl=slipCount(t);
  return `<div class="etaled ${miss?"bad":sl?"warn":""}"><span class="k">ETA</span><b>${fmtDate(cur.eta)}</b>
    <span class="ed">${t.myStatus==="done"?"":miss?(-d)+" d past":d===0?"today":d>0?"in "+d+" d":""}</span>
    ${ps.length>1?`<span class="eh">before that ${ps.slice(0,-1).reverse().slice(0,4).map(p=>fmtDate(p.eta)).join(" · ")}</span>`:""}
    ${sl?`<span class="es">${sl}× slipped</span>`:""}</div>`;
}
function capStatusSeg(t){return `<div class="seg" id="cap-seg">${Object.entries(MY_STATUS).map(([k,v])=>
  `<button data-cs="${k}" class="${k===t.myStatus?"on":""}" style="--pen:${MY_PEN[k]}"><i></i>${esc(v.label.split(" /")[0])}</button>`).join("")}</div>`;}
function openSyncKeys(){
  const root=document.getElementById("modalRoot");
  const K=[["J / K","next / previous ticket"],["Alt+↓ / Alt+↑","the same, while typing"],["U","type what they said"],
    ["Ctrl+Enter","mark covered while typing"],["C","mark covered"],["E","new ETA"],["H","add a hurdle"],["A","add an action"],
    ["R","roll-call"],["L","last time"],["N","notes, points & actions"],["Esc","leave a field so the letter keys work"],["?","this sheet"]];
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:440px"><h2>Keys in a sync</h2>
    <div class="keysheet">${K.map(([k,d])=>`<div><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join("")}</div>
    <div class="modal-foot"><button class="primary" id="ks-x">Done</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#ks-x").onclick=close;
  root.querySelector(".modal-bg").onclick=e=>{if(e.target.classList.contains("modal-bg"))close();};
}
/* a change that can be taken back: the toast carries an Undo for a few seconds */
function toastUndo(m,undo){
  const t=document.getElementById("toast");t.textContent=m+"  ";
  const b=document.createElement("button");b.className="tundo";b.textContent="Undo";
  b.onclick=()=>{undo();t.className="toast";renderApp();};t.appendChild(b);
  t.className="toast show undo";clearTimeout(toast._t);toast._t=setTimeout(()=>t.className="toast",6000);
}
/* the previous call with this team, read back: what changed, what they said, what they
   read out, what was agreed */
function renderLastTime(host,s){
  const p=previousSync(s);
  if(!p){host.innerHTML=`<div class="capture-head"><div style="flex:1"><h2>Last time</h2></div><button class="sm" id="lt-back">← Queue</button></div>
    <p class="faint">This is the first closed sync for ${esc(teamOf(s.team).name)} — from the next one, this shows what happened in the call before.</p>`;
    host.querySelector("#lt-back").onclick=()=>syncSelect(null);return;}
  const said=[];state.tickets.forEach(t=>t.updates.forEach(u=>{if(u.syncId===p.id)said.push({t,u});}));
  said.sort((a,b)=>a.u.ts-b.u.ts);
  const prc=rollcallForSync(p.id),rc=rollcallForSync(s.id);
  const decs=state.decisions.filter(d=>d.syncId===p.id),ments=state.mentions.filter(m=>m.syncId===p.id);
  const FU={still:"still there",gone:"gone",ask:"asked"};
  host.innerHTML=`
    <div class="capture-head"><div style="flex:1;min-width:0">
        <div class="dh-id"><span class="mono" style="color:var(--accent2)">⟲ LAST TIME</span>${teamPill(p.team)}
          <span class="faint" style="font-weight:400">${fmtDate(p.date)}${p.startedAt&&p.closedAt?" · "+durTxt(p.closedAt-p.startedAt)+" call":""}</span></div>
        <h2>${esc(p.title||"Previous sync")}</h2>
        <div class="faint" style="font-size:12px;margin-top:4px">Where the last ${esc(teamOf(p.team).name)} call left off — so this one can pick it up.</div></div>
      <button class="sm" id="lt-open" title="Open that call's full record">That call ↗</button>
      <button class="sm" id="lt-back">← Queue</button></div>
    ${p.recap?`<div class="sec-title"><h3>What changed on the tickets</h3><div class="ln"></div></div>${recapHTML(p.recap)}`:""}
    <div class="sec-title"><h3>What they said</h3><div class="ln"></div><span class="faint" style="font-size:11px">${said.length}</span></div>
    ${said.length?said.map(x=>`<div class="ltsaid ${isOpen(x.t)&&x.t.team===s.team?"go":""}" data-ltgo="${esc(x.t.id)}">
        <div class="lt-top"><span class="mono">${esc(x.t.ticketId||"—")}</span><span class="lt-tt">${esc(x.t.title||"")}</span>
          ${isOpen(x.t)?"":`<span class="pill ${MY_STATUS[x.t.myStatus].cls}">${MY_STATUS[x.t.myStatus].label}</span>`}</div>
        <div class="lt-tx">${linkify(x.u.text)}</div></div>`).join("")
      :`<p class="faint" style="font-size:12px;margin:0">Nothing was captured on tickets in that call.</p>`}
    ${prc?`<div class="sec-title"><h3>What they read out</h3><div class="ln"></div></div>
      <p style="font-size:12.5px;margin:0 0 8px">${prc.recorded?rollSummaryLine(prc):`<span class="faint">numbers not confirmed in that call</span>`}</p>
      ${prc.incidents.items.length?`<div class="ltinc">${prc.incidents.items.map(it=>{const f=rc&&rc.incidents.followups[it.id];
        return `<div class="li"><span class="dotm"></span><span class="lt">${esc(it.text)}</span>${f?`<span class="warnchip ${f.state==="gone"?"good":f.state==="ask"?"info":""}">${FU[f.state]} today</span>`:""}${f&&f.answer?`<div class="la">↳ ${esc(f.answer)}</div>`:""}</div>`;}).join("")}
        <button class="sm" id="lt-roll" style="margin-top:8px">Follow them up in today's roll-call ›</button></div>`:""}
      ${prc.note?`<div class="rcl-note">They said: “${esc(prc.note)}”</div>`:""}`:""}
    ${p.points.length?`<div class="sec-title"><h3>Points raised</h3><div class="ln"></div></div>
      ${p.points.map(x=>`<div class="point" style="cursor:default"><span class="pby faint" style="border:0">${esc(x.by||"")}</span><div class="ptx">${linkify(x.text||"")}</div></div>`).join("")}`:""}
    ${p.actions.length?`<div class="sec-title"><h3>Action points</h3><div class="ln"></div></div>
      ${p.actions.map(a=>`<div class="ltact ${a.done?"done":""}"><span class="chk ${a.done?"done":""}"></span><span class="at">${esc(a.text||"(untitled)")}</span>
        <span class="faint">${esc(a.owner||"")}${a.due?" · "+fmtDate(a.due):""}</span>${a.resolution?`<div class="la">↳ ${esc(a.resolution)}</div>`:""}</div>`).join("")}`:""}
    ${decs.length?`<div class="sec-title"><h3>Decided</h3><div class="ln"></div></div>
      ${decs.map(d=>`<div class="decrow"><span class="dc-date">${fmtDate(d.date)}</span><div class="dc-t" style="flex:1">${linkify(d.text)}</div><span class="dc-by">${esc(d.by)}</span></div>`).join("")}`:""}
    ${ments.length?`<div class="sec-title"><h3>Incident notes from that call</h3><div class="ln"></div></div>
      ${ments.map(m=>`<div class="ltsaid go" data-ltmn="${esc(m.id)}"><div class="lt-top"><span class="lt-tt">${esc(m.title||"(unnamed incident)")}</span>
        <span class="pill ${MENTION_STATUS[m.status].cls}">${esc(MENTION_STATUS[m.status].label)}</span></div>
        ${m.what?`<div class="lt-tx">${esc(m.what)}</div>`:`<div class="lt-tx faint">no close-out yet</div>`}</div>`).join("")}`:""}`;
  host.querySelector("#lt-back").onclick=()=>syncSelect(null);
  host.querySelector("#lt-open").onclick=()=>openCall("sync",p.id);
  const lr=host.querySelector("#lt-roll");if(lr)lr.onclick=()=>syncSelect("rollcall");
  host.querySelectorAll("[data-ltgo]").forEach(el=>el.onclick=()=>{const t=ticketByRef(el.dataset.ltgo);
    if(t&&isOpen(t)&&t.team===s.team)syncSelect("ticket",t.id);else toast("That one isn't in today's queue — open it from Tickets");});
  host.querySelectorAll("[data-ltmn]").forEach(el=>el.onclick=()=>syncSelect("mention",el.dataset.ltmn));
}
/* ---- roll-call: what the incidents were, and last time's ---- */
function rollLinesHtml(r){
  const L=r.incidents,pl=lastRollLines(r.team,r),P=pl?pl.incidents.items:[];
  return `<div class="rc-lines">
    <div class="rcl-h"><b>What they were</b> <span class="faint">— one line each, only if there's time</span></div>
    ${L.items.map(it=>`<div class="rcl-row"><span class="rcl-dot ${it.from?"carried":""}" title="${it.from?"still there from last time":""}"></span>
      <input data-rcl="${esc(it.id)}" value="${esc(it.text)}" placeholder="what was it?"><button class="ghost sm" data-rcldel="${esc(it.id)}" title="Remove">✕</button></div>`).join("")}
    <div class="rcl-row add"><span class="rcl-dot add"></span><input id="rcl-new" placeholder="add one — e.g. SSO certificate expired on QA, renewed Tuesday  (Enter)"></div>
    ${P.length?`<div class="rcl-h prev"><b>Last time</b> · ${fmtDate(pl.date)} <span class="faint">— the count can stay the same while these change</span></div>
      ${P.map(it=>{const f=L.followups[it.id]||{};return `<div class="rcl-prev ${f.state||""}" data-rcp="${esc(it.id)}">
        <div class="rcl-pt"><span class="rcl-t">${esc(it.text)}</span>
          <span class="rcl-btns"><button class="sm ${f.state==="still"?"on":""}" data-fu="still" title="Still open — carried into this call's list">Still there</button><button class="sm ${f.state==="gone"?"on":""}" data-fu="gone" title="Closed since">Gone</button><button class="sm ${f.state==="ask"?"on":""}" data-fu="ask" title="Ask about it — and keep the answer">Ask</button></span></div>
        ${f.state==="ask"?`<input class="rcl-ans" data-fuans="${esc(it.id)}" value="${esc(f.answer||"")}" placeholder="what did they say about it?">`:""}
      </div>`;}).join("")}
      ${pl.note?`<div class="rcl-note">They said then: “${esc(pl.note)}”</div>`:""}`:""}
  </div>`;
}
function wireRollLines(host,r){
  const ln=r.incidents,pl=lastRollLines(r.team,r);
  /* lines are information, not the numbers — they never mark the roll-call recorded */
  const redraw=()=>{const el=host.querySelector(".rc-lines");if(!el)return;el.outerHTML=rollLinesHtml(r);wireRollLines(host,r);};
  host.querySelectorAll("[data-rcl]").forEach(i=>i.onchange=()=>{const it=ln.items.find(x=>x.id===i.dataset.rcl);if(!it)return;
    it.text=i.value.trim();if(!it.text)ln.items=ln.items.filter(x=>x!==it);touch(r);redraw();});
  host.querySelectorAll("[data-rcldel]").forEach(b=>b.onclick=()=>{const it=ln.items.find(x=>x.id===b.dataset.rcldel);if(!it)return;
    ln.items=ln.items.filter(x=>x!==it);
    if(it.from&&ln.followups[it.from]&&ln.followups[it.from].state==="still")delete ln.followups[it.from];
    touch(r);redraw();});
  const nw=host.querySelector("#rcl-new");
  if(nw)nw.onkeydown=e=>{if(e.key!=="Enter")return;e.preventDefault();const v=nw.value.trim();if(!v)return;
    ln.items.push({id:uid(),text:v,from:""});touch(r);redraw();const n2=host.querySelector("#rcl-new");if(n2)n2.focus();};
  host.querySelectorAll("[data-rcp]").forEach(row=>{const pid=row.dataset.rcp,pit=pl?pl.incidents.items.find(x=>x.id===pid):null;if(!pit)return;
    row.querySelectorAll("[data-fu]").forEach(b=>b.onclick=()=>{const st=b.dataset.fu,cur=ln.followups[pid]||{state:"",answer:""};
      if(cur.state==="still")ln.items=ln.items.filter(x=>x.from!==pid);
      if(cur.state===st){if(cur.answer)ln.followups[pid]={state:"ask",answer:cur.answer};else delete ln.followups[pid];
        if(st==="ask"&&!cur.answer)delete ln.followups[pid];}
      else{ln.followups[pid]={state:st,answer:cur.answer||""};
        if(st==="still")ln.items.push({id:uid(),text:pit.text,from:pid});}
      touch(r);redraw();if(st==="ask"){const a=host.querySelector(`[data-fuans="${pid}"]`);if(a)a.focus();}});
    const an=row.querySelector("[data-fuans]");
    if(an)an.onchange=()=>{ln.followups[pid]={state:"ask",answer:an.value.trim()};touch(r);};});
}
/* ---- Today's agenda: one ordered list for the day ---- */
function whenTxt(d){return d==null?"":d<0?(-d)+" d late":d===0?"today":d===1?"tomorrow":DAYS[new Date(addDays(d)+"T00:00:00").getDay()];}
function agendaItems(){
  const out=[];
  state.settings.teams.forEach(tm=>{
    const live=state.syncs.find(x=>!x.closed&&x.team===tm.id),nx=nextSyncFor(tm.id);
    if(!live&&!(nx&&nx.inDays===0))return;
    const q=queueFor(tm.id).length,ag=agendaFor(tm.id).length,mn=openMentions(tm.id).length,pl=lastRollLines(tm.id,null);
    out.push({k:"sync",ord:0,pen:"var(--pen-4)",when:live?"live":"today",text:(live?"Resume the ":"")+tm.name+" sync",
      sub:[q+" ticket"+(q===1?"":"s")+" to ask about",ag?ag+" point"+(ag===1?"":"s")+" to raise":"",
        mn?mn+" incident note"+(mn===1?"":"s")+" to chase":"",pl?pl.incidents.items.length+" incident"+(pl.incidents.items.length===1?"":"s")+" from last time":""].filter(Boolean).join(" · "),
      btn:live?"Resume":"Start",go:()=>live?openCall("sync",live.id):startSync(tm.id)});});
  openActionsAll().forEach(x=>{const a=x.action;if(!a.due)return;const d=daysUntil(a.due);if(d>2)return;
    const mine=!a.owner||/^me$/i.test(a.owner.trim());
    out.push({k:"act",ord:d<0?1:2,d,mine,pen:"var(--pen-5)",when:whenTxt(d),late:d<0,text:a.text||"(untitled action)",
      sub:(a.owner||"unassigned")+" · from "+(x.owner.title||"a call"),btn:"✓ Done",doneMsg:"Action point done",
      done:()=>{a.done=true;touch(x.owner);},undo:()=>{a.done=false;touch(x.owner);},go:()=>openCall(x.kind,x.owner.id)});});
  state.tickets.filter(isOpen).forEach(t=>{const lp=latestPromise(t);if(!lp||!lp.eta)return;const d=daysUntil(lp.eta);if(d<-7||d>1)return;
    let added=null;
    out.push({k:"eta",ord:d<0?1:3,d,pen:d<0?"var(--bad)":"var(--pen-2)",when:whenTxt(d),late:d<0,text:ticketLabel(t),
      sub:(d<0?"ETA passed":"they promised it "+(d===0?"today":"tomorrow"))+" · "+teamOf(t.team).name+(slipCount(t)?" · "+slipCount(t)+"× slipped":""),
      btn:"Ask next sync",doneMsg:"Parked for the next "+teamOf(t.team).name+" sync",
      done:()=>{added=normAgenda({team:t.team,ticketId:t.id,text:"ETA "+fmtDate(lp.eta)+" — where is "+(t.ticketId||t.title)+"?"});state.agenda.push(added);markDirty();},
      undo:()=>{state.agenda=state.agenda.filter(z=>z!==added);markDirty();},go:()=>gotoTicket(t.id)});});
  pendingApprovals().forEach(a=>{const t=a.ticketId?ticketByRef(a.ticketId):null;const d=daysUntil(a.requestedOn);
    out.push({k:"appr",ord:3,d:0,pen:"var(--watch)",when:d<0?(-d)+" d waiting":"waiting",text:(a.title||(t?ticketLabel(t):"(untitled)")),
      sub:APPROVAL_KINDS[a.kind].label+" · "+teamOf(a.team).name+" · your sign-off",btn:"Open",
      go:()=>{effortTeam=a.team;effortTab="approvals";view="effort";renderApp();}});});
  state.risks.filter(riskNeedsReview).forEach(r=>{const d=daysUntil(r.reviewOn);let prev="";
    out.push({k:"risk",ord:d<0?1:2,d,pen:"var(--watch)",when:whenTxt(d),late:d<0,text:r.title||"(untitled risk)",
      sub:"risk review · "+RISK_SEV[r.severity].label+(r.owner?" · "+r.owner:""),btn:"Reviewed",doneMsg:"Next review in "+RISK_REVIEW_DAYS+" days",
      done:()=>{prev=r.reviewOn;r.reviewOn=addDays(RISK_REVIEW_DAYS);touch(r);},undo:()=>{r.reviewOn=prev;touch(r);},
      go:()=>{activeRiskId=r.id;view="risks";renderApp();}});});
  state.settings.teams.flatMap(tm=>openMentions(tm.id)).forEach(m=>{const age=mentionAge(m);
    out.push({k:"note",ord:age>=MENTION_CHASE_DAYS?1:4,d:-age,pen:"var(--watch)",when:age+" d",late:age>=MENTION_CHASE_DAYS,
      text:m.title||"(unnamed incident)",sub:"incident note · "+teamOf(m.team).name+" · no close-out yet",btn:"Open",
      go:()=>{activeMentionId=m.id;knowledgeTab="mentions";view="knowledge";renderApp();}});});
  {const yr=readableCopyDue();if(yr)out.push({k:"copy",ord:3,d:0,pen:"var(--ink-3)",when:"once a year",text:"A readable copy of "+yr,
    sub:"everything as plain Markdown files, readable without the app",btn:"Make it",go:()=>openReadableCopy()});}
  return out.sort((a,b)=>a.ord-b.ord||(a.d||0)-(b.d||0)||(b.mine?1:0)-(a.mine?1:0));
}
function agendaBlockHTML(items){
  return `<div class="ck-sech"><span class="ck-lbl">Agenda · ${items.length}</span></div>
  <div class="ck-unit ag-unit">${items.length?`<div class="agenda">${items.map((it,i)=>`<div class="ag-row" data-ag="${i}" style="--pen:${it.pen}"><i></i>
      <span class="ag-when ${it.late?"bad":""}">${esc(it.when)}</span>
      <span class="ag-main"><span class="ag-t">${esc(it.text)}</span>${it.sub?`<span class="ag-s">${esc(it.sub)}</span>`:""}</span>
      ${it.btn?`<button class="sm ${it.k==="sync"?"go":""}" data-agb="${i}">${esc(it.btn)}</button>`:""}</div>`).join("")}</div>`
    :`<div class="ck-empty">Nothing on today — no sync, and no actions, ETAs or reviews falling due.</div>`}</div>`;
}
function wireAgenda(host,items){
  host.querySelectorAll("[data-ag]").forEach(r=>r.onclick=e=>{if(e.target.closest("[data-agb]"))return;items[+r.dataset.ag].go();});
  host.querySelectorAll("[data-agb]").forEach(b=>b.onclick=e=>{e.stopPropagation();const it=items[+b.dataset.agb];
    if(it.done){it.done();renderApp();toastUndo(it.doneMsg||"Done",it.undo);}else it.go();});
}
/* ---- keys during a call ---- */
document.addEventListener("keydown",e=>{
  if(view!=="sync"||activeMeetingId||screenLocked||pendingEncrypted)return;
  if(typeof goPending!=="undefined"&&goPending&&Date.now()-goPending<1500)return;
  if(e.key.toLowerCase()==="g"&&!e.ctrlKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  const s=activeSync();if(!s)return;
  if(document.getElementById("modalRoot").firstElementChild)return;
  const tg=e.target,typing=/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName)||tg.isContentEditable;
  if(e.altKey&&!e.ctrlKey&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault();syncStep(s,e.key==="ArrowDown"?1:-1,false);return;}
  if(typing){if(e.key==="Escape"&&!e.defaultPrevented)tg.blur();return;}
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const click=sel=>{const b=document.querySelector(sel);if(b)b.click();};
  const focus=sel=>{const el=document.querySelector(sel);if(el)el.focus();};
  const map={j:()=>syncStep(s,1,true),k:()=>syncStep(s,-1,true),
    c:()=>{const b=document.querySelector("#cap-save");if(!b)return;if(b.dataset.covered==="1")toast("Already covered");else b.click();},
    u:()=>focus("#cap-said"),e:()=>focus("#cap-eta"),h:()=>click("#cap-hurdle"),a:()=>click("#cap-action"),
    r:()=>syncSelect("rollcall"),n:()=>syncSelect(null),
    l:()=>{if(previousSync(s))syncSelect("lasttime");else toast("No earlier sync with this team yet");},"?":()=>openSyncKeys()};
  const fn=map[e.key==="?"?"?":e.key.toLowerCase()];
  if(fn){e.preventDefault();fn();}
});

function renderSync(){
  const wrap=document.getElementById("syncwrap");
  if(!wrap){renderApp();return;}   /* not on the sync screen yet — draw the whole view */
  wrap.classList.remove("v2");capDraftSave=null;
  if(activeMeetingId){renderMeetingDetail(wrap);return;}
  const s=activeSync();
  if(!s){renderSyncPicker(wrap);return;}
  /* a call opened before the timer and the baseline existed starts both now */
  if(!s.closed&&!s.startedAt)s.startedAt=Date.now();
  if(!s.closed&&!s.baseline)s.baseline=syncBaseline(s.team);
  const O=queueOrder(s),pending=O.pending,done=O.done;
  const coveredIds=new Set(done.map(x=>x.t.id));
  const carried=carriedActions(s.team,s.id);
  const focus=syncFocusId?ticketByRef(syncFocusId):null;
  const prev=previousSync(s),rc=rollcallForSync(s.id);
  const pl=lastRollLines(s.team,rc||{id:"",date:s.date,createdAt:Date.now()});
  const asks=rc?Object.values(rc.incidents.followups).filter(f=>f.state==="ask"&&!f.answer).length:0;
  wrap.classList.add("v2");
  wrap.innerHTML=`${syncHeadHTML(s,O)}
    <div class="sbody">
    <div class="queue"><div class="queue-list" id="qlist">
        ${prev?`<div class="qrow lasttime ${syncPane==="lasttime"?"active":""}" data-qlast="1">
          <div class="qtop"><span class="ltbadge">⟲ last time</span><span style="margin-left:auto"></span><span class="qid">${fmtDate(prev.date)}</span></div>
          <div class="qtitle" style="white-space:normal">${esc(lastTimeLine(prev))}</div></div>`:""}
        <div class="qrow rollcall ${syncPane==="rollcall"?"active":""}" data-qroll="1">
          <div class="qtop"><span class="rcbadge">📊 roll-call</span><span style="margin-left:auto"></span>
            ${rc&&rc.recorded?`<span class="qtick">✓</span>`:`<span class="warnchip">not recorded</span>`}</div>
          <div class="qtitle">${rc&&rc.recorded?rollTotal(rc.demands)+" demands · "+rollTotal(rc.incidents)+" incidents":"Their numbers by status"}</div>
          <div class="qwhy"><span class="warnchip info">${(()=>{const p=lastRollcall(s.team,rc?rc.id:null);
              return p?"last call: "+rollTotal(p.demands)+" demands · "+rollTotal(p.incidents)+" incidents":"first one for this team";})()}</span>
            ${pl?`<span class="warnchip ${asks?"bad":""}">${pl.incidents.items.length} incident${pl.incidents.items.length===1?"":"s"} noted ${fmtDate(pl.date)}${asks?" · "+asks+" to ask":""}</span>`:""}</div>
        </div>
        ${(()=>{const om=openMentions(s.team);return om.length?`<div class="qsec">🔔 Incidents they mentioned (${om.length}) — what happened?</div>
          ${om.map(m=>`<div class="qrow mention ${m.id===syncMentionId&&syncPane==="mention"?"active":""}" data-qment="${esc(m.id)}">
            <div class="qtop"><span class="mnbadge">🔔 ${esc(MENTION_STATUS[m.status].label)}</span>
              ${m.ref?`<span class="qid">${esc(m.ref)}</span>`:""}
              <span style="margin-left:auto"></span>
              <span class="warnchip ${mentionAge(m)>=MENTION_CHASE_DAYS?"bad":""}">${mentionAge(m)}d</span></div>
            <div class="qtitle">${esc(m.title||"(unnamed incident)")}</div>
            <div class="qwhy">${m.area?`<span class="warnchip">${esc(m.area)}</span>`:""}
              <span class="warnchip info">mentioned ${fmtDate(m.mentionedOn)} — no close-out yet</span></div></div>`).join("")}`:"";})()}
        ${(()=>{const ag=agendaFor(s.team);return ag.length?`<div class="qsec">📋 To raise (${ag.length})</div>
          ${ag.map(a=>{const tk=a.ticketId?ticketByRef(a.ticketId):null;
            return `<div class="qrow agenda">
              <div class="qtop"><span class="agbadge">📋 to raise</span>
                ${tk?`<span class="qid" style="cursor:pointer" data-agjump="${esc(a.id)}" title="Open this demand">${esc(tk.ticketId||"ticket")}</span>`:""}
                <span style="margin-left:auto"></span>
                <button class="sm" data-agdone="${esc(a.id)}" title="Raised it — done">✓</button>
                <button class="ghost sm" data-agdel="${esc(a.id)}">✕</button></div>
              <div class="qtitle">${esc(a.text)}</div></div>`;}).join("")}`:"";})()}
        ${carried.length?`<div class="qsec">Still open (${carried.length}) — carried into every sync until closed</div>
          ${carried.map(c=>{const age=carriedAge(c),late=c.action.due&&daysUntil(c.action.due)<0;
            return `<div class="qrow carried" data-carry="${c.action.id}">
            <div class="qtop"><span class="tpbadge" style="color:var(--muted);border-color:var(--line2)">${clip(carriedLabel(c),30)}</span>
              <span style="margin-left:auto"></span>
              <button class="sm" data-cardone="${esc(c.owner.id)}:${esc(c.action.id)}" title="Close this out">✓</button></div>
            <div class="qtitle" style="white-space:normal">${esc(c.action.text)}</div>
            <div class="qwhy"><span class="warnchip">${esc(c.action.owner||"unassigned")}</span>
              ${c.action.due?`<span class="warnchip ${late?"bad":"info"}">due ${fmtDate(c.action.due)}</span>`:""}
              ${age>=7?`<span class="warnchip ${age>=21?"bad":""}">open ${age}d</span>`:""}</div></div>`;}).join("")}`:""}
        ${(()=>{const tg=tpsForTeam(s.team);return tg.length?`<div class="qsec">Talking points</div>
          ${tg.flatMap(x=>x.tps.map(tp=>`<div class="qrow tp">
            <div class="qtop"><span class="tpbadge">🗣 ${esc(x.p.name)}</span>
              <span style="margin-left:auto"></span>
              <button class="sm" data-tpdone="${esc(x.p.id)}:${esc(tp.id)}" title="Raised it — done">✓</button></div>
            <div class="qtitle">${esc(tp.text)}</div></div>`)).join("")}`:"";})()}
        ${pending.length?`<div class="qsec">Tickets (${pending.length})</div>`+O.blocks.map(b=>{
            if(b.kind==="t")return qrowHtml(b.x,false);
            return `<div class="qepic">
                <div class="qe-head" data-qepic="${esc(b.epic.id)}" title="Open all ${b.items.length} together">
                  <span class="qe-name">◆ ${esc(b.epic.name)}</span><span class="qe-n">${b.items.length}</span><span class="qe-go">open together →</span></div>
                <div class="qe-items">${b.items.map(x=>qrowHtml(x,false)).join("")}</div></div>`;}).join("")
          :`<div class="qsec">Tickets</div><p class="faint" style="font-size:12px;padding:6px 13px">${done.length?"All covered ✓":"No open tickets for this team."}</p>`}
        ${done.length?`<div class="qsec">Covered (${done.length})</div>`+done.map(x=>qrowHtml(x,true)).join(""):""}
    </div></div>
    <div class="capture" id="capture"></div></div>`;

  const on=(sel,fn)=>{const el=wrap.querySelector(sel);if(el)el.onclick=fn;};
  on("#sq-new",()=>openQuickAdd(s.team));
  on("#sq-ment",()=>syncSelect("mention",newMention(s.team,s.id).id));
  on("#sq-agenda",()=>openAgendaModal(s.team));
  on("#sq-notes",()=>syncSelect(null));
  on("#sq-keys",openSyncKeys);
  on("#sq-close",()=>closeSync(s));
  on("#sq-reopen",()=>{s.closed=false;s.closedAt=0;touch(s);renderSync();toast("Reopened");});
  on("#sh-next",()=>{syncKeyNav=false;stepQueue(s,syncFocusId,1);});
  on("#sh-title",e=>editInline(e.currentTarget,s.title,v=>{s.title=v;touch(s);renderSync();}));
  on("[data-qlast]",()=>syncSelect("lasttime"));
  on("[data-qroll]",()=>syncSelect("rollcall"));
  wrap.querySelectorAll("[data-qment]").forEach(r=>r.onclick=()=>syncSelect("mention",r.dataset.qment));
  wrap.querySelectorAll("[data-agdone]").forEach(b=>b.onclick=e=>{e.stopPropagation();
    const a=state.agenda.find(x=>x.id===b.dataset.agdone);a.done=true;a.doneOn=todayStr();
    s.points.push(normPoint({text:a.text,by:"(agenda)"}));   /* record it in the meeting notes */
    touch(s);markDirty();renderSync();toast("Raised ✓ — added to the notes");});
  wrap.querySelectorAll("[data-agdel]").forEach(b=>b.onclick=e=>{e.stopPropagation();
    state.agenda=state.agenda.filter(x=>x.id!==b.dataset.agdel);markDirty();renderSync();});
  wrap.querySelectorAll("[data-agjump]").forEach(el=>el.onclick=e=>{e.stopPropagation();
    syncSelect("ticket",state.agenda.find(x=>x.id===el.dataset.agjump).ticketId);});
  wrap.querySelectorAll("[data-q]").forEach(r=>r.onclick=()=>syncSelect("ticket",r.dataset.q));
  wrap.querySelectorAll("[data-qepic]").forEach(h=>h.onclick=()=>syncSelect("epic",h.dataset.qepic));
  wrap.querySelectorAll("[data-tpdone]").forEach(b=>b.onclick=e=>{e.stopPropagation();
    const [pid,tpid]=b.dataset.tpdone.split(":");
    const per=personById(pid);const tp=per.talkingPoints.find(x=>x.id===tpid);
    tp.done=true;tp.doneOn=todayStr();touch(per);renderSync();toast("Raised ✓");});
  wrap.querySelectorAll("[data-cardone]").forEach(b=>b.onclick=e=>{e.stopPropagation();
    const [oid,aid]=b.dataset.cardone.split(":");
    const owner=state.syncs.find(x=>x.id===oid)||state.meetings.find(x=>x.id===oid);
    if(!owner)return;
    const a=owner.actions.find(x=>x.id===aid);
    /* capture the outcome while it is being said, not later */
    askText("Closing this out",{label:"What was the outcome?",value:a.resolution||"",type:"textarea",ok:"Close it out"}).then(res=>{
      if(res===null)return;a.done=true;a.resolution=res;touch(owner);renderSync();toast("Closed ✓");});});
  wrap.querySelectorAll("[data-carry]").forEach(r=>r.onclick=()=>{syncSelect(null);
    setTimeout(()=>{const el=document.getElementById("act-"+r.dataset.carry);if(el)el.scrollIntoView({block:"center"});},30);});


  const gEpic=syncEpicId?epicById(syncEpicId):null;
  const cap=document.getElementById("capture");
  if(syncPane==="rollcall")renderRollcallCapture(cap,s);
  else if(syncPane==="lasttime")renderLastTime(cap,s);
  else if(syncPane==="mention")renderMentionCapture(cap,s,mentionById(syncMentionId));
  else if(gEpic)renderEpicCapture(cap,s,gEpic);
  else if(focus)renderCapture(cap,s,focus);
  else renderSyncNotes(cap,s);
  syncKeyNav=false;
  const cur=wrap.querySelector(".qrow.active");if(cur&&cur.scrollIntoView)cur.scrollIntoView({block:"nearest"});
}
function qrowHtml(x,covered){
  const t=x.t;
  return `<div class="qrow ${teamCls(t.team)} ${covered?"covered":""} ${t.id===syncFocusId?"active":""}" data-q="${t.id}">
    <div class="qtop"><span class="qid">${esc(t.ticketId||"—")}</span>
      <span class="pill ${MY_STATUS[t.myStatus].cls}">${MY_STATUS[t.myStatus].label}</span>
      ${covered?`<span class="qtick">✓</span>`:""}</div>
    <div class="qtitle">${esc(t.title||"(untitled)")}</div>
    <div class="qwhy">${x.rs.slice(0,3).map(r=>`<span class="warnchip ${r.cls}">${esc(r.txt)}</span>`).join("")}
      ${t.assignees.length?`<span class="warnchip info">${esc(t.assignees.map(personName).join(", "))}</span>`:""}
      ${subProg(t)?`<span class="warnchip info">☑ ${subProg(t).done}/${subProg(t).total}</span>`:""}</div>
  </div>`;
}
function renderCapture(host,s,t){
  const cov=s.covered.find(c=>c.ticketId===t.id),isCov=!!(cov&&cov.done);
  const lastUp=t.updates.length?t.updates.slice().sort((a,b)=>b.ts-a.ts)[0]:null;
  const oh=openHurdles(t),ep=t.epicId?epicById(t.epicId):null;
  host.innerHTML=`
    <div class="capture-head">
      <div style="flex:1;min-width:0">
        <div class="dh-id"><span style="color:${teamColor(t.team)}">${esc(t.ticketId||"—")}</span>${teamPill(t.team)}
          ${ep?`<span class="faint" style="font-weight:400">◆ ${esc(ep.code||ep.name)}</span>`:""}
          ${isCov?`<span class="warnchip good">✓ covered</span>`:""}</div>
        <h2>${esc(t.title||"(untitled)")}</h2>
        <div class="faint" style="font-size:12px;margin-top:4px">${t.assignees.length?esc(t.assignees.map(personName).join(", "))+" · ":""}${esc(t.priority)} · last heard ${lastUp?fmtTs(lastUp.ts):"never"}</div>
      </div>
      <button class="sm" id="cap-open" title="Open the full ticket">Full ticket ↗</button>
    </div>
    ${etaLedgerHTML(t)}
    ${etaRailHTML(t,"cap-rail")}
    ${lastUp?`<div class="lastsaid"><div class="ls-h">Last time they said · ${fmtTs(lastUp.ts)}</div>${linkify(lastUp.text)}</div>`:""}
    ${oh.length?`<div class="caph">${oh.map(h=>`<div class="caph-row">
        <span class="kindtag">${esc(HURDLE_KINDS[h.kind].label)}</span>
        <span class="caph-t">${esc(h.text||"(no detail)")}<span class="faint"> · ${h.owner?esc(h.owner)+" · ":""}${Math.max(0,-daysUntil(h.raisedOn))} d open</span></span>
        <input data-hres="${esc(h.id)}" placeholder="cleared how? (optional)">
        <button class="sm" data-hclr="${esc(h.id)}">✓ Cleared</button></div>`).join("")}</div>`:""}
    ${statusDisagrees(t)?`<div class="disagree">⚠ They have this as “${esc(t.theirStatus)}”, you have it as <b>${MY_STATUS[t.myStatus].label}</b>.</div>`:""}
    <div id="cap-gates"></div>
    <div class="field"><label>What did they say? <span class="faint" style="text-transform:none;letter-spacing:0">— kept as you move between tickets · <kbd>U</kbd></span></label>
      <textarea id="cap-said" style="min-height:96px" placeholder="Type as they talk.  Ctrl+Enter marks it covered · Alt+↓ next ticket · Esc then ? for all keys">${esc(cov&&cov.draft||"")}</textarea></div>
    <div class="capgrid">
      <div class="field"><label>My status</label>${capStatusSeg(t)}</div>
      <div class="field"><label>Their status</label><input id="cap-their" value="${esc(t.theirStatus)}" list="dl-their2" placeholder="In Progress"><datalist id="dl-their2">${theirStatusOptions()}</datalist></div>
      <div class="field"><label>New ETA <kbd>E</kbd></label><input type="date" id="cap-eta"></div>
    </div>
    <div class="row cap-tools">
      <button id="cap-hurdle">🚧 Hurdle <kbd>H</kbd></button>
      <button id="cap-action">⚑ Action <kbd>A</kbd></button>
      <button id="cap-poc">👤 POC</button>
      <button id="cap-dec">🧭 Decision</button></div>
    <div class="capx" id="cap-hform" hidden>
      <select id="cap-hk">${Object.entries(HURDLE_KINDS).map(([k,v])=>`<option value="${k}">${esc(v.label)}</option>`).join("")}</select>
      <input id="cap-ht" placeholder="What's in the way?">
      <input id="cap-ho" placeholder="who's blocking" style="flex:0 0 150px">
      <button class="primary sm" id="cap-hadd">Add hurdle</button></div>
    <div class="capx" id="cap-aform" hidden>
      <input id="cap-at" placeholder="What needs doing?">
      <input id="cap-ao" value="Me" placeholder="owner" style="flex:0 0 120px">
      <input type="date" id="cap-ad" style="flex:0 0 150px">
      <button class="primary sm" id="cap-aadd">Add action</button></div>
    <div class="row cap-go">
      <button class="${isCov?"":"go"}" id="cap-save" data-covered="${isCov?1:0}" style="flex:1">${isCov?"↩ Reopen — mark not covered":"✓ Mark covered"}</button>
      <button id="cap-prev" title="Previous ticket (K)" style="flex:0 0 auto">‹ Prev</button>
      <button id="cap-next" title="Next ticket (J)" style="flex:0 0 auto">Skip ›</button>
    </div>
    <p class="faint" style="font-size:11.5px;margin-top:12px">Marking covered writes your note and any new ETA to the ticket, then moves to the next one. Moving between tickets never marks anything covered.</p>`;

  const q=x=>host.querySelector(x);
  mountEtaRail(host,t,"cap-rail");
  renderGateStrip(q("#cap-gates"),t,()=>{draftSave();renderSync();});
  const said=q("#cap-said");
  if(!syncKeyNav)said.focus();
  capDraftSave=()=>draftSave();
  function draftSave(){
    let c=s.covered.find(x=>x.ticketId===t.id);
    if(!c){if(!said.value)return;c={ticketId:t.id,draft:"",done:false};s.covered.push(c);}
    if(c.draft!==said.value){c.draft=said.value;touch(s);}
  }
  said.onblur=draftSave;
  q("#cap-open").onclick=()=>{draftSave();gotoTicket(t.id);};
  host.querySelectorAll("[data-cs]").forEach(b=>b.onclick=()=>{if(b.dataset.cs===t.myStatus)return;draftSave();
    setStatus(t,b.dataset.cs);touch(t);renderSync();});
  q("#cap-their").onchange=e=>{t.theirStatus=e.target.value.trim();touch(t);};
  q("#cap-dec").onclick=()=>{draftSave();openDecisionModal({ticketId:t.id,syncId:s.id});};
  q("#cap-poc").onclick=()=>{draftSave();openContactModal(t);};
  /* hurdles and actions are added here, in the call — no detour to the full ticket */
  const toggle=(id,first)=>{const f=q(id),other=q(id==="#cap-hform"?"#cap-aform":"#cap-hform");other.hidden=true;
    f.hidden=!f.hidden;if(!f.hidden)q(first).focus();};
  q("#cap-hurdle").onclick=()=>toggle("#cap-hform","#cap-ht");
  q("#cap-action").onclick=()=>toggle("#cap-aform","#cap-at");
  const addH=()=>{const tx=q("#cap-ht").value.trim();if(!tx){toast("What's in the way?",true);return;}draftSave();
    t.hurdles.push(normHurdle({text:tx,kind:q("#cap-hk").value,owner:q("#cap-ho").value.trim(),syncId:s.id}));
    const was=t.myStatus;if(was!=="done"&&was!=="blocked")setStatus(t,"blocked");
    touch(t);renderSync();toast("Hurdle added"+(was!=="done"&&was!=="blocked"?" — status → Blocked":""));};
  q("#cap-hadd").onclick=addH;
  ["#cap-ht","#cap-ho"].forEach(id=>q(id).onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();addH();}});
  const addA=()=>{const tx=q("#cap-at").value.trim();if(!tx){toast("What's the action?",true);return;}draftSave();
    const text=t.ticketId&&!tx.includes(t.ticketId)?t.ticketId+" — "+tx:tx;
    s.actions.push(normAction({text,owner:q("#cap-ao").value.trim(),due:q("#cap-ad").value,fromSyncId:s.id}));
    touch(s);renderSync();toast("Action added — it carries into later syncs until done");};
  q("#cap-aadd").onclick=addA;
  ["#cap-at","#cap-ao"].forEach(id=>q(id).onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();addA();}});
  host.querySelectorAll("[data-hclr]").forEach(b=>b.onclick=()=>{draftSave();
    const h=t.hurdles.find(x=>x.id===b.dataset.hclr);if(!h)return;
    const how=host.querySelector(`[data-hres="${h.id}"]`);
    h.resolvedOn=todayStr();h.clearedSyncId=s.id;if(how&&how.value.trim())h.resolution=how.value.trim();
    let msg="Hurdle cleared";
    if(t.myStatus==="blocked"&&!openHurdles(t).length){setStatus(t,"progress");msg+=" — status → In progress";}
    touch(t);renderSync();toast(msg);});
  q("#cap-prev").onclick=()=>{draftSave();stepQueue(s,t.id,-1);};
  q("#cap-next").onclick=()=>{draftSave();stepQueue(s,t.id,1);};
  const save=()=>{
    const txt=said.value.trim();
    if(txt)t.updates.push(normUpdate({text:txt,syncId:s.id}));
    const eta=q("#cap-eta").value;
    if(eta)t.promises.push(normPromise({eta,givenOn:s.date,note:"given in "+(s.title||"sync"),syncId:s.id}));
    let c=s.covered.find(x=>x.ticketId===t.id);
    if(!c){c={ticketId:t.id,draft:"",done:true};s.covered.push(c);}
    c.done=true;c.draft="";said.value="";
    touch(t);touch(s);
    toast("Captured on "+(t.ticketId||"ticket")+(eta?" · ETA "+fmtDate(eta):""));
    stepQueue(s,t.id,1);
  };
  q("#cap-save").onclick=()=>{
    const c=s.covered.find(x=>x.ticketId===t.id);
    if(c&&c.done){c.done=false;touch(s);toast("Reopened — back in the queue");renderSync();}
    else save();
  };
  said.onkeydown=e=>{if(e.key==="Enter"&&e.ctrlKey){e.preventDefault();
    const c=s.covered.find(x=>x.ticketId===t.id);if(c&&c.done)return;save();}};
}
/* ---- epic group capture ----
   The sync conversation runs epic-first: the epic comes up, then each ticket under
   it. This is one screen for all of them — a compact row per ticket rather than the
   full single-ticket pane, because four copies of that would be unreadable. Depth
   (gates, hurdles, POCs, decisions) stays one click away on the individual pane. */
function renderEpicCapture(host,s,e){
  const sig=epicSignals(e);
  const mine=sig.ts.filter(t=>t.team===s.team&&isOpen(t))
    .sort((a,b)=>{const qa=queueFor(s.team);const f=id=>{const h=qa.find(x=>x.t.id===id);return h?h.score:0;};
      return f(b.id)-f(a.id);});
  const cov=id=>s.covered.find(c=>c.ticketId===id);
  const dis=healthDisagrees(e);
  host.innerHTML=`
    <div class="capture-head">
      <div style="flex:1;min-width:0">
        <div class="dh-id"><span class="mono" style="color:var(--accent)">◆ ${esc(e.code||"EPIC")}</span>
          <span class="pill ${EPIC_HEALTH[e.health].cls}">${EPIC_HEALTH[e.health].label}</span>
          ${teamPill(s.team)}
          <span class="faint" style="font-weight:400">${mine.length} open here · ${sig.done} done overall</span></div>
        <h2>${esc(e.name)}</h2></div>
      <button class="sm" id="ge-open" title="Open the full epic">↗ Full epic</button>
      <button class="sm" id="ge-back">← Queue</button>
    </div>
    ${e.headline.text?`<div class="lastsaid"><div class="ls-h">Your line on this epic</div>${esc(e.headline.text)}
      <div class="faint" style="font-size:10.5px;margin-top:5px">— as at ${e.headline.on?fmtDate(e.headline.on):"undated"}</div></div>`:""}
    ${dis?`<div class="disagree">⚠ You have this as <b>${EPIC_HEALTH[e.health].label}</b>, but the tickets read
      <b>${EPIC_HEALTH[dis].label}</b>${sig.blocked.length?` — ${sig.blocked.length} blocked`:""}${sig.missed.length?`, ${sig.missed.length} missed ETA`:""}.</div>`:""}

    ${mine.length?mine.map(t=>{
      const c=cov(t.id),lastUp=t.updates.length?t.updates.slice().sort((a,b)=>b.ts-a.ts)[0]:null;
      const lp=latestPromise(t),ob=openBlockersOf(t);
      return `<div class="gerow ${c&&c.done?"covered":""}" data-ge="${esc(t.id)}">
        <div class="ge-top">
          <span class="mono" style="color:${teamColor(t.team)};font-size:11.5px;font-weight:600">${esc(t.ticketId||"—")}</span>
          <span class="ge-title">${esc(t.title||"(untitled)")}</span>
          ${slipCount(t)?`<span class="warnchip">${slipCount(t)}× slipped</span>`:""}
          ${promiseMissed(t)?`<span class="warnchip bad">ETA missed</span>`:""}
          ${ob.length?`<span class="warnchip ${crossTeamBlockers(t).length?"bad":""}">⛓ ${ob.length}</span>`:""}
          ${openHurdles(t).length?`<span class="warnchip">🚧</span>`:""}
          ${c&&c.done?`<span class="warnchip good">✓ covered</span>`:""}
          <span style="margin-left:auto"></span>
          <button class="ghost sm" data-gefull="${esc(t.id)}" title="Open this one on its own">↗</button></div>
        ${lastUp?`<div class="ge-last">Last: ${esc(lastUp.text.slice(0,130))}${lastUp.text.length>130?"…":""}</div>`:
          `<div class="ge-last faint">No update recorded yet.</div>`}
        <textarea class="ge-said" data-gesaid="${esc(t.id)}" placeholder="What did they say about this one?">${esc(c&&c.draft||"")}</textarea>
        <div class="ge-fields">
          <select data-gemy="${esc(t.id)}">${Object.entries(MY_STATUS).map(([k,v])=>`<option value="${k}" ${t.myStatus===k?"selected":""}>${v.label}</option>`).join("")}</select>
          <input data-gether="${esc(t.id)}" value="${esc(t.theirStatus)}" placeholder="their status">
          <input type="date" data-geeta="${esc(t.id)}" title="New ETA if given">
          <button class="sm ${c&&c.done?"":"go"}" data-gecov="${esc(t.id)}">${c&&c.done?"↩ Reopen":"✓ Covered"}</button>
        </div>
      </div>`;}).join("")
      :`<p class="faint" style="font-size:12px">Nothing open for ${esc(teamOf(s.team).name)} on this epic right now.</p>`}

    ${mine.length?`<div class="row" style="margin-top:14px">
      <button class="go" id="ge-saveall" style="flex:1">✓ Save all &amp; mark covered</button></div>
      <p class="faint" style="font-size:11px;margin-top:9px">Everything typed here lands on its own ticket, exactly as it would one at a time.
        Hurdles, gates, POCs and decisions live on the individual pane — use ↗ for those.</p>`:""}`;

  const q=x=>host.querySelector(x);
  q("#ge-back").onclick=()=>syncSelect(null);
  q("#ge-open").onclick=()=>{activeEpicId=e.id;syncEpicId=null;view="epics";renderApp();};
  host.querySelectorAll("[data-gefull]").forEach(b=>b.onclick=()=>{
    syncSelect("ticket",b.dataset.gefull);});
  /* keep drafts on blur so switching rows or views never loses a half-typed note */
  const draftSave=id=>{const ta=host.querySelector(`[data-gesaid="${id}"]`);if(!ta)return;
    let c=s.covered.find(x=>x.ticketId===id);
    if(!c){c={ticketId:id,draft:"",done:false};s.covered.push(c);}
    c.draft=ta.value;touch(s);};
  host.querySelectorAll("[data-gesaid]").forEach(ta=>ta.onblur=()=>draftSave(ta.dataset.gesaid));
  host.querySelectorAll("[data-gemy]").forEach(sel=>sel.onchange=ev=>{
    const t=ticketByRef(sel.dataset.gemy);setStatus(t,ev.target.value);touch(t);renderSync();});
  host.querySelectorAll("[data-gether]").forEach(i=>i.onchange=ev=>{
    const t=ticketByRef(i.dataset.gether);t.theirStatus=ev.target.value.trim();touch(t);});
  /* commit one row: note → update, ETA → ledger, mark covered */
  const commit=id=>{
    const t=ticketByRef(id);if(!t)return false;
    const ta=host.querySelector(`[data-gesaid="${id}"]`),ei=host.querySelector(`[data-geeta="${id}"]`);
    const txt=ta?ta.value.trim():"";
    if(txt)t.updates.push(normUpdate({text:txt,syncId:s.id}));
    if(ei&&ei.value)t.promises.push(normPromise({eta:ei.value,givenOn:s.date,note:"given in "+(s.title||"sync"),syncId:s.id}));
    let c=s.covered.find(x=>x.ticketId===id);
    if(!c){c={ticketId:id,draft:"",done:true};s.covered.push(c);}
    c.done=true;c.draft="";touch(t);return true;
  };
  host.querySelectorAll("[data-gecov]").forEach(b=>b.onclick=()=>{
    const id=b.dataset.gecov,c=s.covered.find(x=>x.ticketId===id);
    if(c&&c.done){c.done=false;touch(s);renderSync();return;}
    commit(id);touch(s);renderSync();toast("Captured on "+(ticketByRef(id).ticketId||"ticket"));});
  const sa=q("#ge-saveall");
  if(sa)sa.onclick=()=>{
    let n=0;mine.forEach(t=>{const c=s.covered.find(x=>x.ticketId===t.id);
      if(!(c&&c.done)){commit(t.id);n++;}});
    touch(s);syncSelect(null);
    toast(n?n+" ticket"+(n===1?"":"s")+" captured":"Nothing left to cover");};
}
/* ---------- roll-call capture ---------- */
/* Pre-filling last week's numbers is the single thing that makes this a 15-second
   job instead of a chore that gets abandoned by week three. It is also why the
   record starts as a DRAFT: an untouched pre-fill is last week's data wearing this
   week's date. Typing any number records it; the button is there for the week
   nothing changed, where confirming is the deliberate act. */
function ensureRollcall(s){
  let r=rollcallForSync(s.id);
  if(r)return r;
  const prev=lastRollcall(s.team);
  r=normRollcall({team:s.team,date:s.date,syncId:s.id,source:"call",
    demands:{counts:(prev?prev.demands.counts:[]).map(c=>({status:c.status,n:c.n}))},
    incidents:{counts:(prev?prev.incidents.counts:[]).map(c=>({status:c.status,n:c.n}))}});
  state.rollcalls.push(r);markDirty();
  return r;
}
function rollCellSubHtml(r,laneKey,nm,prev){
  const v=laneCount(r[laneKey],nm);
  const was=prev?laneCount(prev[laneKey],nm):null;
  const der=laneKey==="demands"?derivedRoll(r.team,nm):null;
  const d=(v===null?0:v)-(was===null?0:was);
  const fl=rollFloor(r.team,laneKey,nm);
  return (was===null?`<span class="faint">first time</span>`
      :`<span class="rc-d ${d>0?"up":d<0?"down":""}">${d>0?"+"+d:d===0?"±0":d}</span><span class="faint">was ${was}</span>`)
    +(der!==null?`<span class="rc-der ${(v!==null&&der!==v)?"off":""}" title="Open tickets you track whose “their status” reads ${esc(nm)}">you track ${der}</span>`:"")
    +(fl&&fl.flag?`<span class="rc-floor" title="A count can tell you the pile never empties. Whether it is the SAME items is exactly what it cannot know.">never below ${fl.min} in ${fl.n} calls</span>`:"");
}
function rollBalHtml(r,laneKey,prev){
  const bal=rollBalance(r,prev,laneKey);
  if(!prev)return `<span class="faint">No earlier call to compare with yet.</span>`;
  if(!bal)return `<span class="faint">Ask for both numbers — it's the one check that catches a queue that isn't really moving.</span>`;
  if(bal.gap===0)return `✓ Balances: ${bal.prevTotal} − ${bal.closed} closed + ${bal.added} new = ${bal.actual}`;
  return `⚠ Doesn't balance: ${bal.prevTotal} − ${bal.closed} closed + ${bal.added} new = ${bal.expected}, but they read out ${bal.actual} (${bal.gap>0?"+":""}${bal.gap}).`;
}
function rollLaneHtml(r,laneKey,prev){
  const lane=r[laneKey],names=rollNames(r,laneKey),isD=laneKey==="demands";
  const unmatched=isD?derivedUnmatched(r.team,laneKey):0;
  return `<div class="rc-lane">
    <div class="rc-lh"><span class="rc-icon">${ROLL_LANES[laneKey].icon}</span><b>${ROLL_LANES[laneKey].label}</b>
      <span class="rc-total" data-rctot="${laneKey}">${rollTotal(lane)}<small>total</small></span>
      <span style="flex:1"></span>
      <button class="ghost sm" data-rcvocab="${laneKey}" title="Add or remove the statuses they use">✎ statuses</button></div>
    <div class="rc-grid">
      ${names.map((nm,i)=>{const v=laneCount(lane,nm);
        return `<div class="rc-cell">
          <label>${esc(nm)}</label>
          <input type="number" min="0" step="1" inputmode="numeric" value="${v===null?"":v}"
            data-rcn="${laneKey}" data-rci="${i}" placeholder="—">
          <div class="rc-sub" data-rcsub="${laneKey}" data-rci="${i}">${rollCellSubHtml(r,laneKey,nm,prev)}</div>
        </div>`;}).join("")}
    </div>
    <div class="rc-flow">
      <div class="field"><label>Closed since last call</label>
        <input type="number" min="0" step="1" value="${esc(lane.closed)}" data-rcf="${laneKey}::closed" placeholder="not said"></div>
      <div class="field"><label>New since last call</label>
        <input type="number" min="0" step="1" value="${esc(lane.added)}" data-rcf="${laneKey}::added" placeholder="not said"></div>
    </div>
    <div class="rc-bal" data-rcbal="${laneKey}">${rollBalHtml(r,laneKey,prev)}</div>
    ${isD&&unmatched?`<div class="rc-note">${unmatched} open ticket${unmatched===1?"":"s"} you track ${unmatched===1?"has a":"have a"}
      “their status” that isn't in this list, so ${unmatched===1?"it isn't":"they aren't"} counted in the “you track” figures.</div>`:""}
  </div>`;
}
function renderRollcallCapture(host,s){
  const r=ensureRollcall(s);
  const prev=lastRollcall(s.team,r.id);
  host.innerHTML=`
    <div class="capture-head">
      <div style="flex:1;min-width:0">
        <div class="dh-id"><span class="mono" style="color:var(--accent)">📊 ROLL-CALL</span>${teamPill(s.team)}
          <span class="pill ${r.recorded?"delivered":"done"}" data-rcstate="1">${r.recorded?"recorded":"not recorded"}</span></div>
        <h2>What they read out</h2>
        <div class="faint" style="font-size:12px;margin-top:4px">Their figures as stated — not derived from your tickets. That's the point of keeping them.</div>
      </div>
      <button class="sm" id="rc-back">← Queue</button>
    </div>
    ${prev?`<div class="lastsaid"><div class="ls-h">Pre-filled from ${fmtDate(prev.date)} — overwrite what they actually say</div>${rollSummaryLine(prev)}</div>`
      :`<div class="banner">First roll-call for ${esc(teamOf(s.team).name)}. From the next one you'll get per-status deltas, the flow reading and the balance check.</div>`}
    ${rollLaneHtml(r,"demands",prev)}
    ${rollLaneHtml(r,"incidents",prev)}
    ${rollLinesHtml(r)}
    <div class="grid2" style="margin-top:14px">
      <div class="field"><label>Where these came from</label>
        <select id="rc-src">${Object.entries(ROLL_SOURCES).map(([k,v])=>`<option value="${k}" ${r.source===k?"selected":""}>${esc(v.label)}</option>`).join("")}</select></div>
      <div class="field"><label>Date</label><input type="date" id="rc-date" value="${esc(r.date)}"></div>
    </div>
    <div class="field"><label>Anything said about the numbers</label>
      <textarea id="rc-note" style="min-height:56px" placeholder="e.g. both blocked ones are waiting on the AD team">${esc(r.note)}</textarea></div>
    <div class="row">
      <button class="${r.recorded?"":"go"}" id="rc-save" style="flex:1">${r.recorded?"✓ Recorded — click to un-record":"✓ Record this roll-call"}</button>
      <button class="ghost danger" id="rc-del" style="flex:0 0 auto" title="Discard this roll-call">🗑</button></div>
    <p class="faint" style="font-size:11.5px;margin-top:12px">Typing any number records it automatically — the button is for the week nothing changed,
      where confirming the pre-filled figures is what makes this call a data point instead of a copy of the last one.
      <b>These are their numbers.</b> The trend in Insights measures what they claim, which is why the balance check is worth more than the totals.</p>`;

  const q=x=>host.querySelector(x);
  /* patch only the derived nodes — a full re-render on every number would steal
     focus mid-tab, which in a live call is the difference between usable and not */
  const refresh=()=>{
    ["demands","incidents"].forEach(k=>{
      const names=rollNames(r,k);
      host.querySelectorAll(`[data-rcsub="${k}"]`).forEach(el=>{
        el.innerHTML=rollCellSubHtml(r,k,names[+el.dataset.rci],prev);});
      const tot=host.querySelector(`[data-rctot="${k}"]`);
      if(tot)tot.innerHTML=rollTotal(r[k])+"<small>total</small>";
      const bal=host.querySelector(`[data-rcbal="${k}"]`);
      if(bal){bal.innerHTML=rollBalHtml(r,k,prev);
        const b=rollBalance(r,prev,k);
        bal.className="rc-bal"+(b?(b.gap===0?" ok":" off"):"");}
    });
    const st=q("[data-rcstate]");
    if(st){st.textContent=r.recorded?"recorded":"not recorded";
      st.className="pill "+(r.recorded?"delivered":"done");}
    const sv=q("#rc-save");
    sv.textContent=r.recorded?"✓ Recorded — click to un-record":"✓ Record this roll-call";
    sv.className=r.recorded?"":"go";sv.style.flex="1";
  };
  const mark=()=>{r.recorded=true;touch(r);refresh();};
  q("#rc-back").onclick=()=>syncSelect(null);
  host.querySelectorAll("[data-rcn]").forEach(inp=>inp.onchange=()=>{
    setLaneCount(r[inp.dataset.rcn],rollNames(r,inp.dataset.rcn)[+inp.dataset.rci],inp.value);mark();});
  host.querySelectorAll("[data-rcf]").forEach(inp=>inp.onchange=()=>{
    const parts=inp.dataset.rcf.split("::");
    r[parts[0]][parts[1]]=optNum(inp.value);inp.value=r[parts[0]][parts[1]];mark();});
  host.querySelectorAll("[data-rcvocab]").forEach(b=>b.onclick=()=>
    openRollStatusModal(r.team,b.dataset.rcvocab,()=>renderSync()));
  q("#rc-src").onchange=e=>{r.source=e.target.value;mark();};
  q("#rc-date").onchange=e=>{r.date=e.target.value||todayStr();mark();};
  q("#rc-note").onchange=e=>{r.note=e.target.value;mark();};
  q("#rc-save").onclick=()=>{r.recorded=!r.recorded;touch(r);refresh();
    toast(r.recorded?"Roll-call recorded ✓":"Un-recorded — it won't appear in the trend");};
  q("#rc-del").onclick=()=>{syncSelectReset();deleteWithUndo("Roll-call discarded",()=>{state.rollcalls=state.rollcalls.filter(x=>x.id!==r.id);});};
  wireRollLines(host,r);
}
function openRollStatusModal(team,laneKey,after){
  const root=document.getElementById("modalRoot");
  const draw=()=>{
    const list=rollStatuses(team,laneKey);
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:440px">
      <h2>${ROLL_LANES[laneKey].icon} ${esc(ROLL_LANES[laneKey].label)} statuses — ${esc(teamOf(team).name)}</h2>
      <p class="faint" style="font-size:12px;margin-top:-8px">Use their words, exactly as they say them. The same status typed two ways
        becomes two series and the trend stops meaning anything.</p>
      <div class="chiprow" style="margin-bottom:10px">${list.length?list.map(x=>
        `<span class="chip">${esc(x)} <button class="ghost sm" data-rmst="${esc(x)}" title="Remove from the list">✕</button></span>`).join("")
        :`<span class="faint" style="font-size:12px">No statuses yet.</span>`}</div>
      <div class="field"><label>Add a status</label><input id="rs-new" placeholder="e.g. Awaiting UAT" autocomplete="off"></div>
      <p class="faint" style="font-size:11px;margin-top:-4px">Removing one only takes it off this list — numbers already recorded against it stay in the history.</p>
      <div class="modal-foot"><button id="rs-x" class="ghost">Done</button><button id="rs-add" class="primary">Add</button></div></div></div>`;
    const close=()=>{root.innerHTML="";if(after)after();};
    root.querySelector("#rs-x").onclick=close;
    const add=()=>{const v=root.querySelector("#rs-new").value.trim();
      if(!v)return close();addRollStatus(team,laneKey,v);draw();};
    root.querySelector("#rs-add").onclick=add;
    root.querySelector("#rs-new").onkeydown=e=>{if(e.key==="Enter")add();if(e.key==="Escape")close();};
    root.querySelectorAll("[data-rmst]").forEach(b=>b.onclick=()=>{
      removeRollStatus(team,laneKey,b.dataset.rmst);draw();});
    root.querySelector("#rs-new").focus();
  };
  draw();
}

/* ---------- incidents mentioned in a call ---------- */
function newMention(team,syncId){
  const m=normMention({team,syncId:syncId||"",mentionedOn:todayStr()});
  state.mentions.unshift(m);markDirty();return m;
}
/* One promotion path, and only one: a note becomes performance-log evidence when the
   HANDLING was the problem, not because it happened. */
function promoteMentionToIncident(m){
  const x=normIncident({date:m.mentionedOn,team:m.team,
    title:m.title||"Incident raised in a call",
    ticketIds:m.ticketId?[m.ticketId]:[],status:"open",severity:"medium",
    narrative:[m.what?"What happened: "+m.what:"",m.action?"What they did: "+m.action:""].filter(Boolean).join("\n\n"),
    evidence:[normEvidence({kind:"derived",on:m.mentionedOn,source:"Incident note",
      text:"Raised in a call on "+fmtDate(m.mentionedOn)+(m.ref?" (their ref "+m.ref+")":"")+
        "; never opened as a demand"+(m.status==="unexplained"?", and closed without an explanation.":".")})]});
  state.incidents.unshift(x);m.incidentId=x.id;touch(m);
  return x;
}
function mentionFormHtml(m){
  const sim=similarMentions(m,m.id,4);
  const inc=m.incidentId?state.incidents.find(x=>x.id===m.incidentId):null;
  const tks=state.tickets.filter(t=>t.team===m.team).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  const needs=mentionNeedsAnswer(m);
  return `
    <div class="grid3">
      <div class="field"><label>What was it</label><input id="mn-title" value="${esc(m.title)}" placeholder="Payroll interface failed overnight"></div>
      <div class="field"><label>System / area</label><input id="mn-area" value="${esc(m.area)}" list="dl-mnarea" placeholder="Portal, SSO, BTP…">
        <datalist id="dl-mnarea">${distinct(state.mentions.map(x=>x.area)).map(a=>`<option value="${esc(a)}"></option>`).join("")}</datalist></div>
      <div class="field"><label>Their reference</label><input id="mn-ref" value="${esc(m.ref)}" placeholder="INC0012345"></div>
    </div>
    <div class="grid3">
      <div class="field"><label>Mentioned on</label><input type="date" id="mn-on" value="${esc(m.mentionedOn)}"></div>
      <div class="field"><label>Where it stands</label><select id="mn-st">${Object.entries(MENTION_STATUS).map(([k,v])=>
        `<option value="${k}" ${m.status===k?"selected":""}>${esc(v.label)}</option>`).join("")}</select></div>
      <div class="field"><label>Closed on</label><input type="date" id="mn-cl" value="${esc(m.closedOn)}"></div>
    </div>
    ${needs?`<div class="disagree">🔔 <b>No close-out yet.</b> This keeps appearing in every ${esc(teamOf(m.team).name)} sync until you write down what happened —
      or mark it <i>Closed, never explained</i>, which stops the chase and records that they never said.</div>`:""}
    <div class="field"><label>What actually happened <span class="faint" style="text-transform:none">— the reason this record exists</span></label>
      <textarea id="mn-what" style="min-height:86px" placeholder="Root cause as they explained it. If they never explained it, leave this empty and set the status accordingly.">${esc(m.what)}</textarea></div>
    <div class="grid2">
      <div class="field"><label>What they did about it</label><textarea id="mn-act" style="min-height:64px">${esc(m.action)}</textarea></div>
      <div class="field"><label>What would stop it next time</label><textarea id="mn-prev" style="min-height:64px" placeholder="The learning. This is what you'll search for in six months.">${esc(m.prevent)}</textarea></div>
    </div>
    <div class="grid2">
      <div class="field"><label>Related demand (optional)</label>
        <select id="mn-tk"><option value="">— none —</option>${tks.map(t=>`<option value="${t.id}" ${m.ticketId===t.id?"selected":""}>${clip(ticketLabel(t),54)}</option>`).join("")}</select></div>
      <div class="field"><label>Seen before</label>
        <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:12.5px;letter-spacing:0;color:var(--muted);margin-top:6px">
          <input type="checkbox" id="mn-rec" style="width:auto" ${m.recurring?"checked":""}> This keeps happening — surface it to the boss brief</label></div>
    </div>
    <div id="mn-seen"></div>
    ${sim.length?`<div class="lookwrap"><div class="lk-h">⟲ Similar to ${sim.length} earlier note${sim.length===1?"":"s"}</div>
      ${sim.map(x=>`<div class="lookrow" data-mnsim="${esc(x.m.id)}">
        <div class="lr-top"><span class="lr-t">${esc(x.m.title||"(unnamed)")}</span>
          <span class="seenbadge">${fmtDate(x.m.mentionedOn)}</span></div>
        <div class="lr-why">${esc(x.shared.slice(0,5).join(", "))}${x.m.what?" — has a close-out":""}</div></div>`).join("")}
      <p class="faint" style="font-size:11px;margin:8px 0 0">A stream of one-offs that keeps matching is a pattern. Tick “seen before” and it stops being noise.</p></div>`:""}
    ${inc?`<div class="banner good">⚑ Promoted to the performance log — <b>${esc(inc.title)}</b>.
      <button class="sm" id="mn-goinc" style="margin-left:auto">Open it</button></div>`
      :`<div class="lookwrap"><div class="lk-h">⚑ Was the handling the problem?</div>
        <p class="faint" style="font-size:12px;margin:0 0 9px">Operational incidents live here and stay out of the performance log on purpose — otherwise “N failures this quarter”
          stops meaning anything. Promote only when how they handled it is the story: a false “closed”, a missed callback, no explanation at all.</p>
        <button class="primary sm" id="mn-promote">⚑ Promote to the performance log</button></div>`}
    <div class="row" style="margin-top:6px"><button class="ghost danger" id="mn-del" style="flex:0 0 auto">🗑 Delete this note</button><span style="flex:1"></span></div>`;
}
function wireMentionForm(host,m,rerender){
  const q=x=>host.querySelector(x);
  drawMentionSeen(q("#mn-seen"),m);
  const on=(sel,f,re)=>{const el=q(sel);if(el)el.onchange=e=>{f(e.target.value);touch(m);if(re)rerender();};};
  on("#mn-title",v=>m.title=v.trim());
  on("#mn-area",v=>m.area=v.trim());
  on("#mn-ref",v=>m.ref=v.trim());
  on("#mn-on",v=>m.mentionedOn=v||todayStr(),true);
  on("#mn-cl",v=>m.closedOn=v);
  on("#mn-tk",v=>m.ticketId=v);
  on("#mn-st",v=>{m.status=v;
    /* closing it is when the date is known, so fill it rather than making him type it */
    if((v==="closed"||v==="unexplained")&&!m.closedOn)m.closedOn=todayStr();},true);
  /* the close-out is what takes it off the chase list, so the list has to update
     the moment it's written — not on the next navigation */
  const what=q("#mn-what");
  if(what)what.onchange=e=>{const had=mentionNeedsAnswer(m);m.what=e.target.value;touch(m);
    if(had!==mentionNeedsAnswer(m))rerender();};
  on("#mn-act",v=>m.action=v);
  on("#mn-prev",v=>m.prevent=v);
  const rec=q("#mn-rec");if(rec)rec.onchange=e=>{m.recurring=e.target.checked;touch(m);};
  host.querySelectorAll("[data-mnsim]").forEach(el=>el.onclick=()=>{
    activeMentionId=el.dataset.mnsim;knowledgeTab="mentions";view="knowledge";renderApp();});
  const pr=q("#mn-promote");
  if(pr)pr.onclick=()=>{const x=promoteMentionToIncident(m);
    toast("Promoted — add the failure modes and evidence");
    activeIncidentId=x.id;perfView="log";view="perf";renderApp();};
  const gi=q("#mn-goinc");
  if(gi)gi.onclick=()=>{activeIncidentId=m.incidentId;perfView="log";view="perf";renderApp();};
  q("#mn-del").onclick=()=>{
    deleteWithUndo("Incident note deleted",()=>{state.mentions=state.mentions.filter(x=>x.id!==m.id);});};
}
function renderMentionCapture(host,s,m){
  if(!m){syncSelect(null);return;}
  host.innerHTML=`
    <div class="capture-head">
      <div style="flex:1;min-width:0">
        <div class="dh-id"><span class="mono" style="color:var(--amber)">🔔 INCIDENT NOTE</span>${teamPill(m.team)}
          <span class="pill ${MENTION_STATUS[m.status].cls}">${esc(MENTION_STATUS[m.status].label)}</span>
          <span class="faint" style="font-weight:400">${mentionAge(m)}d old</span></div>
        <h2>${esc(m.title||"(unnamed incident)")}</h2>
        <div class="faint" style="font-size:12px;margin-top:4px">Never a ticket — but the answer is worth keeping.</div>
      </div>
      <button class="sm" id="mn-back">← Queue</button>
    </div>
    ${mentionFormHtml(m)}`;
  host.querySelector("#mn-back").onclick=()=>syncSelect(null);
  wireMentionForm(host,m,gone=>{if(gone)syncSelect(null);else renderSync();});
}
function nextInQueue(s,fromId){stepQueue(s,fromId,1);}
function renderSyncNotes(host,s){
  const carried=carriedActions(s.team,s.id);
  host.innerHTML=`
    <div class="capture-head"><div style="flex:1">
      <div class="dh-id">${teamPill(s.team)}<span class="faint" style="font-weight:400">${fmtDate(s.date)}</span></div>
      <h2 id="sn-title" style="cursor:text">${esc(s.title||"(untitled sync)")}</h2></div>
      <button class="ghost" id="sn-del" title="Delete this sync record">🗑</button></div>

    <div class="grid2" style="margin-top:14px">
      <div class="field"><label>Date</label><input type="date" id="sn-date" value="${esc(s.date)}"></div>
      <div class="field"><label>Attendees</label><input id="sn-att" value="${esc(s.attendees)}" placeholder="John, Priya, me"></div>
    </div>

    <div class="sec-title"><h3>Points raised</h3><div class="ln"></div><button class="sm" id="sn-addpt">＋ Point</button></div>
    ${s.points.length?s.points.map(p=>`<div class="point">
      <input class="pby" value="${esc(p.by)}" placeholder="raised by" data-pby="${p.id}">
      <div class="ptx" data-ptx="${p.id}">${linkify(p.text||"(what was raised?)")}</div>
      <button class="ghost sm nact" data-pdel2="${p.id}">✕</button></div>`).join("")
      :`<p class="faint" style="font-size:12px">Nothing logged. Use this for what came up that isn't ticket-specific — and who said it.</p>`}

    <div class="sec-title" style="margin-top:22px"><h3>Action points</h3><div class="ln"></div><button class="sm" id="sn-addact">＋ Action</button><button class="sm" id="sn-adddec">🧭 Decision</button></div>
    ${s.actions.length?s.actions.map(a=>actionRow(a,s)).join(""):`<p class="faint" style="font-size:12px">No actions from this sync yet.</p>`}

    ${carried.length?`<div class="sec-title" style="margin-top:22px"><h3>Still open from earlier calls</h3><div class="ln"></div>
        <span class="faint" style="font-size:11px">syncs and meetings alike</span></div>
      ${carried.map(c=>actionRow(c.action,c.owner,true)).join("")}`:""}

    <div class="field" style="margin-top:22px"><label>General notes</label>
      <textarea id="sn-notes" style="min-height:120px">${esc(s.notes)}</textarea></div>

    ${s.closed?`<div class="banner good">✓ This sync is closed. Reopening lets you keep editing.
      <button class="sm" id="sn-reopen" style="margin-left:auto">Reopen</button></div>`
      :`<button class="go" id="sn-close" style="width:100%;margin-top:8px">✓ Close this sync</button>`}`;

  host.querySelector("#sn-title").onclick=e=>editInline(e.target,s.title,v=>{s.title=v;touch(s);renderSync();});
  host.querySelector("#sn-date").onchange=e=>{s.date=e.target.value;touch(s);renderSync();};
  host.querySelector("#sn-att").onchange=e=>{s.attendees=e.target.value;touch(s);};
  host.querySelector("#sn-notes").onchange=e=>{s.notes=e.target.value;touch(s);};
  host.querySelector("#sn-addpt").onclick=()=>{s.points.push(normPoint({}));touch(s);renderSync();};
  host.querySelector("#sn-addact").onclick=()=>{s.actions.push(normAction({owner:"Me",fromSyncId:s.id}));touch(s);renderSync();};
  host.querySelector("#sn-adddec").onclick=()=>openDecisionModal({syncId:s.id});
  host.querySelector("#sn-del").onclick=()=>{
    deleteWithUndo("Sync record deleted — what's on the tickets stays",()=>{state.syncs=state.syncs.filter(x=>x.id!==s.id);activeSyncId=null;syncSelectReset();});};
  const c=host.querySelector("#sn-close");if(c)c.onclick=()=>closeSync(s);
  const r=host.querySelector("#sn-reopen");if(r)r.onclick=()=>{s.closed=false;touch(s);renderSync();};
  host.querySelectorAll("[data-pby]").forEach(i=>i.onchange=e=>{
    s.points.find(p=>p.id===i.dataset.pby).by=e.target.value;touch(s);});
  host.querySelectorAll("[data-ptx]").forEach(el=>el.onclick=()=>{
    const p=s.points.find(x=>x.id===el.dataset.ptx);
    editInline(el,p.text,v=>{p.text=v;touch(s);renderSync();},true);});
  host.querySelectorAll("[data-pdel2]").forEach(b=>b.onclick=()=>{
    s.points=s.points.filter(p=>p.id!==b.dataset.pdel2);touch(s);renderSync();});
  wireActionRows(host);
}
function actionRow(a,s,carried){
  return `<div class="actitem ${a.done?"done":""} ${carried?"carried":""}" id="act-${a.id}" data-sid="${s.id}">
    <span class="chk ${a.done?"done":""}" data-achk="${a.id}">${a.done?"✓":""}</span>
    <span class="at" data-atx="${a.id}">${esc(a.text||"(what needs doing?)")}</span>
    <input class="ow" value="${esc(a.owner)}" placeholder="owner" data-aow="${a.id}">
    <input class="du" type="date" value="${esc(a.due)}" data-adue="${a.id}">
    <button class="ghost sm" data-acarry="${a.id}" style="${a.carry?"color:var(--accent)":"opacity:.4"}"
      title="${a.carry?"Carries into every sync until closed — click to mute":"Muted from the sync queue — click to carry it again"}">${a.carry?"⇄":"⇄̸"}</button>
    <button class="ghost sm" data-ares="${a.id}" title="Record the answer / outcome">📝</button>
    <button class="ghost sm nact" data-adel2="${a.id}">✕</button>
    ${a.resolution?`<div class="ares" data-aresx="${a.id}">↳ ${esc(a.resolution)}</div>`:""}
    ${carried?`<div class="ares" style="color:var(--faint)">from ${esc(s.title||"a call")} · ${fmtDate(s.date)}</div>`:""}
  </div>`;
}
function wireActionRows(host){
  /* the owner may be a sync OR a meeting — both have .actions and a matching id */
  const find=el=>{const row=el.closest(".actitem");
    const s=state.syncs.find(x=>x.id===row.dataset.sid)||state.meetings.find(x=>x.id===row.dataset.sid);
    return {s,a:s.actions.find(y=>y.id===(el.dataset.achk||el.dataset.atx||el.dataset.aow||el.dataset.adue||el.dataset.ares||el.dataset.aresx||el.dataset.adel2||el.dataset.acarry))};};
  host.querySelectorAll("[data-achk]").forEach(b=>b.onclick=()=>{const{s,a}=find(b);a.done=!a.done;touch(s);renderSync();});
  host.querySelectorAll("[data-atx]").forEach(el=>el.onclick=()=>{const{s,a}=find(el);
    editInline(el,a.text,v=>{a.text=v;touch(s);renderSync();},true);});
  host.querySelectorAll("[data-aow]").forEach(i=>i.onchange=e=>{const{s,a}=find(i);a.owner=e.target.value;touch(s);});
  host.querySelectorAll("[data-adue]").forEach(i=>i.onchange=e=>{const{s,a}=find(i);a.due=e.target.value;touch(s);});
  host.querySelectorAll("[data-acarry]").forEach(b=>b.onclick=()=>{const{s,a}=find(b);
    a.carry=!a.carry;touch(s);
    toast(a.carry?"Will carry into every sync":"Muted from the sync queue");
    if(view==="sync")renderSync();else renderApp();});
  host.querySelectorAll("[data-ares]").forEach(b=>b.onclick=()=>{const{s,a}=find(b);
    askText("The answer / outcome",{value:a.resolution||"",type:"textarea",label:a.text||""}).then(v=>{if(v===null)return;a.resolution=v;touch(s);renderSync();});});
  host.querySelectorAll("[data-aresx]").forEach(el=>el.onclick=()=>{const{s,a}=find(el);
    editInline(el,a.resolution,v=>{a.resolution=v;touch(s);renderSync();},true);});
  host.querySelectorAll("[data-adel2]").forEach(b=>b.onclick=()=>{const{s,a}=find(b);
    s.actions=s.actions.filter(x=>x.id!==a.id);touch(s);renderSync();});
}
function closeSync(s){
  const O=queueOrder(s),missed=O.pending;
  const open=s.actions.filter(a=>!a.done).length;
  /* notes typed but never marked covered still go to their ticket — discussed, just
     not closed out, so nothing typed is lost */
  const drafts=s.covered.filter(c=>!c.done&&c.draft&&c.draft.trim());
  /* an untouched roll-call is last week's numbers wearing this week's date — it goes,
     unless it holds incident lines, which are kept (still out of the trend) */
  const rc=rollcallForSync(s.id),rcLines=rc&&(rc.incidents.items.length||Object.keys(rc.incidents.followups).length);
  const asks=rc?Object.values(rc.incidents.followups).filter(f=>f.state==="ask"&&!f.answer).length:0;
  const nOm=openMentions(s.team).length,R=syncRecap(s);
  const root=document.getElementById("modalRoot");
  const pl=n=>n===1?"":"s";
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:580px">
    <h2>Close ${esc(s.title||"this sync")}</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">${syncElapsed(s)} on the call · ${O.done.length} of ${O.done.length+missed.length} tickets covered</p>
    <div class="sec-title"><h3>What changed in this call</h3><div class="ln"></div></div>
    ${recapHTML(R)}
    <div class="sec-title" style="margin-top:16px"><h3>Carries to the next call</h3><div class="ln"></div></div>
    <ul class="closelist">
      ${missed.length?`<li><b>${missed.length}</b> ticket${pl(missed.length)} not covered — top of the queue next time${missed.length<=6?`: <span class="mono">${missed.map(x=>esc(x.t.ticketId||clip(x.t.title,20))).join(", ")}</span>`:""}</li>`:""}
      ${open?`<li><b>${open}</b> action point${pl(open)} still open — they carry over</li>`:""}
      ${nOm?`<li><b>${nOm}</b> incident note${pl(nOm)} with no close-out — asked about again</li>`:""}
      ${asks?`<li><b>${asks}</b> incident${pl(asks)} you meant to ask about, with no answer noted</li>`:""}
      ${drafts.length?`<li><b>${drafts.length}</b> half-typed note${pl(drafts.length)} — saved to ${drafts.length===1?"its ticket":"their tickets"}</li>`:""}
      ${rc&&!rc.recorded?`<li>The roll-call numbers weren't confirmed — ${rcLines?"they stay out of the trend; the incident lines are kept":"the draft is discarded"}</li>`:""}
      ${!missed.length&&!open&&!nOm&&!asks&&!drafts.length&&!(rc&&!rc.recorded)?`<li>Nothing — a clean close.</li>`:""}
    </ul>
    <p class="faint" style="font-size:11.5px">The next ${esc(teamOf(s.team).name)} sync opens with this as <b>Last time</b>.</p>
    <div class="modal-foot"><button class="ghost" id="cs-x">Keep going</button><button class="go" id="cs-ok">Close sync</button></div></div></div>`;
  root.querySelector("#cs-x").onclick=()=>root.innerHTML="";
  root.querySelector("#cs-ok").onclick=()=>{root.innerHTML="";
    if(rc&&!rc.recorded&&!rcLines)state.rollcalls=state.rollcalls.filter(x=>x.id!==rc.id);
    drafts.forEach(c=>{const t=ticketByRef(c.ticketId);
      if(t){t.updates.push(normUpdate({text:c.draft.trim(),syncId:s.id}));c.draft="";touch(t);}});
    const R2=syncRecap(s);
    /* reopened and closed again: what the first close saw from the baseline stays */
    if(!s.baseline&&s.recap){R2.status=s.recap.status;R2.closed=s.recap.closed;R2.added=s.recap.added;}
    s.recap=R2;s.baseline=null;s.closed=true;s.closedAt=Date.now();
    touch(s);activeSyncId=null;syncSelectReset();renderSync();
    toast("Sync closed — the next one opens with what changed");};
}
function renderSyncPicker(wrap){
  const calls=[...state.syncs.map(x=>({id:x.id,kind:"sync",date:x.date,team:x.team,title:x.title||"(untitled)",
      sub:x.covered.filter(c=>c.done).length+" covered · "+x.actions.filter(a=>!a.done).length+" open"+(x.closed?"":" · ⏵ live")})),
    ...state.meetings.map(m=>({id:m.id,kind:"meeting",mkind:m.kind,date:m.date,team:m.team,title:m.title||MEETING_KINDS[m.kind].label,
      sub:MEETING_KINDS[m.kind].label+" · "+m.actions.filter(a=>!a.done).length+" open"}))]
    .sort((a,b)=>a.date<b.date?1:-1).slice(0,18);
  wrap.innerHTML=`<div class="capture" style="width:100%">
    <div class="dash-head"><h1>Calls</h1><span class="faint">syncs &amp; meetings</span>
      <span style="flex:1"></span><button id="sp-replay" title="The last 12 weeks played back">Replay 12 weeks</button><button class="primary" id="sp-newmeeting">＋ Log a meeting</button></div>
    <p class="muted" style="max-width:640px;line-height:1.7"><b>Syncs</b> are the structured status calls — start one and Team Desk builds the ask-about list.
      <b>Meetings</b> are everything else: effort/governance talks, epic reviews, 1:1s — logged with points, actions and decisions that flow into Today and the Boss Brief.</p>
    <div class="dash-grid" style="margin-top:20px">
      ${state.settings.teams.map(tm=>{const q=queueFor(tm.id);const nx=nextSyncFor(tm.id);const live=state.syncs.find(s=>!s.closed&&s.team===tm.id);
        return `<div class="dashcard"><h3>${esc(tm.name)}<span class="cnt">${q.length} open</span></h3>
          <p class="faint" style="font-size:12px;margin:0 0 10px">${esc(tm.note||"")}${nx?" · next "+esc(nx.dow)+" ("+fmtDate(nx.date)+")":""}</p>
          <div class="cc-h">Calls in 26 weeks</div>${callsCalHTML(tm.id)}
          ${q.slice(0,4).map(x=>`<div class="dashitem"><span class="di-main">${esc(ticketLabel(x.t))}</span>
            <span class="di-sub">${x.rs.length?esc(x.rs[0].txt):""}</span></div>`).join("")||`<div class="dash-empty">Nothing open.</div>`}
          ${(()=>{const ag=agendaFor(tm.id);return ag.length?`<div style="margin-top:9px">
            <div class="faint" style="font-size:10.5px;text-transform:uppercase;letter-spacing:.5px;font-weight:700;color:var(--accent2)">📋 To raise (${ag.length})</div>
            ${ag.slice(0,3).map(a=>`<div class="dashitem" style="cursor:default"><span class="di-main">${esc(a.text)}</span></div>`).join("")}</div>`:"";})()}
          <div class="row" style="margin-top:12px">
            <button class="${live?"":"primary"}" data-start="${esc(tm.id)}">${live?"▶ Resume sync":"🎙 Start sync"}</button>
            <button class="sm" data-agadd="${esc(tm.id)}" style="flex:0 0 auto">📋 Add point</button></div></div>`;}).join("")}
    </div>
    ${calls.length?`<div class="sec-title" style="margin-top:26px"><h3>Recent calls</h3><div class="ln"></div></div>
      ${calls.map(c=>`<div class="callcard" ${c.kind==="sync"?`data-open="${c.id}"`:`data-openmt="${c.id}"`}>
        <span class="${c.kind==="sync"?"mkind":"mkind"}" style="${c.kind==="sync"?"color:var(--accent);border-color:var(--tint-blue-bd)":""}">${c.kind==="sync"?"🎙 Sync":MEETING_KINDS[c.mkind].icon+" "+MEETING_KINDS[c.mkind].label}</span>
        ${c.team?teamPill(c.team):""}
        <span class="cc-main">${esc(c.title)}</span>
        <span class="cc-sub">${fmtDate(c.date)} · ${esc(c.sub)}</span></div>`).join("")}`:""}
  </div>`;
  wrap.querySelectorAll("[data-start]").forEach(b=>b.onclick=()=>startSync(b.dataset.start));
  mountCallCals(wrap);
  {const rp=wrap.querySelector("#sp-replay");if(rp)rp.onclick=()=>openReplay(addDays(-83),todayStr(),"The last 12 weeks");}
  wrap.querySelectorAll("[data-agadd]").forEach(b=>b.onclick=()=>openAgendaModal(b.dataset.agadd));
  wrap.querySelectorAll("[data-open]").forEach(d=>d.onclick=()=>openCall("sync",d.dataset.open));
  const nm=wrap.querySelector("#sp-newmeeting");if(nm)nm.onclick=()=>openMeetingModal();
  wrap.querySelectorAll("[data-openmt]").forEach(d=>d.onclick=()=>openCall("meeting",d.dataset.openmt));
}
/* ---------- general meetings (non-sync calls), hosted in the Sync workspace ---------- */
function openMeetingModal(pre){
  pre=pre||{};
  const root=document.getElementById("modalRoot");
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:500px"><h2>Log a meeting</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">A call that isn't a status sync — an effort/governance talk, an epic review, a 1:1. Points, actions and decisions from it flow into Today and the Boss Brief just like a sync.</p>
    <div class="row"><div class="field"><label>Kind</label><select id="mm-kind">${Object.entries(MEETING_KINDS).map(([k,v])=>`<option value="${k}" ${pre.kind===k?"selected":""}>${v.icon} ${v.label}</option>`).join("")}</select></div>
      <div class="field" style="flex:0 0 140px"><label>Date</label><input type="date" id="mm-date" value="${todayStr()}"></div></div>
    <div class="field"><label>Title</label><input id="mm-title" value="${esc(pre.title||"")}" placeholder="e.g. Portal effort & Q4 forecast" autocomplete="off"></div>
    <div class="row"><div class="field"><label>Team (optional)</label><select id="mm-team"><option value="">— none —</option>${state.settings.teams.map(t=>`<option value="${esc(t.id)}" ${pre.team===t.id?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>
      <div class="field"><label>About an epic (optional)</label><select id="mm-epic"><option value="">— none —</option>${state.epics.map(e=>`<option value="${esc(e.id)}" ${pre.epicId===e.id?"selected":""}>${esc(e.name)}</option>`).join("")}</select></div></div>
    <div class="modal-foot"><button id="mm-x" class="ghost">Cancel</button><button id="mm-ok" class="primary">Create &amp; open</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#mm-x").onclick=close;
  root.querySelector("#mm-ok").onclick=()=>{
    const m=normMeeting({kind:root.querySelector("#mm-kind").value,date:root.querySelector("#mm-date").value,
      title:root.querySelector("#mm-title").value.trim(),team:root.querySelector("#mm-team").value,
      epicId:root.querySelector("#mm-epic").value,personIds:pre.personIds||[]});
    state.meetings.unshift(m);markDirty();close();
    openCall("meeting",m.id);};
  root.querySelector("#mm-title").focus();
}
let mtDetails=false;
function renderMeetingDetail(wrap){
  const m=activeMeeting();
  if(!m){activeMeetingId=null;renderSync();return;}
  const decs=state.decisions.filter(x=>x.meetingId===m.id).sort((a,b)=>a.date<b.date?1:-1);
  const ep=m.epicId?epicById(m.epicId):null;
  const mOpen=m.actions.filter(a=>!a.done).length;
  wrap.innerHTML=`<div class="capture" style="width:100%">
    <div class="detail-head bhead mt-head" style="--pen:var(--pen-4)">
      <div class="bh-top"><div class="bh-l">
        <div class="bh-no"><span>${esc(MEETING_KINDS[m.kind].label)} · ${fmtDate(m.date)}</span>${m.team?teamPill(m.team):""}${ep?`<a data-mgoep="1" title="Open the epic">◆ ${esc(ep.code||ep.name)}</a>`:""}</div>
        <h1 id="mt-title" style="cursor:text">${esc(m.title||"(untitled meeting)")}</h1>
        <div class="bh-sub">${m.attendees?esc(m.attendees):"no attendees noted"}${m.personIds.length?" · "+esc(m.personIds.map(personName).join(", ")):""}</div></div>
        <div class="bh-acts"><div class="bh-btns"><button class="sm ${mtDetails||!m.title?"on":""}" id="mt-det" title="Kind, date, team, epic, attendees">Details</button>
          <button class="sm" id="mt-back">← Calls</button><button class="ghost danger" id="mt-del">Delete</button></div></div></div>
      <div class="bro">${roHTML("Points",m.points.length)}${roHTML("Actions open",mOpen,"",mOpen?"warn":"")}${roHTML("Done",m.actions.length-mOpen,"","")}
        ${roHTML("Decisions",decs.length)}${roHTML("Tickets",m.ticketIds.length)}${roHTML("People",m.personIds.length)}</div>
    </div>
    <div class="bh-fields ${mtDetails||!m.title?"":"hide"}" id="mt-fields">
    <div class="grid3">
      <div class="field"><label>Kind</label><select id="mt-kind">${Object.entries(MEETING_KINDS).map(([k,v])=>`<option value="${k}" ${m.kind===k?"selected":""}>${v.icon} ${v.label}</option>`).join("")}</select></div>
      <div class="field"><label>Date</label><input type="date" id="mt-date" value="${esc(m.date)}"></div>
      <div class="field"><label>Team (optional)</label><select id="mt-team"><option value="">— none —</option>${state.settings.teams.map(t=>`<option value="${esc(t.id)}" ${m.team===t.id?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>
    </div>
    <div class="grid2">
      <div class="field"><label>About an epic (optional)</label><select id="mt-epic"><option value="">— none —</option>${state.epics.map(e=>`<option value="${esc(e.id)}" ${m.epicId===e.id?"selected":""}>${esc(e.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Attendees</label><input id="mt-att" value="${esc(m.attendees)}" placeholder="e.g. Portal lead, me"></div>
    </div></div>
    <div class="field"><label>People involved</label>
      <div class="chiprow">
        ${m.personIds.map(id=>`<span class="chip" data-mpdel="${esc(id)}">${esc(personName(id))} <span class="x">✕</span></span>`).join("")}
        <input id="mt-padd" placeholder="+ person" list="dl-mpeople" style="width:150px;padding:3px 9px">
        <datalist id="dl-mpeople">${state.people.map(p=>`<option value="${esc(p.name)}">`).join("")}</datalist></div></div>
    <div class="field"><label>Demands discussed</label>
      <div class="chiprow">
        ${m.ticketIds.map(id=>{const t=ticketByRef(id);return `<span class="chip" data-mtdel="${esc(id)}">${esc(t?(t.ticketId||"ticket"):"?")} <span class="x">✕</span></span>`;}).join("")}
        <select id="mt-tadd" style="width:auto;padding:3px 9px"><option value="">+ link a demand</option>${state.tickets.filter(t=>!m.ticketIds.includes(t.id)).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(t=>`<option value="${esc(t.id)}">${clip(ticketLabel(t),50)}</option>`).join("")}</select></div></div>

    <div class="sec-title"><h3>Points raised</h3><div class="ln"></div><button class="sm" id="mt-addpt">＋ Point</button></div>
    ${m.points.length?m.points.map(p=>`<div class="point">
      <input class="pby" value="${esc(p.by)}" placeholder="raised by" data-mpby="${p.id}">
      <div class="ptx" data-mptx="${p.id}">${linkify(p.text||"(what was raised?)")}</div>
      <button class="ghost sm nact" data-mpdel2="${p.id}">✕</button></div>`).join("")
      :`<p class="faint" style="font-size:12px">Nothing logged. Use this for what came up — and who said it.</p>`}

    <div class="sec-title" style="margin-top:22px"><h3>Action points</h3><div class="ln"></div>
      <button class="sm" id="mt-addact">＋ Action</button><button class="sm" id="mt-adddec">🧭 Decision</button></div>
    ${m.actions.length?m.actions.map(a=>actionRow(a,m)).join(""):`<p class="faint" style="font-size:12px">No actions from this meeting yet.</p>`}

    ${decs.length?`<div class="sec-title" style="margin-top:22px"><h3>Decisions</h3><div class="ln"></div></div>
      ${decs.map(x=>`<div class="decrow"><span class="dc-date">${fmtDate(x.date)}</span><div class="dc-t" style="flex:1">${linkify(x.text)}</div><span class="dc-by">${esc(x.by)}</span></div>`).join("")}`:""}

    <div class="field" style="margin-top:22px"><label>General notes</label><textarea id="mt-notes" style="min-height:120px">${esc(m.notes)}</textarea></div>
  </div>`;
  const q=s=>wrap.querySelector(s);
  q("#mt-back").onclick=()=>{activeMeetingId=null;renderSync();};
  q("#mt-det").onclick=()=>{mtDetails=!mtDetails;q("#mt-fields").classList.toggle("hide",!mtDetails);q("#mt-det").classList.toggle("on",mtDetails);};
  q("#mt-del").onclick=()=>deleteWithUndo("Meeting deleted — its decisions stay in the log",()=>{state.meetings=state.meetings.filter(x=>x.id!==m.id);activeMeetingId=null;});
  q("#mt-title").onclick=e=>editInline(e.target,m.title,v=>{m.title=v;touch(m);renderSync();});
  q("#mt-kind").onchange=e=>{m.kind=e.target.value;touch(m);renderSync();};
  q("#mt-date").onchange=e=>{m.date=e.target.value;touch(m);renderSync();};
  q("#mt-team").onchange=e=>{m.team=e.target.value;touch(m);renderSync();};
  q("#mt-epic").onchange=e=>{m.epicId=e.target.value;touch(m);renderSync();};
  q("#mt-att").onchange=e=>{m.attendees=e.target.value;touch(m);};
  q("#mt-notes").onchange=e=>{m.notes=e.target.value;touch(m);};
  const goep=q("[data-mgoep]");if(goep)goep.onclick=()=>{activeEpicId=m.epicId;activeMeetingId=null;view="epics";renderApp();};
  wrap.querySelectorAll("[data-mpdel]").forEach(c=>c.onclick=()=>{m.personIds=m.personIds.filter(x=>x!==c.dataset.mpdel);touch(m);renderSync();});
  const pa=q("#mt-padd");pa.onkeydown=e=>{if(e.key!=="Enter")return;e.preventDefault();
    const id=personIdByName(e.target.value,m.team||"portal");if(id&&!m.personIds.includes(id))m.personIds.push(id);
    e.target.value="";touch(m);renderSync();};
  wrap.querySelectorAll("[data-mtdel]").forEach(c=>c.onclick=()=>{m.ticketIds=m.ticketIds.filter(x=>x!==c.dataset.mtdel);touch(m);renderSync();});
  const ta=q("#mt-tadd");ta.onchange=e=>{if(e.target.value){m.ticketIds.push(e.target.value);touch(m);renderSync();}};
  q("#mt-addpt").onclick=()=>{m.points.push(normPoint({}));touch(m);renderSync();};
  wrap.querySelectorAll("[data-mpby]").forEach(i=>i.onchange=e=>{m.points.find(p=>p.id===i.dataset.mpby).by=e.target.value;touch(m);});
  wrap.querySelectorAll("[data-mptx]").forEach(el=>el.onclick=()=>{const p=m.points.find(x=>x.id===el.dataset.mptx);
    editInline(el,p.text,v=>{p.text=v;touch(m);renderSync();},true);});
  wrap.querySelectorAll("[data-mpdel2]").forEach(b=>b.onclick=()=>{m.points=m.points.filter(p=>p.id!==b.dataset.mpdel2);touch(m);renderSync();});
  q("#mt-addact").onclick=()=>{m.actions.push(normAction({owner:"Me"}));touch(m);renderSync();};
  q("#mt-adddec").onclick=()=>openDecisionModal({meetingId:m.id,epicId:m.epicId,ticketId:m.ticketIds[0]||""});
  wireActionRows(wrap);
}

