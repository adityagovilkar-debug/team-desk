/* ===================== EPICS ===================== */
function renderEpicSidebar(){
  const side=document.getElementById("side");
  const f=renderEpicSidebar;
  let list=state.epics.slice();
  if(!f._showClosed)list=list.filter(e=>!e.closed);
  list.sort((a,b)=>HEALTH_ORDER.indexOf(b.health)-HEALTH_ORDER.indexOf(a.health)||a.name.localeCompare(b.name));
  side.innerHTML=`
    <div class="side-tools">
      <button class="primary" id="epNew" style="width:100%">＋ New epic</button>
      <label style="display:flex;align-items:center;gap:7px;text-transform:none;font-size:12px;letter-spacing:0;color:var(--muted);margin:0">
        <input type="checkbox" id="epClosed" style="width:auto" ${f._showClosed?"checked":""}> Show closed</label>
    </div>
    <div class="stats">
      <div class="stat op"><b>${state.epics.filter(e=>!e.closed).length}</b>active</div>
      <div class="stat ov"><b>${state.epics.filter(e=>!e.closed&&headlineStale(e)).length}</b>stale line</div>
      <div class="stat bl"><b>${state.epics.filter(e=>healthDisagrees(e)).length}</b>optimistic</div>
    </div>
    <div class="listwrap">
      ${list.length?list.map(e=>{const s=epicSignals(e);const dis=healthDisagrees(e);
        return `<div class="ecard h-${e.health} ${e.id===activeEpicId?"active":""}" data-eid="${e.id}">
          <div class="en">${esc(e.name||"(unnamed)")} ${e.code?`<span class="faint mono" style="font-weight:400;font-size:11px">${esc(e.code)}</span>`:""}</div>
          <div class="em">
            <span class="pill ${EPIC_HEALTH[e.health].cls}">${EPIC_HEALTH[e.health].label}</span>
            <span>${s.ts.length} tickets · ${s.done} done</span>
            ${s.blocked.length?`<span class="warnchip">🚧 ${s.blocked.length}</span>`:""}
            ${dis?`<span class="warnchip bad">optimistic</span>`:""}
            ${headlineStale(e)?`<span class="warnchip">line stale</span>`:""}
          </div>
          <div class="em">${s.teams.map(t=>teamPill(t)).join(" ")}</div>
        </div>`;}).join(""):`<div class="empty">No epics yet.<br><br>Group tickets that belong to one initiative — LUCA, a migration, a programme — so you can answer “what's the status of X?” in one screen.</div>`}
    </div>`;
  side.querySelector("#epNew").onclick=openEpicModal;
  side.querySelector("#epClosed").onchange=e=>{f._showClosed=e.target.checked;renderEpicSidebar();};
  side.querySelectorAll(".ecard").forEach(c=>c.onclick=()=>{activeEpicId=c.dataset.eid;renderApp();});
}
function openEpicModal(){
  const root=document.getElementById("modalRoot");
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:470px"><h2>New epic</h2>
    <div class="row"><div class="field"><label>Name</label><input id="ep-n" placeholder="LUCA" autocomplete="off"></div>
      <div class="field" style="flex:0 0 140px"><label>Code (optional)</label><input id="ep-c" placeholder="LUCA-2026" autocomplete="off"></div></div>
    <div class="row"><div class="field"><label>Owner</label><input id="ep-o" placeholder="who runs it" autocomplete="off"></div>
      <div class="field"><label>Target date</label><input type="date" id="ep-d"></div></div>
    <div class="field"><label>What is it?</label><textarea id="ep-desc" style="min-height:56px"></textarea></div>
    <p class="faint" style="font-size:11.5px;margin:0">Epics span both teams. Link tickets to it from the ticket's Work tab.</p>
    <div class="modal-foot"><button id="ep-x" class="ghost">Cancel</button><button id="ep-ok" class="primary">Create</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#ep-x").onclick=close;
  root.querySelector("#ep-ok").onclick=()=>{
    const e=normEpic({name:root.querySelector("#ep-n").value.trim(),code:root.querySelector("#ep-c").value.trim(),
      owner:root.querySelector("#ep-o").value.trim(),targetDate:root.querySelector("#ep-d").value,
      description:root.querySelector("#ep-desc").value.trim()});
    if(!e.name){toast("Name it first",true);return;}
    state.epics.unshift(e);activeEpicId=e.id;markDirty();close();view="epics";renderApp();};
  root.querySelector("#ep-n").focus();
}
function renderEpicDetail(){
  const det=document.getElementById("detail");
  const e=activeEpic();
  if(!e){det.innerHTML=nopick(state.epics.length?"Pick an epic on the left.":"No epics yet.<br><br><button class='sm' id='enp'>＋ New epic</button>");
    const b=det.querySelector("#enp");if(b)b.onclick=openEpicModal;return;}
  const s=epicSignals(e);
  const dis=healthDisagrees(e);
  const stale=headlineStale(e);
  /* group the rollup by team, then by person — the shape the question comes in */
  const byTeam={};
  s.ts.forEach(t=>{(byTeam[t.team]=byTeam[t.team]||[]).push(t);});
  det.innerHTML=epicBenchHTML(e,s,dis,stale,byTeam);
  const q=s2=>det.querySelector(s2);
  q("#epName").onclick=ev=>editInline(ev.target,e.name,v=>{if(v.trim())e.name=v.trim();touch(e);renderApp();});
  q("#ep-headline").onclick=ev=>editInline(ev.target,e.headline.text,v=>{
    e.headline.text=v.trim();e.headline.on=todayStr();touch(e);renderApp();},true);
  {const h=q("#ep-health");if(h)h.onchange=ev=>{e.health=ev.target.value;touch(e);renderApp();};}
  det.querySelectorAll("#ep-hseg [data-h]").forEach(b=>b.onclick=()=>{if(e.health===b.dataset.h)return;e.health=b.dataset.h;touch(e);renderApp();toast("Health → "+EPIC_HEALTH[e.health].label);});
  q("#ep-desc2").onchange=ev=>{e.description=ev.target.value;touch(e);};
  q("#ep-notes").onchange=ev=>{e.notes=ev.target.value;touch(e);};
  q("#ep-owner").onchange=ev=>{e.owner=ev.target.value;touch(e);};
  q("#ep-target").onchange=ev=>{e.targetDate=ev.target.value;touch(e);renderApp();};
  q("#ep-closed").onchange=ev=>{e.closed=ev.target.checked;touch(e);renderApp();};
  q("#ep-link").onclick=()=>openEpicLinkModal(e);
  q("#epSum").onclick=()=>openEpicSummary(e);
  q("#epDel").onclick=()=>{
    if(!confirm("Delete the epic “"+e.name+"”?\n\nIts tickets stay — they're just unlinked."))return;
    state.epics=state.epics.filter(x=>x.id!==e.id);purgeDeadLinks(state);
    activeEpicId=null;markDirty();renderApp();};
  det.querySelectorAll("[data-goto2]").forEach(d=>d.onclick=()=>gotoTicket(d.dataset.goto2));
  det.querySelectorAll("[data-goh]").forEach(d=>d.onclick=()=>gotoTicket(d.dataset.goh,"hurdles"));
  q("#ep-meet").onclick=()=>openMeetingModal({kind:"epic",epicId:e.id,title:e.name+" — check-in"});
  det.querySelectorAll("[data-epmt]").forEach(d=>d.onclick=()=>openCall("meeting",d.dataset.epmt));
  det.querySelectorAll("[data-epdep]").forEach(d=>d.onclick=()=>gotoTicket(d.dataset.epdep,"work"));
  det.querySelectorAll("[data-eprisk]").forEach(d=>d.onclick=()=>{activeRiskId=d.dataset.eprisk;view="risks";renderApp();});
}
function openEpicLinkModal(e){
  const root=document.getElementById("modalRoot");
  const draw=()=>{
    const tks=state.tickets.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:560px"><h2>Link tickets to ${esc(e.name)}</h2>
      <p class="faint" style="font-size:12px;margin-top:-8px">Tickets already on another epic show which one.</p>
      <div class="picklist">${tks.map(t=>{const other=t.epicId&&t.epicId!==e.id?epicById(t.epicId):null;
        return `<div class="pickrow" data-tid="${t.id}">
          <span class="chk" style="width:16px;height:16px;flex:0 0 16px;border:1.5px solid var(--line2);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;${t.epicId===e.id?"background:var(--green);border-color:var(--green);color:var(--on-accent)":""}">${t.epicId===e.id?"✓":""}</span>
          <span class="tid">${esc(t.ticketId||"—")}</span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.title)}</span>
          ${teamPill(t.team)}
          ${other?`<span class="faint" style="font-size:11px">on ${esc(other.name)}</span>`:""}</div>`;}).join("")}</div>
      <div class="modal-foot"><button id="el-x" class="primary">Done</button></div></div></div>`;
    root.querySelector("#el-x").onclick=()=>{root.innerHTML="";renderApp();};
    root.querySelectorAll(".pickrow").forEach(r=>r.onclick=()=>{
      const t=ticketByRef(r.dataset.tid);
      t.epicId=t.epicId===e.id?"":e.id;touch(t);draw();});
  };
  draw();
}

