/* ===================== TICKETS ===================== */
function renderTicketSidebar(){
  const f=renderTicketSidebar;
  const side=document.getElementById("side");
  side.innerHTML=`
    <div class="side-tools">
      <button class="primary" id="btnNew" style="width:100%">＋ New ticket</button>
      <div class="filters">
        <select id="fTeam"><option value="">All teams</option>${state.settings.teams.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}</select>
      </div>
      <div class="statusfilter">
        ${Object.entries(MY_STATUS).map(([k,v])=>{
          const on=(f._sts||[]).includes(k), n=state.tickets.filter(t=>t.myStatus===k).length;
          return `<span class="sfchip ${v.cls} ${on?"on":""}" data-sf="${k}"
            title="${on?"Showing":"Click to show only"} ${esc(v.label)}">${esc(v.label)}<b>${n}</b></span>`;}).join("")}
        ${(f._sts||[]).length?`<span class="sfchip clear" data-sfclear="1">clear</span>`:""}
      </div>
      <div class="filters">
        <select id="fTag"><option value="">Any tag</option>${(()=>{
          const inUse=tagsInUse();
          /* keep the current pick listed even if its last ticket just lost the tag,
             so the filter doesn't silently reset itself under you */
          if(f._tag&&!inUse.includes(f._tag))inUse.push(f._tag);
          return inUse.map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join("");})()}</select>
        <select id="fWho"><option value="">Anyone</option>${state.people.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select>
      </div>
      <label style="display:flex;align-items:center;gap:7px;text-transform:none;font-size:12px;letter-spacing:0;color:var(--muted);margin:0">
        <input type="checkbox" id="fHide" style="width:auto" ${f._hide?"checked":""}> Hide done</label>
    </div>
    <div class="stats" id="tkStats"></div>
    <div class="listwrap" id="tkList"></div>`;
  const q=(id,v)=>{const el=side.querySelector(id);el.value=v||"";return el;};
  q("#fTeam",f._team).onchange=e=>{f._team=e.target.value;renderTicketSidebar();};
  side.querySelectorAll("[data-sf]").forEach(c=>c.onclick=e=>{
    const k=c.dataset.sf;f._sts=f._sts||[];
    /* plain click narrows to just that status — the common case is "only these";
       shift-click builds a set without wiping what you already picked */
    if(e.shiftKey)f._sts=f._sts.includes(k)?f._sts.filter(x=>x!==k):f._sts.concat(k);
    else f._sts=(f._sts.length===1&&f._sts[0]===k)?[]:[k];
    renderTicketSidebar();});
  const sfc=side.querySelector("[data-sfclear]");
  if(sfc)sfc.onclick=()=>{f._sts=[];renderTicketSidebar();};
  q("#fTag",f._tag).onchange=e=>{f._tag=e.target.value;renderTicketSidebar();};
  q("#fWho",f._who).onchange=e=>{f._who=e.target.value;renderTicketSidebar();};
  side.querySelector("#fHide").onchange=e=>{f._hide=e.target.checked;renderTicketSidebar();};
  side.querySelector("#btnNew").onclick=()=>openQuickAdd();

  let list=state.tickets.slice();
  if(f._team)list=list.filter(t=>t.team===f._team);
  if((f._sts||[]).length)list=list.filter(t=>f._sts.includes(t.myStatus));
  if(f._tag)list=list.filter(t=>t.tags.includes(f._tag));
  if(f._who)list=list.filter(t=>t.assignees.includes(f._who));
  /* an explicit status selection wins — otherwise ticking "Done" then having it
     hidden by the checkbox would look like a bug */
  if(f._hide&&!(f._sts||[]).length)list=list.filter(t=>t.myStatus!=="done");
  list.sort((a,b)=>{
    const ao=isOpen(a)?0:1,bo=isOpen(b)?0:1;if(ao!==bo)return ao-bo;
    return (b.updatedAt||0)-(a.updatedAt||0);
  });

  const open=list.filter(isOpen).length;
  side.querySelector("#tkStats").innerHTML=`
    <div class="stat op"><b>${open}</b>open</div>
    <div class="stat bl"><b>${list.filter(t=>openHurdles(t).length).length}</b>blocked</div>
    <div class="stat dl"><b>${list.filter(t=>t.myStatus==="done").length}</b>done</div>`;
  /* Done tickets closed more than 30 days ago fold behind one row. After a few years
     they are most of the list, and drawing them all made every single edit slow.
     Picking "Done" in the status chips shows them all. */
  const cut30=addDays(-30);let older=[];
  if(!(f._sts||[]).includes("done")&&!f._older){
    older=list.filter(t=>!isOpen(t)&&t.id!==activeId&&(t.closedDate||dstr(new Date(t.updatedAt||0)))<cut30);
    if(older.length){const o=new Set(older);list=list.filter(t=>!o.has(t));}}

  const wrap=side.querySelector("#tkList");
  if(!list.length){wrap.innerHTML=`<div class="empty">No tickets match.<br><br><button class="sm" id="clr">Clear filters</button></div>`;
    const c=wrap.querySelector("#clr");if(c)c.onclick=()=>{f._team=f._tag=f._who="";f._sts=[];f._hide=false;renderTicketSidebar();};return;}
  wrap.innerHTML=list.map(t=>{
    const h=openHurdles(t).length,sl=slipCount(t),miss=promiseMissed(t);
    const stale=daysSince(lastUpdateTs(t));
    return `<div class="tcard ${teamCls(t.team)} st-${t.myStatus} ${t.id===activeId?"active":""}" data-id="${t.id}">
      <div class="tid">${esc(t.ticketId||"—")} <span class="faint" style="font-weight:400">${esc(t.source)}</span></div>
      <div class="ttitle">${esc(t.title||"(untitled)")}</div>
      <div class="meta">
        ${teamPill(t.team)}
        <span class="pill ${MY_STATUS[t.myStatus].cls}">${MY_STATUS[t.myStatus].label}</span>
        <span class="pill prio-${t.priority}">${t.priority}</span>
        ${t.assignees.length?`<span>${esc(t.assignees.map(personName).join(", "))}</span>`:""}
        ${h?`<span class="warnchip">🚧 ${h}</span>`:""}
        ${miss?`<span class="warnchip bad">ETA missed</span>`:sl?`<span class="warnchip">${sl}× slipped</span>`:""}
        ${gateProg(t)?`<span class="warnchip info">🚥 ${gateProg(t).done}/${gateProg(t).total}</span>`:""}
        ${subProg(t)?`<span class="warnchip info">☑ ${subProg(t).done}/${subProg(t).total}</span>`:""}
        ${nowUnblocked(t)?`<span class="warnchip good">✅ unblocked</span>`
          :openBlockersOf(t).length?`<span class="warnchip ${crossTeamBlockers(t).length?"bad":""}">⛓ ${openBlockersOf(t).length}</span>`:""}
        ${isStalled(t)?`<span class="warnchip bad">🧊 ${daysSince(lastMovementTs(t))}d</span>`
          :isOpen(t)&&stale>=state.settings.staleDays?`<span class="warnchip info">🕰 ${stale}d</span>`:""}
        ${t.bossRelevant?`<span class="bossflag">BOSS</span>`:""}
      </div></div>`;}).join("")
    +(older.length?`<div class="foldrow" id="tkOlder">Show ${older.length} older done ticket${older.length===1?"":"s"}</div>`
      :f._older?`<div class="foldrow" id="tkOlder">Fold done tickets older than 30 days</div>`:"");
  wrap.querySelectorAll(".tcard").forEach(c=>c.onclick=()=>{activeId=c.dataset.id;renderApp();});
  const fo=wrap.querySelector("#tkOlder");if(fo)fo.onclick=()=>{f._older=!f._older;renderTicketSidebar();};
}

function openQuickAdd(prefTeam){
  const root=document.getElementById("modalRoot");
  const teams=state.settings.teams;
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:470px"><h2>New ticket</h2>
    <div class="row"><div class="field" style="flex:0 0 150px"><label>Ticket ID</label><input id="qa-id" placeholder="MYIN-1234" autocomplete="off"></div>
      <div class="field"><label>Title</label><input id="qa-title" placeholder="What is it?" autocomplete="off"></div></div>
    <div class="row"><div class="field"><label>Team</label><select id="qa-team">${teams.map(t=>`<option value="${esc(t.id)}" ${t.id===(prefTeam||"portal")?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Source</label><select id="qa-src">${state.settings.sources.map(s=>`<option>${esc(s)}</option>`).join("")}</select></div>
      <div class="field" style="flex:0 0 90px"><label>Priority</label><select id="qa-prio">${PRIORITIES.map(p=>`<option ${p==="P3"?"selected":""}>${p}</option>`).join("")}</select></div></div>
    <div class="field"><label>Assigned to <span class="faint" style="text-transform:none">— new names are added to People automatically</span></label>
      <input id="qa-who" placeholder="John" autocomplete="off" list="dl-people"><datalist id="dl-people">${state.people.map(p=>`<option value="${esc(p.name)}">`).join("")}</datalist></div>
    <div id="qa-look"></div>
    <p class="faint" style="font-size:11.5px;margin:0">Everything else is optional — fill it in from the ticket detail or during a sync.</p>
    <div class="modal-foot"><button id="qa-cancel" class="ghost">Cancel</button><button id="qa-ok" class="primary">Create</button></div></div></div>`;
  const idEl=root.querySelector("#qa-id");idEl.focus();
  /* the "this sounds familiar" moment, automated — fires while he types the title,
     before the ticket even exists */
  const titleEl=root.querySelector("#qa-title"),lookHost=root.querySelector("#qa-look");
  const refreshLook=()=>{
    clearTimeout(refreshLook._t);
    refreshLook._t=setTimeout(()=>renderLookalikes(lookHost,
      {title:titleEl.value,description:"",tags:[],team:root.querySelector("#qa-team").value},null,{limit:3}),250);
  };
  titleEl.oninput=refreshLook;
  root.querySelector("#qa-team").onchange=refreshLook;
  const close=()=>root.innerHTML="";
  const create=()=>{
    const team=root.querySelector("#qa-team").value;
    const t=normTicket({ticketId:idEl.value.trim().toUpperCase(),title:root.querySelector("#qa-title").value.trim(),
      team:team,source:root.querySelector("#qa-src").value,priority:root.querySelector("#qa-prio").value,
      raisedDate:todayStr(),myStatus:"new"});
    const pid=personIdByName(root.querySelector("#qa-who").value,team);
    if(pid)t.assignees=[pid];
    state.tickets.unshift(t);markDirty();close();
    activeId=t.id;activeTab="work";view="tickets";renderApp();
    toast("Created "+(t.ticketId||"ticket"));
  };
  root.querySelector("#qa-ok").onclick=create;
  root.querySelector("#qa-cancel").onclick=close;
  root.querySelectorAll("input,select").forEach(el=>el.onkeydown=e=>{
    if(e.key==="Enter"){e.preventDefault();create();}if(e.key==="Escape")close();});
}

/* Duplicate copies the STRUCTURE (title pattern, subtasks, gates, tags, epic, team)
   but not the HISTORY — so "decommission system A" becomes a clean "system B" ticket
   with its steps reset, instead of retyping the whole checklist each time. */
function duplicateTicket(t){
  const c=normTicket({
    ticketId:"",title:(t.title||"")+" (copy)",
    source:t.source,team:t.team,tags:t.tags.slice(),priority:t.priority,epicId:t.epicId,
    subtasks:t.subtasks.map(x=>({title:x.title,owner:x.owner,note:"",done:false,doneOn:""})),
    gates:t.gates?{templateId:t.gates.templateId,name:t.gates.name,steps:t.gates.steps.map(st=>({text:st.text,done:false,doneOn:""}))}:null,
    myStatus:"new",raisedDate:todayStr()
  });
  state.tickets.unshift(c);markDirty();
  activeId=c.id;activeTab="work";renderApp();
  toast("Duplicated — set the new ID and title");
}
function openDependencyModal(t){
  const root=document.getElementById("modalRoot");
  let q="";
  const draw=()=>{
    /* anything that would create a loop is shown but disabled, with the reason —
       silently hiding it would look like the ticket had gone missing */
    const list=state.tickets.filter(x=>x.id!==t.id&&!t.blockedBy.includes(x.id))
      .filter(x=>!q||(x.ticketId+" "+x.title).toLowerCase().includes(q.toLowerCase()))
      .sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).slice(0,60);
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:560px"><h2>What is ${esc(t.ticketId||"this ticket")} waiting on?</h2>
      <p class="faint" style="font-size:12px;margin-top:-8px">Pick the ticket that has to finish first. Cross-team picks are the useful ones — that's the handoff you'd otherwise only spot in a call.</p>
      <div class="field"><input id="dp-q" value="${esc(q)}" placeholder="Filter by ID or title…" autocomplete="off"></div>
      <div class="picklist">${list.length?list.map(x=>{const bad=wouldCycle(t.id,x.id);
        return `<div class="pickrow" ${bad?"":`data-dppick="${esc(x.id)}"`} style="${bad?"opacity:.45;cursor:not-allowed":""}">
          <span class="tid" style="color:${teamColor(x.team)}">${esc(x.ticketId||"—")}</span>
          ${teamPill(x.team)}
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.title)}</span>
          ${bad?`<span class="faint" style="font-size:11px">would loop</span>`:`<span class="pill ${MY_STATUS[x.myStatus].cls}">${MY_STATUS[x.myStatus].label}</span>`}</div>`;}).join("")
        :`<div class="pickrow faint">No tickets match.</div>`}</div>
      <div class="modal-foot"><button id="dp-x" class="primary">Done</button></div></div></div>`;
    const qi=root.querySelector("#dp-q");
    qi.oninput=e=>{q=e.target.value;draw();
      const n=document.getElementById("dp-q");if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}};
    root.querySelector("#dp-x").onclick=()=>{root.innerHTML="";renderApp();};
    root.querySelectorAll("[data-dppick]").forEach(r=>r.onclick=()=>{
      t.blockedBy.push(r.dataset.dppick);touch(t);draw();
      toast("Now waiting on "+(ticketByRef(r.dataset.dppick).ticketId||"that ticket"));});
    qi.focus();
  };
  draw();
}
function renderTicketDetail(){
  const det=document.getElementById("detail");
  const t=activeTicket();
  if(!t){det.innerHTML=nopick(state.tickets.length?"Pick a ticket on the left.":"No tickets yet.<br><br><button class='sm' id='np'>＋ New ticket</button>");
    const b=det.querySelector("#np");if(b)b.onclick=()=>openQuickAdd();return;}
  const tabs=[["work","Work",0],["updates","Updates",t.updates.length],["hurdles","Hurdles",openHurdles(t).length],
    ["people","People &amp; POCs",t.assignees.length+t.contactIds.length],["resolution","Resolution",t.resolution?1:0]];
  det.innerHTML=ticketHeadBench(t,tabs)+`<div class="detail-body" id="tkBody"></div>`;
  det.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{activeTab=b.dataset.tab;renderTicketDetail();enterPulse("detail");});
  det.querySelectorAll("#tk-seg [data-s]").forEach(b=>b.onclick=()=>setTicketStatusBench(t,b.dataset.s,b));
  det.querySelectorAll("[data-goep]").forEach(a=>a.onclick=()=>{activeEpicId=a.dataset.goep;view="epics";renderApp();});
  det.querySelector("#tkTitle").onclick=e=>editInline(e.target,t.title,v=>{t.title=v;touch(t);renderApp();});
  det.querySelector("#tkDel").onclick=()=>deleteWithUndo("Deleted "+(t.ticketId||"the ticket"),()=>{
    state.tickets=state.tickets.filter(x=>x.id!==t.id);activeId=null;});
  det.querySelector("#tkDup").onclick=()=>duplicateTicket(t);
  const body=det.querySelector("#tkBody");
  if(activeTab==="work")tabWork(body,t);
  else if(activeTab==="updates")tabUpdates(body,t);
  else if(activeTab==="hurdles")tabHurdles(body,t);
  else if(activeTab==="people")tabPeople(body,t);
  else tabResolution(body,t);
  placeTabInd(det);
}

/* Shared gate strip — used on the Work tab and inside Sync capture, so "which gate
   are you at?" is answerable (and updatable) in both places. Clicking a step toggles
   it; the first open step is highlighted as "you are here". */
function renderGateStrip(host,t,onChange){
  if(!host)return;
  if(!t.gates){
    host.innerHTML=`<div class="gatebox"><div class="gb-h"><b>🚥 Delivery gates</b>
      <span class="faint" style="font-size:11.5px">— turn "how's it going?" into "which gate are you at?"</span>
      <span style="margin-left:auto"></span>
      <select id="gate-pick" style="width:auto;padding:4px 8px;font-size:12px">
        <option value="">＋ attach a checklist…</option>
        ${state.settings.gateTemplates.map(g=>`<option value="${esc(g.id)}">${esc(g.name)} (${g.steps.length})</option>`).join("")}
      </select></div></div>`;
    host.querySelector("#gate-pick").onchange=e=>{
      const tpl=state.settings.gateTemplates.find(g=>g.id===e.target.value);
      if(!tpl)return;
      t.gates={templateId:tpl.id,name:tpl.name,steps:tpl.steps.map(x=>normGateStep({text:x}))};
      touch(t);onChange();
    };
    return;
  }
  const nxt=gateNext(t),gp=gateProg(t);
  host.innerHTML=`<div class="gatebox"><div class="gb-h"><b>🚥 ${esc(t.gates.name||"Delivery gates")}</b>
      <span class="${gp.done===gp.total?"":"faint"}" style="font-size:11.5px;${gp.done===gp.total?"color:var(--green)":""}">${gp.done}/${gp.total}${gp.done===gp.total?" ✓ all gates passed":""}</span>
      <span style="margin-left:auto"></span>
      <button class="ghost sm" id="gate-del" title="Detach the checklist">✕</button></div>
    <div class="gaterow">
      ${t.gates.steps.map((st,i)=>`${i?`<span class="gatearrow">→</span>`:""}
        <span class="gstep ${st.done?"done":""} ${(!st.done&&nxt&&st.id===nxt.id)?"next":""}" data-gs="${st.id}"
          title="${st.done?"passed "+fmtDate(st.doneOn)+" — click to undo":"click when passed"}">
          ${st.done?"✓ ":""}${esc(st.text)}${st.done&&st.doneOn?` <span class="gs-on">${fmtDate(st.doneOn).slice(0,5)}</span>`:""}</span>`).join("")}
    </div></div>`;
  host.querySelector("#gate-del").onclick=()=>deleteWithUndo("Gate checklist detached",()=>{t.gates=null;t.updatedAt=Date.now();});
  host.querySelectorAll("[data-gs]").forEach(el=>el.onclick=()=>{
    const st=t.gates.steps.find(x=>x.id===el.dataset.gs);
    st.done=!st.done;st.doneOn=st.done?todayStr():"";
    touch(t);onChange();});
}
function tabWork(body,t){
  const lp=latestPromise(t);
  const disagree=t.theirStatus&&statusDisagrees(t);
  body.innerHTML=`
    ${disagree?`<div class="disagree">⚠ <b>Status mismatch.</b> They say “${esc(t.theirStatus)}”, you have it as <b>${MY_STATUS[t.myStatus].label}</b>. Worth asking about.</div>`:""}
    ${(()=>{const ob=openBlockersOf(t),xt=crossTeamBlockers(t);
      if(nowUnblocked(t))return `<div class="depbar clear">✅ <div><b>Every blocker is done.</b> This can move — worth confirming they've picked it back up.
        <div class="db-links">${blockersOf(t).map(b=>`<span class="depchip done" data-depgo="${esc(b.id)}">✓ ${esc(b.ticketId||"ticket")}</span>`).join("")}</div></div></div>`;
      if(!ob.length)return "";
      return `<div class="depbar ${xt.length?"cross":"blocked"}">⛓ <div><b>Waiting on ${ob.length} ticket${ob.length===1?"":"s"}.</b>
        ${xt.length?`${xt.length} of them sit${xt.length===1?"s":""} with <b>another team</b> — that's a handoff worth chasing directly.`:""}
        <div class="db-links">${ob.map(b=>`<span class="depchip ${b.team!==t.team?"cross":""}" data-depgo="${esc(b.id)}">${esc(b.ticketId||"ticket")} · ${esc(teamOf(b.team).name)}${slipCount(b)?" · "+slipCount(b)+"× slipped":""}</span>`).join("")}</div></div></div>`;})()}
    <div id="w-look"></div>
    <div id="w-seen"></div>
    ${patternForTicket(t.id)?`<div class="lookwrap">
      <div class="lk-h">⟲ Part of a known pattern</div>
      <div class="lookrow" id="w-gopat"><div class="lr-top"><span class="patbadge">PATTERN</span>
        <span class="lr-t">${esc(patternForTicket(t.id).title)}</span>
        <span class="seenbadge">seen ${patternForTicket(t.id).ticketIds.length}×</span></div>
        <div class="lr-why">click to open the write-up</div></div></div>`:""}
    <div class="mg"><div class="mg-h">What</div><div class="grid3">
      <div class="field"><label>Their status (JIRA / SNOW)</label><input id="w-their" value="${esc(t.theirStatus)}" list="dl-their" placeholder="In Progress"><datalist id="dl-their">${theirStatusOptions()}</datalist></div>
      <div class="field"><label>Priority</label><select id="w-prio">${PRIORITIES.map(p=>`<option ${t.priority===p?"selected":""}>${p}</option>`).join("")}</select></div>
      <div class="field"><label>Team</label><select id="w-team">${state.settings.teams.map(x=>`<option value="${esc(x.id)}" ${t.team===x.id?"selected":""}>${esc(x.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Epic</label><select id="w-epic"><option value="">— none —</option>
        ${state.epics.map(x=>`<option value="${esc(x.id)}" ${t.epicId===x.id?"selected":""}>${esc(x.name)}</option>`).join("")}</select></div>
    </div></div>
    <div id="w-gates"></div>
    <div class="mg"><div class="mg-h">When</div><div class="grid3">
      <div class="field"><label>Raised</label><input type="date" id="w-raised" value="${esc(t.raisedDate)}"></div>
      <div class="field"><label>Due</label><input type="date" id="w-due" value="${esc(t.dueDate)}"></div>
      <div class="field"><label>Closed</label><input type="date" id="w-closed" value="${esc(t.closedDate)}"></div>
    </div></div>
    ${(()=>{const ev=t.myStatus==="done"||t.evidence,hrs=t.estHours||t.actHours;
      const evHTML=`<div class="field"><label>Evidence of completion ${t.myStatus==="done"&&!t.evidence?`<span style="color:var(--amber);text-transform:none">— closed without evidence; a transport number or test result makes this checkable later</span>`:""}</label>
      <input id="w-evid" class="${t.myStatus==="done"&&!t.evidence?"evid-missing":""}" value="${esc(t.evidence)}" placeholder="e.g. H03K900812 → H02 21.06 · tested by Priya · screenshot dd-20260721.png">
      ${linkChips(t.evidence)}</div>`,hrsHTML=`<div class="grid3"><div class="field"><label>Estimated hours</label><input id="w-est" value="${esc(t.estHours)}" placeholder="8"></div>
      <div class="field"><label>Actual hours</label><input id="w-act" value="${esc(t.actHours)}" placeholder="14"></div></div>`;
      /* furniture only once it's used: evidence once the ticket is done (or has some), hours once there are any */
      return (ev||hrs?`<div class="mg"><div class="mg-h">Delivery</div>${ev?evHTML:""}${hrs?hrsHTML:""}</div>`:"")+
        (!ev||!hrs?`<details class="mg mg-more"><summary class="mg-h">More <span class="faint">${[!ev?"evidence":"",!hrs?"estimated & actual hours":""].filter(Boolean).join(" · ")}</span></summary>${!ev?evHTML:""}${!hrs?hrsHTML:""}</details>`:"");})()}

    <div class="ledger">
      <div class="lh"><b style="color:var(--txt);font-size:12.5px">📌 Commitment ledger</b>
        ${slipCount(t)?`<span class="warnchip">${slipCount(t)}× slipped</span>`:""}
        ${promiseMissed(t)?`<span class="warnchip bad">latest ETA missed</span>`:""}
        <span style="margin-left:auto"></span>
        <button class="sm" id="w-addp">＋ Log an ETA</button></div>
      ${etaRailHTML(t,"w-rail")}
      ${t.promises.length?`
        ${t.promises.length>1&&!etaRailHTML(t,"x")?`<div class="slipline" style="margin-bottom:8px">${promisesInOrder(t).map((p,i)=>`${i?'<span class="arw">→</span>':""}<span>${p.eta?fmtDate(p.eta):"?"}</span>`).join("")}</div>`:""}
        ${promisesInOrder(t).map((p,i)=>`<div class="promise ${i===t.promises.length-1?"latest":""} ${p.eta&&daysUntil(p.eta)<0&&t.myStatus!=="done"?"missed":""}" data-pid="${p.id}">
          <span class="pe">${p.eta?fmtDate(p.eta):"—"}</span>
          <span class="pg">told ${fmtDate(p.givenOn)}</span>
          <span class="pn" data-pnote="${p.id}" style="cursor:text">${esc(p.note||"—")}</span>
          <button class="ghost sm" data-pdel="${p.id}">✕</button></div>`).join("")}`
        :`<div class="faint" style="font-size:12px">No ETA recorded yet. Log one each time they give you a date — that's what makes slippage visible later.</div>`}
    </div>

    <div class="field"><label>Description</label><textarea id="w-desc" style="min-height:90px">${esc(t.description)}</textarea></div>
    <div class="field"><label>Tags <span class="faint" style="text-transform:none">— shared with the skills vocabulary</span></label>
      <div class="chiprow" id="w-tags">
        ${t.tags.map(g=>`<span class="chip" data-tag="${esc(g)}">${esc(g)} <span class="x">✕</span></span>`).join("")}
        <input id="w-tagin" list="dl-tags" placeholder="+ tag" style="width:130px;padding:3px 9px">
        <datalist id="dl-tags">${tagOptionsHtml()}</datalist></div></div>

    <div class="sec-title"><h3>Objects / components touched</h3><div class="ln"></div><button class="sm" id="w-addobj">＋ Add</button></div>
    ${t.objects.length?`<div class="tbl-wrap"><table><thead><tr><th style="width:34%">Name</th><th>Note</th><th style="width:40px"></th></tr></thead><tbody>
      ${t.objects.map(o=>`<tr><td><input value="${esc(o.name)}" data-oname="${o.id}"></td>
        <td><input value="${esc(o.note)}" data-onote="${o.id}"></td>
        <td><button class="ghost sm" data-odel="${o.id}">✕</button></td></tr>`).join("")}
    </tbody></table></div>`:`<p class="faint" style="font-size:12px">Nothing logged yet.</p>`}

    <div class="sec-title"><h3>Subtasks${subProg(t)?` <span class="faint" style="text-transform:none;letter-spacing:0">— ${subProg(t).done}/${subProg(t).total} done${subNext(t)?", next: "+esc(subNext(t).title||"(untitled)"):""}</span>`:""}</h3><div class="ln"></div></div>
    <p class="faint" style="font-size:11.5px;margin:-6px 0 8px">Break one ticket into its steps — e.g. a system decommission as analyse → migrate ADS → decommission — instead of a ticket per step. Use <b>⧉ Duplicate</b> (top-right) to reuse the same steps for the next system.</p>
    <div class="row" style="margin-bottom:8px"><input id="w-subnew" placeholder="Add a subtask and press Enter"></div>
    ${t.subtasks.length?t.subtasks.map(x=>`<div class="subrow ${x.done?"done":""}" data-sid="${x.id}">
      <span class="chk ${x.done?"done":""}" data-subchk="${x.id}" style="cursor:pointer;width:16px;height:16px;flex:0 0 16px;border:1.5px solid var(--line2);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;${x.done?"background:var(--green);border-color:var(--green);color:var(--on-accent)":""}">${x.done?"✓":""}</span>
      <span class="sub-t" data-subtx="${x.id}">${esc(x.title||"(untitled)")}</span>
      <input class="sub-ow" value="${esc(x.owner)}" placeholder="owner" data-subow="${x.id}">
      <button class="ghost sm" data-subnote="${x.id}" title="Note / findings for this step">📝</button>
      <button class="ghost sm nact" data-subdel="${x.id}">✕</button>
      ${x.note?`<div class="sub-note" data-subnx="${x.id}">↳ ${esc(x.note)}</div>`:""}
    </div>`).join(""):`<p class="faint" style="font-size:12px">No subtasks — this ticket is a single unit of work.</p>`}

    <div class="sec-title"><h3>Dependencies</h3><div class="ln"></div>
      <button class="sm" id="w-adddep">＋ Waiting on…</button></div>
    <p class="faint" style="font-size:11.5px;margin:-6px 0 8px">What this ticket is waiting on. The reverse — what it holds up — is worked out automatically, so the two can't disagree.</p>
    ${blockersOf(t).length?blockersOf(t).map(b=>`<div class="deprow ${isOpen(b)?"open":"closed"}" data-depopen="${esc(b.id)}">
      <span class="dp-id" style="color:${teamColor(b.team)}">${esc(b.ticketId||"—")}</span>
      ${teamPill(b.team)}
      <span class="dp-t">${esc(b.title||"(untitled)")}</span>
      <span class="pill ${MY_STATUS[b.myStatus].cls}">${MY_STATUS[b.myStatus].label}</span>
      <button class="ghost sm nact" data-depdel="${esc(b.id)}" title="Remove this dependency">✕</button></div>`).join("")
      :`<p class="faint" style="font-size:12px">Not waiting on anything.</p>`}
    ${blockingList(t.id).length?`<div style="margin-top:12px"><div class="faint" style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;font-weight:700">This is holding up ${blockingList(t.id).length} ticket${blockingList(t.id).length===1?"":"s"}</div>
      ${blockingList(t.id).map(b=>`<div class="deprow ${isOpen(b)?"open":"closed"}" data-depopen="${esc(b.id)}" style="margin-top:6px">
        <span class="dp-id" style="color:${teamColor(b.team)}">${esc(b.ticketId||"—")}</span>
        ${teamPill(b.team)}<span class="dp-t">${esc(b.title||"(untitled)")}</span>
        <span class="pill ${MY_STATUS[b.myStatus].cls}">${MY_STATUS[b.myStatus].label}</span></div>`).join("")}</div>`:""}

    <div class="sec-title"><h3>For my boss</h3><div class="ln"></div></div>
    <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:13px;letter-spacing:0;color:var(--txt)">
      <input type="checkbox" id="w-boss" style="width:auto" ${t.bossRelevant?"checked":""}> Flag this for my boss discussions</label>
    <div class="field" style="margin-top:10px"><label>What he needs to know</label><textarea id="w-bossnote" style="min-height:56px">${esc(t.bossNote)}</textarea></div>

    ${isVendorTeam(t.team)?`<div class="sec-title"><h3>Vendor (${esc(teamOf(t.team).vendorName||"outsourced")})</h3><div class="ln"></div>
        <button class="sm" id="w-logappr">＋ Log Prod approval</button></div>
      <div class="faint" style="font-size:12.5px">${sumHours(state.efforts.filter(e=>e.ticketId===t.id))}h logged on this demand.</div>
      ${approvalsForTicket(t.id).length?approvalsForTicket(t.id).map(a=>`<div class="actitem" style="margin-top:6px">
        <span class="mono" style="font-size:12px;flex:0 0 auto">${APPROVAL_KINDS[a.kind].icon} ${esc(APPROVAL_KINDS[a.kind].label)}</span>
        <span class="at">${esc(a.title||"—")}</span>
        <span class="appstat ${a.status}">${a.status==="approved"?"✓ approved "+fmtDate(a.decidedOn):a.status}</span>
        ${a.status==="pending"?`<button class="sm go" data-wapok="${a.id}">Approve</button>`:""}</div>`).join(""):""}`:""}`;

  const on=(sel,ev,fn)=>{const el=body.querySelector(sel);if(el)el[ev]=fn;};
  mountEtaRail(body,t,"w-rail");drawTicketSeen(body.querySelector("#w-seen"),t);
  /* only worth surfacing while it's still unsolved and not already filed under a pattern */
  if(!t.resolution&&!patternForTicket(t.id)){
    renderLookalikes(body.querySelector("#w-look"),
      {title:t.title,description:t.description,tags:t.tags,team:t.team},t.id,
      {onLink:h=>{
        if(h.kind==="pattern"){
          if(!h.item.ticketIds.includes(t.id))h.item.ticketIds.push(t.id);
          touch(h.item);renderApp();toast("Filed under “"+h.item.title+"”");
        }else{
          /* two tickets that look the same and neither is a pattern yet — make one from
             whichever has a resolution to seed it */
          const seed=h.item.resolution?h.item:(t.resolution?t:h.item);
          openPatternModal(seed);
        }}});
  }
  const gp=body.querySelector("#w-gopat");
  if(gp)gp.onclick=()=>{activePatternId=patternForTicket(t.id).id;knowledgeTab="patterns";view="knowledge";renderApp();};
  renderGateStrip(body.querySelector("#w-gates"),t,()=>renderApp());
  on("#w-evid","onchange",e=>{t.evidence=e.target.value.trim();touch(t);renderTicketDetail();});
  on("#w-my","onchange",e=>{setStatus(t,e.target.value);touch(t);renderApp();});
  on("#w-their","onchange",e=>{t.theirStatus=e.target.value.trim();touch(t);renderTicketDetail();});
  on("#w-prio","onchange",e=>{t.priority=e.target.value;touch(t);renderApp();});
  on("#w-raised","onchange",e=>{t.raisedDate=e.target.value;touch(t);renderApp();});
  on("#w-due","onchange",e=>{t.dueDate=e.target.value;touch(t);renderApp();});
  on("#w-closed","onchange",e=>{t.closedDate=e.target.value;touch(t);renderApp();});
  on("#w-team","onchange",e=>{t.team=e.target.value;touch(t);renderApp();});
  on("#w-epic","onchange",e=>{t.epicId=e.target.value;touch(t);renderApp();});
  on("#w-est","onchange",e=>{t.estHours=e.target.value.trim();touch(t);});
  on("#w-act","onchange",e=>{t.actHours=e.target.value.trim();touch(t);});
  on("#w-desc","onchange",e=>{t.description=e.target.value;touch(t);});
  /* subtasks */
  const subN=body.querySelector("#w-subnew");
  if(subN)subN.onkeydown=e=>{if(e.key!=="Enter")return;e.preventDefault();
    const v=e.target.value.trim();if(!v)return;
    t.subtasks.push(normSubtask({title:v}));touch(t);renderTicketDetail();
    const nn=document.getElementById("w-subnew");if(nn)nn.focus();};
  body.querySelectorAll("[data-subchk]").forEach(b=>b.onclick=()=>{
    const x=t.subtasks.find(y=>y.id===b.dataset.subchk);x.done=!x.done;x.doneOn=x.done?todayStr():"";touch(t);renderApp();});
  body.querySelectorAll("[data-subtx]").forEach(el=>el.onclick=()=>{
    const x=t.subtasks.find(y=>y.id===el.dataset.subtx);editInline(el,x.title,v=>{x.title=v;touch(t);renderApp();});});
  body.querySelectorAll("[data-subow]").forEach(i=>i.onchange=e=>{
    t.subtasks.find(y=>y.id===i.dataset.subow).owner=e.target.value;touch(t);});
  body.querySelectorAll("[data-subnote]").forEach(b=>b.onclick=()=>{
    const x=t.subtasks.find(y=>y.id===b.dataset.subnote);
    askText("Note on this step",{label:x.title||"",value:x.note||"",type:"textarea",placeholder:"What was found, what's left…"}).then(v=>{
      if(v===null)return;x.note=v;touch(t);renderTicketDetail();});});
  body.querySelectorAll("[data-subnx]").forEach(el=>el.onclick=()=>{
    const x=t.subtasks.find(y=>y.id===el.dataset.subnx);editInline(el,x.note,v=>{x.note=v;touch(t);renderApp();},true);});
  body.querySelectorAll("[data-subdel]").forEach(b=>b.onclick=()=>{
    t.subtasks=t.subtasks.filter(y=>y.id!==b.dataset.subdel);touch(t);renderApp();});
  on("#w-boss","onchange",e=>{t.bossRelevant=e.target.checked;touch(t);renderApp();});
  /* dependencies */
  body.querySelectorAll("[data-depgo]").forEach(c=>c.onclick=()=>gotoTicket(c.dataset.depgo,"work"));
  body.querySelectorAll("[data-depopen]").forEach(r=>r.onclick=()=>gotoTicket(r.dataset.depopen,"work"));
  body.querySelectorAll("[data-depdel]").forEach(b=>b.onclick=e=>{e.stopPropagation();
    t.blockedBy=t.blockedBy.filter(x=>x!==b.dataset.depdel);touch(t);renderApp();});
  const adep=body.querySelector("#w-adddep");if(adep)adep.onclick=()=>openDependencyModal(t);
  const wla=body.querySelector("#w-logappr");if(wla)wla.onclick=()=>openApprovalModal(t.team,t.id);
  body.querySelectorAll("[data-wapok]").forEach(b=>b.onclick=()=>{const a=state.approvals.find(x=>x.id===b.dataset.wapok);
    a.status="approved";a.decidedOn=todayStr();markDirty();renderTicketDetail();toast("Approved — recorded");});
  on("#w-bossnote","onchange",e=>{t.bossNote=e.target.value;touch(t);});
  on("#w-addp","onclick",()=>openPromiseModal(t));
  body.querySelectorAll("[data-pdel]").forEach(b=>b.onclick=()=>{
    t.promises=t.promises.filter(p=>p.id!==b.dataset.pdel);touch(t);renderApp();});
  body.querySelectorAll("[data-pnote]").forEach(el=>el.onclick=()=>{
    const p=t.promises.find(x=>x.id===el.dataset.pnote);
    editInline(el,p.note,v=>{p.note=v;touch(t);renderApp();});});
  /* tags */
  body.querySelectorAll("[data-tag]").forEach(c=>c.onclick=()=>{
    t.tags=t.tags.filter(x=>x!==c.dataset.tag);touch(t);renderApp();});
  on("#w-tagin","onkeydown",e=>{
    if(e.key!=="Enter")return;e.preventDefault();
    const v=canonTag(e.target.value);
    if(v&&!t.tags.includes(v))t.tags.push(v);
    e.target.value="";touch(t);renderApp();});
  on("#w-addobj","onclick",()=>{t.objects.push({id:uid(),name:"",note:""});touch(t);renderTicketDetail();});
  body.querySelectorAll("[data-oname]").forEach(i=>i.onchange=e=>{
    t.objects.find(o=>o.id===i.dataset.oname).name=e.target.value;touch(t);});
  body.querySelectorAll("[data-onote]").forEach(i=>i.onchange=e=>{
    t.objects.find(o=>o.id===i.dataset.onote).note=e.target.value;touch(t);});
  body.querySelectorAll("[data-odel]").forEach(b=>b.onclick=()=>{
    t.objects=t.objects.filter(o=>o.id!==b.dataset.odel);touch(t);renderTicketDetail();});
}
/* rough heuristic — only fires on clearly contradictory wording */
function statusDisagrees(t){
  const th=t.theirStatus.toLowerCase();
  if(!th)return false;
  /* whole words only, and not negated — "Incomplete" contains "complete" and
     "Not done" contains "done", and both used to read as "they say it's done" */
  const theyDone=/\b(done|closed|resolved|completed?|delivered)\b/.test(th)&&!/\bnot\b/.test(th);
  const theyProg=/(progress|develop|working|wip)/.test(th);
  if(theyDone&&t.myStatus!=="done")return true;
  if(theyProg&&(t.myStatus==="blocked"||t.myStatus==="new"))return true;
  return false;
}
function openPromiseModal(t){
  const root=document.getElementById("modalRoot");
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:420px"><h2>Log an ETA</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">Record what they committed to, as they said it. Team Desk keeps the history so slippage shows up on its own.</p>
    <div class="row"><div class="field"><label>ETA they gave</label><input type="date" id="pm-eta" value="${todayStr()}"></div>
      <div class="field"><label>Told on</label><input type="date" id="pm-on" value="${todayStr()}"></div></div>
    <div class="field"><label>Note (optional)</label><input id="pm-note" placeholder="e.g. after the BTP team unblocks the cert"></div>
    <div class="modal-foot"><button id="pm-c" class="ghost">Cancel</button><button id="pm-ok" class="primary">Log it</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#pm-ok").onclick=()=>{
    t.promises.push(normPromise({eta:root.querySelector("#pm-eta").value,givenOn:root.querySelector("#pm-on").value,
      note:root.querySelector("#pm-note").value.trim()}));
    touch(t);close();renderApp();toast("ETA logged");};
  root.querySelector("#pm-c").onclick=close;
  root.querySelector("#pm-eta").focus();
}

function tabUpdates(body,t){
  const ups=t.updates.slice().sort((a,b)=>b.ts-a.ts);
  body.innerHTML=`
    <div class="add-upd">
      <textarea id="u-new" placeholder="What did they tell you? (Ctrl+Enter to add)"></textarea>
      <button class="primary" id="u-add">Add update</button></div>
    ${ups.length?updatesTimelineHTML(ups)
      :`<p class="faint" style="font-size:12px">No updates yet. Anything captured during a sync lands here automatically.</p>`}`;
  const ta=body.querySelector("#u-new");
  const add=()=>{const v=ta.value.trim();if(!v)return;
    t.updates.push(normUpdate({text:v}));ta.value="";touch(t);renderApp();};
  body.querySelector("#u-add").onclick=add;
  ta.onkeydown=e=>{if(e.key==="Enter"&&e.ctrlKey){e.preventDefault();add();}};
  body.querySelectorAll("[data-utxt]").forEach(el=>el.onclick=()=>{
    const u=t.updates.find(x=>x.id===el.dataset.utxt);
    editInline(el,u.text,v=>{u.text=v;touch(t);renderApp();},true);});
  body.querySelectorAll("[data-udel]").forEach(b=>b.onclick=()=>{
    t.updates=t.updates.filter(u=>u.id!==b.dataset.udel);touch(t);renderApp();});
}

function tabHurdles(body,t){
  const open=t.hurdles.filter(h=>!h.resolvedOn),done=t.hurdles.filter(h=>h.resolvedOn);
  const card=h=>`<div class="hurdle ${h.resolvedOn?"resolved":""}" data-hid="${h.id}">
    <div class="htop">
      <select class="hk" data-hkind="${h.id}">${Object.entries(HURDLE_KINDS).map(([k,v])=>`<option value="${k}" ${h.kind===k?"selected":""}>${v.label}</option>`).join("")}</select>
      <input class="ho" value="${esc(h.owner)}" placeholder="Owner / who's blocking" data-howner="${h.id}">
      <span style="flex:1"></span>
      <button class="sm" data-htoggle="${h.id}">${h.resolvedOn?"↩ Reopen":"✓ Resolve"}</button>
      <button class="ghost sm" data-hdel="${h.id}">🗑</button>
    </div>
    <div class="htxt" data-htxt="${h.id}">${linkify(h.text||"(describe the hurdle)")}</div>
    ${h.resolvedOn?`<div class="hres" data-hres="${h.id}">↳ ${esc(h.resolution||"how was it cleared?")}</div>`:""}
    <div class="hmeta"><span>Raised ${fmtDate(h.raisedOn)}</span>${h.resolvedOn?`<span>Cleared ${fmtDate(h.resolvedOn)} · took ${Math.max(0,Math.round((new Date(h.resolvedOn)-new Date(h.raisedOn))/86400000))}d</span>`:`<span>${Math.max(0,-daysUntil(h.raisedOn))}d open</span>`}</div>
  </div>`;
  body.innerHTML=`
    <div class="sec-title"><h3>Open hurdles</h3><div class="ln"></div><button class="sm primary" id="h-add">＋ Add hurdle</button></div>
    ${open.length?open.map(card).join(""):`<p class="faint" style="font-size:12px">Nothing blocking right now.</p>`}
    ${done.length?`<div class="sec-title" style="margin-top:22px"><h3>Cleared</h3><div class="ln"></div></div>${done.map(card).join("")}`:""}
    <p class="faint" style="font-size:11.5px;margin-top:18px">Structured hurdles are what let you say “most of our delays are access requests” with numbers behind it.</p>`;
  body.querySelector("#h-add").onclick=()=>{
    t.hurdles.push(normHurdle({text:"",kind:"dependency"}));
    if(t.myStatus!=="done")setStatus(t,"blocked");
    touch(t);renderApp();};
  const H=id=>t.hurdles.find(h=>h.id===id);
  body.querySelectorAll("[data-hkind]").forEach(s=>s.onchange=e=>{H(s.dataset.hkind).kind=e.target.value;touch(t);});
  body.querySelectorAll("[data-howner]").forEach(i=>i.onchange=e=>{H(i.dataset.howner).owner=e.target.value;touch(t);});
  body.querySelectorAll("[data-htxt]").forEach(el=>el.onclick=()=>{
    const h=H(el.dataset.htxt);editInline(el,h.text,v=>{h.text=v;touch(t);renderApp();},true);});
  body.querySelectorAll("[data-hres]").forEach(el=>el.onclick=()=>{
    const h=H(el.dataset.hres);editInline(el,h.resolution,v=>{h.resolution=v;touch(t);renderApp();},true);});
  body.querySelectorAll("[data-htoggle]").forEach(b=>b.onclick=()=>{
    const h=H(b.dataset.htoggle);
    h.resolvedOn=h.resolvedOn?"":todayStr();
    if(!openHurdles(t).length&&t.myStatus==="blocked")setStatus(t,"progress");
    touch(t);renderApp();});
  body.querySelectorAll("[data-hdel]").forEach(b=>b.onclick=()=>{
    t.hurdles=t.hurdles.filter(h=>h.id!==b.dataset.hdel);touch(t);renderApp();});
}

function tabPeople(body,t){
  body.innerHTML=`
    <div class="sec-title"><h3>Working on this</h3><div class="ln"></div></div>
    <div class="chiprow" style="margin-bottom:6px">
      ${t.assignees.map(id=>`<span class="chip" data-adel="${esc(id)}">${esc(personName(id))} <span class="x">✕</span></span>`).join("")}
      <input id="p-add" placeholder="+ person" list="dl-ppl" style="width:150px;padding:3px 9px">
      <datalist id="dl-ppl">${state.people.map(p=>`<option value="${esc(p.name)}">`).join("")}</datalist></div>
    <p class="faint" style="font-size:11.5px">Type any name — unknown names are added to the roster on this ticket's team.</p>

    <div class="sec-title" style="margin-top:24px"><h3>Points of contact consulted</h3><div class="ln"></div><button class="sm" id="c-new">＋ New contact</button></div>
    <div class="chiprow" style="margin-bottom:6px">
      ${t.contactIds.map(id=>{const c=state.contacts.find(x=>x.id===id);
        return `<span class="chip" data-cdel="${esc(id)}">${esc(c?c.name:"?")}${c&&c.stack?` <span class="faint">· ${esc(c.stack)}</span>`:""} <span class="x">✕</span></span>`;}).join("")}
      ${state.contacts.length?`<select id="c-add" style="width:auto;padding:3px 9px"><option value="">+ link a contact</option>
        ${state.contacts.filter(c=>!t.contactIds.includes(c.id)).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}${c.stack?" — "+esc(c.stack):""}</option>`).join("")}</select>`:""}
    </div>
    <p class="faint" style="font-size:11.5px">Who you had to reach out to for answers on other stacks. This is the network that otherwise only lives in your head.</p>`;
  body.querySelectorAll("[data-adel]").forEach(c=>c.onclick=()=>{
    t.assignees=t.assignees.filter(x=>x!==c.dataset.adel);touch(t);renderApp();});
  const pa=body.querySelector("#p-add");
  pa.onkeydown=e=>{if(e.key!=="Enter")return;e.preventDefault();
    const id=personIdByName(e.target.value,t.team);
    if(id&&!t.assignees.includes(id))t.assignees.push(id);
    e.target.value="";touch(t);renderApp();};
  body.querySelectorAll("[data-cdel]").forEach(c=>c.onclick=()=>{
    t.contactIds=t.contactIds.filter(x=>x!==c.dataset.cdel);touch(t);renderApp();});
  const ca=body.querySelector("#c-add");
  if(ca)ca.onchange=e=>{if(e.target.value){t.contactIds.push(e.target.value);touch(t);renderApp();}};
  body.querySelector("#c-new").onclick=()=>openContactModal(t);
}
function openContactModal(t){
  const root=document.getElementById("modalRoot");
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:440px"><h2>New point of contact</h2>
    <div class="row"><div class="field"><label>Name</label><input id="cm-n" autocomplete="off"></div>
      <div class="field"><label>Stack / area</label><input id="cm-s" placeholder="BTP, AD, Network…" autocomplete="off"></div></div>
    <div class="row"><div class="field"><label>Team / org</label><input id="cm-o" autocomplete="off"></div>
      <div class="field"><label>Contact</label><input id="cm-c" placeholder="email / Teams" autocomplete="off"></div></div>
    <div class="field"><label>What they help with</label><textarea id="cm-note" style="min-height:50px"></textarea></div>
    <div class="modal-foot"><button id="cm-x" class="ghost">Cancel</button><button id="cm-ok" class="primary">Add</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#cm-ok").onclick=()=>{
    const c=normContact({name:root.querySelector("#cm-n").value.trim(),stack:root.querySelector("#cm-s").value.trim(),
      org:root.querySelector("#cm-o").value.trim(),contact:root.querySelector("#cm-c").value.trim(),
      note:root.querySelector("#cm-note").value.trim()});
    if(!c.name){close();return;}
    state.contacts.push(c);
    if(t&&!t.contactIds.includes(c.id))t.contactIds.push(c.id);
    markDirty();close();renderApp();toast("Contact added");};
  root.querySelector("#cm-x").onclick=close;
  root.querySelector("#cm-n").focus();
}

function tabResolution(body,t){
  const r=t.resolution;
  if(!r){
    body.innerHTML=`<div class="nopick" style="height:auto;padding:40px 20px">
      <div><p style="font-size:14px;color:var(--muted);max-width:440px;line-height:1.7">
        No resolution captured yet.<br><br>Sixty seconds now — symptom, cause, what actually fixed it — is what makes the
        next lookalike ticket cheap. This is the record you'll search when MYIN-2345 arrives.</p>
      <button class="primary" id="r-start" style="margin-top:6px">📝 Capture the resolution</button></div></div>`;
    body.querySelector("#r-start").onclick=()=>{
      t.resolution={symptom:t.title||"",cause:"",steps:"",timeTaken:t.actHours||"",notes:""};touch(t);renderTicketDetail();};
    return;
  }
  body.innerHTML=`
    <div class="field"><label>Symptom — how it presented</label><textarea id="r-sym" style="min-height:58px">${esc(r.symptom)}</textarea></div>
    <div class="field"><label>Root cause</label><textarea id="r-cause" style="min-height:58px">${esc(r.cause)}</textarea></div>
    <div class="field"><label>Fix — the steps that actually worked</label><textarea id="r-steps" style="min-height:130px">${esc(r.steps)}</textarea></div>
    <div class="grid2">
      <div class="field"><label>Time taken</label><input id="r-time" value="${esc(r.timeTaken)}" placeholder="4h / 2 days"></div>
      <div class="field"><label>Objects touched</label><input value="${esc(t.objects.map(o=>o.name).filter(Boolean).join(", ")||"—")}" disabled></div>
    </div>
    <div class="field"><label>Anything else worth knowing next time</label><textarea id="r-notes" style="min-height:70px">${esc(r.notes)}</textarea></div>
    ${(()=>{const pat=patternForTicket(t.id);
      return pat?`<div class="lookwrap"><div class="lk-h">⟲ Already part of a pattern</div>
        <div class="lookrow" id="r-gopat"><div class="lr-top"><span class="patbadge">PATTERN</span>
          <span class="lr-t">${esc(pat.title)}</span><span class="seenbadge">seen ${pat.ticketIds.length}×</span></div>
          <div class="lr-why">the general write-up lives there — keep it current</div></div></div>`
        :`<div class="lookwrap"><div class="lk-h">⟲ Seen this more than once?</div>
          <p class="faint" style="font-size:12px;margin:0 0 9px">Promote it to a Pattern and it stops being one ticket's history — it becomes the standard process, and it'll surface automatically the next time something like it arrives.</p>
          <button class="primary sm" id="r-promote">⬆ Promote to a pattern</button></div>`;})()}
    <div class="row" style="margin-top:4px">
      <button class="ghost danger" id="r-del" style="flex:0 0 auto">Discard resolution</button>
      <span style="flex:1"></span></div>`;
  const on=(s,f)=>{body.querySelector(s).onchange=e=>{f(e.target.value);touch(t);};};
  on("#r-sym",v=>r.symptom=v);on("#r-cause",v=>r.cause=v);on("#r-steps",v=>r.steps=v);
  on("#r-time",v=>r.timeTaken=v);on("#r-notes",v=>r.notes=v);
  body.querySelector("#r-del").onclick=()=>deleteWithUndo("Resolution discarded",()=>{t.resolution=null;t.updatedAt=Date.now();});
  const pb=body.querySelector("#r-promote");
  if(pb)pb.onclick=()=>openPatternModal(t);
  const rg=body.querySelector("#r-gopat");
  if(rg)rg.onclick=()=>{activePatternId=patternForTicket(t.id).id;knowledgeTab="patterns";view="knowledge";renderApp();};
}

