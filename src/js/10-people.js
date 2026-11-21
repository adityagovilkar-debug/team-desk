/* ===================== PEOPLE (Phase 1: roster; skills matrix comes in Phase 2) ===================== */
function renderPeopleSidebar(){
  const side=document.getElementById("side");
  const f=renderPeopleSidebar;
  let list=state.people.slice();
  if(f._team)list=list.filter(p=>p.team===f._team);
  list.sort((a,b)=>a.name.localeCompare(b.name));
  side.innerHTML=`
    <div class="side-tools">
      <button class="primary" id="pNew" style="width:100%">＋ Add person</button>
      <button id="pMatrix" style="width:100%">⊞ Skill matrix &amp; pairing</button>
      <div class="filters"><select id="pfTeam"><option value="">All teams</option>
        ${state.settings.teams.map(t=>`<option value="${esc(t.id)}" ${f._team===t.id?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>
    </div>
    <div class="stats">
      ${state.settings.teams.map(t=>`<div class="stat"><b>${state.people.filter(p=>p.team===t.id).length}</b>${esc(t.name)}</div>`).join("")}
    </div>
    <div class="listwrap" id="pList">
      ${list.length?list.map(p=>{const ts=ticketsForPerson(p.id);
        return `<div class="pcard ${teamCls(p.team)} ${p.id===activePersonId?"active":""}" data-pid="${p.id}">
          <div class="pn">${esc(p.name)} ${openTPs(p).length?`<span class="tpbadge">🗣 ${openTPs(p).length}</span>`:""}</div>
          <div class="pr">${esc(p.role||teamOf(p.team).name)} · ${ts.length} ticket${ts.length===1?"":"s"}${ts.filter(isOpen).length?" · "+ts.filter(isOpen).length+" open":""}</div>
        </div>`;}).join(""):`<div class="empty">No people yet.<br><br>They're added automatically when you name someone on a ticket.</div>`}
    </div>`;
  side.querySelector("#pNew").onclick=()=>{
    const n=prompt("Name?");if(!n)return;
    const id=personIdByName(n,f._team||"portal");activePersonId=id;peopleMatrix=false;renderApp();};
  side.querySelector("#pfTeam").onchange=e=>{f._team=e.target.value;renderPeopleSidebar();};
  side.querySelectorAll(".pcard").forEach(c=>c.onclick=()=>{activePersonId=c.dataset.pid;peopleMatrix=false;renderApp();});
  const mb=side.querySelector("#pMatrix");if(mb)mb.onclick=()=>{peopleMatrix=true;renderApp();};
}

/* ---------- skill matrix / pairing ---------- */
function renderMatrix(){
  const det=document.getElementById("detail");
  const skills=allSkillNames();
  const people=state.people.slice().sort((a,b)=>a.team.localeCompare(b.team)||a.name.localeCompare(b.name));
  const gaps=busFactorGaps();
  if(!skills.length||!people.length){
    det.innerHTML=nopick("Nothing to chart yet.<br><br>Rate someone's skills, or tag a few tickets, and the matrix builds itself.");
    return;}
  det.innerHTML=`<div class="dash">
    <div class="dash-head"><h1>Skill matrix</h1><span class="faint">both teams · rating, with ticket evidence beneath</span>
      <span style="flex:1"></span><button class="sm" id="mx-back">← People</button></div>
    <div class="matwrap"><table class="matrix">
      <thead><tr><th class="who">Person</th>
        ${skills.map(s=>`<th data-skill="${esc(s)}" title="Click to rank everyone for ${esc(s)}">${esc(s)}</th>`).join("")}</tr></thead>
      <tbody>${people.map(p=>{const ev=evidenceFor(p.id);
        return `<tr><td class="who" data-person="${p.id}" style="cursor:pointer">${esc(p.name)}
          <div class="wt">${esc(teamOf(p.team).name)} · ${openLoad(p.id)} open</div></td>
          ${skills.map(s=>{const sk=skillOf(p,s);const c=sk?curRating(sk):null;const e=ev[s]||0;
            return `<td><div class="cell ${c?"":"none"}">
              <b style="${c?`color:${ratingColor(c.rating)}`:""}">${c?c.rating:"·"}</b>
              ${e?`<span class="ev">${e} tkt</span>`:""}</div></td>`;}).join("")}</tr>`;}).join("")}
      </tbody></table></div>
    <div id="mx-pair"></div>
    <div class="dash-grid">
    ${gaps.single.length?`<div class="dashcard warn"><h3>⚠ Single point of failure<span class="cnt">${gaps.single.length}</span></h3>
      <p class="faint" style="font-size:11.5px;margin:0 0 8px">Exactly one person rated 6+. If they're on leave, this is what stops.</p>
      ${gaps.single.slice(0,10).map(g=>`<div class="dashitem" data-gapskill="${esc(g.skill)}">
        <span class="di-main">${esc(g.skill)}</span>
        <span class="di-sub">${esc(g.able[0].p.name)} only · ${esc(teamOf(g.able[0].p.team).name)}</span></div>`).join("")}</div>`:""}
    ${gaps.unrated.length?`<div class="dashcard"><h3>Unrated skills<span class="cnt">${gaps.unrated.length}</span></h3>
      <p class="faint" style="font-size:11.5px;margin:0 0 8px">Ticket evidence exists but nobody's rated — not a risk, just a blank you could fill.</p>
      ${gaps.unrated.slice(0,10).map(g=>`<div class="dashitem" data-gapskill="${esc(g.skill)}">
        <span class="di-main">${esc(g.skill)}</span>
        <span class="di-sub">${g.ranked.length} with evidence</span></div>`).join("")}</div>`:""}
    </div>
  </div>`;
  det.querySelector("#mx-back").onclick=()=>{peopleMatrix=false;renderApp();};
  det.querySelectorAll("[data-person]").forEach(c=>c.onclick=()=>{activePersonId=c.dataset.person;peopleMatrix=false;renderApp();});
  det.querySelectorAll("[data-skill]").forEach(h=>h.onclick=()=>{matrixSkill=h.dataset.skill;drawPairPanel();});
  det.querySelectorAll("[data-gapskill]").forEach(d=>d.onclick=()=>{
    matrixSkill=d.dataset.gapskill;drawPairPanel();
    const el=document.getElementById("mx-pair");if(el)el.scrollIntoView({block:"center",behavior:"smooth"});});
  if(matrixSkill&&skills.includes(matrixSkill))drawPairPanel();
}
function drawPairPanel(){
  const host=document.getElementById("mx-pair");if(!host)return;
  const ranked=rankedFor(matrixSkill);
  host.innerHTML=`<div class="pairpanel">
    <div class="sec-title"><h3>Who can do ${esc(matrixSkill)}?</h3><div class="ln"></div>
      <button class="ghost sm" id="pp-x">✕</button></div>
    ${ranked.length?ranked.map(x=>`<div class="pairrow" data-goperson="${x.p.id}" style="cursor:pointer">
      <span class="sdot" style="width:30px;height:30px;flex:0 0 30px;color:${x.rating!==null?ratingColor(x.rating):"var(--faint)"}">${x.rating!==null?x.rating:"·"}</span>
      <span class="pn2">${esc(x.p.name)}</span>
      ${teamPill(x.p.team)}
      <span class="faint" style="font-size:11px">${x.ev?x.ev+" ticket"+(x.ev===1?"":"s"):"no ticket evidence"}</span>
      <span class="pl">${x.load} open now</span></div>`).join("")
      :`<p class="faint" style="font-size:12px">Nobody rated or evidenced for this yet.</p>`}
    <p class="faint" style="font-size:11.5px;margin-top:10px">Ranked across both teams. Load is what stops you pairing someone already carrying five tickets.</p>
  </div>`;
  host.querySelector("#pp-x").onclick=()=>{matrixSkill="";host.innerHTML="";};
  host.querySelectorAll("[data-goperson]").forEach(r=>r.onclick=()=>{
    activePersonId=r.dataset.goperson;peopleMatrix=false;renderApp();});
}
function renderPeopleDetail(){
  const det=document.getElementById("detail");
  const p=personById(activePersonId);
  if(!p){det.innerHTML=nopick(state.people.length?"Pick someone on the left.":"The roster fills itself as you name people on tickets.");return;}
  const ts=ticketsForPerson(p.id);
  const tagCount=evidenceFor(p.id);
  const evidence=Object.entries(tagCount).sort((a,b)=>b[1]-a[1]);
  const sugg=suggestObservations().filter(s=>s.personId===p.id);
  const obs=p.observations.slice().sort((a,b)=>a.date<b.date?1:-1);
  det.innerHTML=`
    <div class="detail-head">
      <div class="dh-top"><div style="flex:1">
        <div class="dh-id">${teamPill(p.team)}</div>
        <h1 id="pnName" style="cursor:text">${esc(p.name)}</h1></div>
        <button class="ghost" id="pnDel" title="Remove from roster">🗑</button></div>
      <div class="dh-dates"><span>${ts.length} tickets</span><span>${ts.filter(isOpen).length} open now</span>
        <span>${ts.filter(t=>t.myStatus==="done").length} closed</span></div>
      <div class="tabs"></div>
    </div>
    <div class="detail-body">
      <div class="grid2">
        <div class="field"><label>Team</label><select id="pn-team">${state.settings.teams.map(t=>`<option value="${esc(t.id)}" ${p.team===t.id?"selected":""}>${esc(t.name)}</option>`).join("")}</select></div>
        <div class="field"><label>Role</label><input id="pn-role" value="${esc(p.role)}" placeholder="Fiori developer"></div>
      </div>
      <div class="field"><label>Notes</label><textarea id="pn-note" style="min-height:60px">${esc(p.note)}</textarea></div>

      <div class="sec-title"><h3>Skills</h3><div class="ln"></div>
        <button class="sm primary" id="sk-add">＋ Rate a skill</button></div>
      ${p.skills.length?p.skills.slice().sort((a,b)=>(curRating(b)?curRating(b).rating:-1)-(curRating(a)?curRating(a).rating:-1)).map(sk=>{
        const c=curRating(sk),pr=prevRating(sk),ev=tagCount[sk.skill]||0;
        const delta=c&&pr?c.rating-pr.rating:0;
        return `<div class="skillrow" data-skid="${sk.id}">
          <span class="sdot" style="color:${c?ratingColor(c.rating):"var(--faint)"}">${c?c.rating:"·"}</span>
          <span class="sname">${esc(sk.skill)}</span>
          <span class="strend">${delta>0?`<span style="color:var(--green)">↑ from ${pr.rating}</span> <span class="faint">(${fmtMonth(pr.on)})</span>`
            :delta<0?`<span style="color:var(--amber)">↓ from ${pr.rating}</span> <span class="faint">(${fmtMonth(pr.on)})</span>`
            :c?`<span class="faint">rated ${fmtDate(c.on)}</span>`:""}
            ${ratingStale(sk)?`<span class="stalechip" title="Older than 6 months">stale</span>`:""}</span>
          <span class="sev">${ev?`${ev} ticket${ev===1?"":"s"} tagged ${esc(sk.skill)}`:`<span class="faint">no ticket evidence</span>`}</span>
          <select class="sconf" data-sconf="${sk.id}">
            <option value="observed" ${sk.confidence==="observed"?"selected":""}>I've seen this</option>
            <option value="reported" ${sk.confidence==="reported"?"selected":""}>Told / secondhand</option></select>
          <button class="sm" data-srate="${sk.id}">Re-rate</button>
          <button class="ghost sm nact" data-sdel="${sk.id}">✕</button>
          ${sk.history.length>1?`<div style="flex-basis:100%;font-size:11px;color:var(--faint);font-family:var(--mono);padding-left:44px">
            ${sk.history.map(h=>`${h.rating}<span style="opacity:.5"> (${fmtMonth(h.on)})</span>`).join(" → ")}</div>`:""}
        </div>`;}).join("")
        :`<p class="faint" style="font-size:12px">No ratings yet. Rate a skill and it appears in the matrix and the pairing view.</p>`}

      <div class="sec-title" style="margin-top:24px"><h3>Evidence from tickets</h3><div class="ln"></div></div>
      ${evidence.length?`<div class="chiprow">${evidence.map(([g,n])=>{const r=skillOf(p,g);const c=r?curRating(r):null;
        return `<span class="chip" data-rateev="${esc(g)}">${esc(g)} <span class="faint">×${n}</span>${c?` <b style="color:${ratingColor(c.rating)}">${c.rating}</b>`:` <span class="faint">unrated</span>`}</span>`;}).join("")}</div>
        <p class="faint" style="font-size:11.5px;margin-top:8px">Derived from tags on tickets they actually worked — independent of any rating you give. Click one to rate it.</p>`
        :`<p class="faint" style="font-size:12px">No tagged tickets yet, so there's nothing to derive. Tag tickets and this fills in on its own.</p>`}

      <div class="sec-title" style="margin-top:26px"><h3>🗣 Talking points</h3><div class="ln"></div></div>
      <div class="row" style="margin-bottom:8px">
        <input id="tp-new" placeholder="Park something to raise with ${esc(p.name)} — surfaces in their team's next sync (Enter)">
      </div>
      ${p.talkingPoints.length?p.talkingPoints.slice().sort((a,b)=>(a.done?1:0)-(b.done?1:0)||b.createdAt-a.createdAt).map(tp=>`
        <div class="tprow ${tp.done?"done":""}">
          <span class="chk ${tp.done?"done":""}" data-tpchk="${tp.id}" style="cursor:pointer;width:16px;height:16px;flex:0 0 16px;border:1.5px solid var(--line2);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;${tp.done?"background:var(--green);border-color:var(--green);color:var(--on-accent)":""}">${tp.done?"✓":""}</span>
          <span class="tp-t" data-tptx="${tp.id}">${linkify(tp.text)}</span>
          <span class="faint" style="font-size:10.5px;font-family:var(--mono)">${tp.done?"raised "+fmtDate(tp.doneOn):""}</span>
          <button class="ghost sm nact" data-tpdel="${tp.id}">✕</button></div>`).join("")
        :`<p class="faint" style="font-size:12px">Nothing parked. This replaces the mental note that evaporates between Tuesday and Thursday.</p>`}

      <div class="sec-title" style="margin-top:26px"><h3>Observations</h3><div class="ln"></div>
        <button class="sm primary" id="ob-add">＋ Log an observation</button></div>
      ${sugg.length?sugg.map(s=>`<div class="sugg" data-sk="${esc(s.key)}">
        <div class="sg-why">Suggested — ${esc(s.why)}</div>
        <div class="sg-txt">${esc(s.text)}</div>
        <div class="sg-act"><button class="sm primary" data-sacc="${esc(s.key)}">Log it</button>
          <button class="sm ghost" data-sdis="${esc(s.key)}">Not worth recording</button></div></div>`).join(""):""}
      ${obs.length?obs.map(o=>{const tk=o.ticketId?ticketByRef(o.ticketId):null;
        return `<div class="obs k-${o.kind}" data-oid="${o.id}">
          <div class="otop">
            <b style="color:${OBS_KINDS[o.kind].color}">${OBS_KINDS[o.kind].icon} ${OBS_KINDS[o.kind].label}</b>
            <span class="mono">${fmtDate(o.date)}</span>
            <span class="confchip ${o.confidence}">${o.confidence==="observed"?"I saw this":"reported"}</span>
            ${o.source?`<span>via ${esc(o.source)}</span>`:""}
            ${tk?`<span class="chip" data-obgo="${esc(o.ticketId)}" style="padding:1px 8px;font-size:11px">${esc(tk.ticketId||"ticket")}</span>`:""}
            ${o.includeInBrief?`<span class="briefchip" title="Will appear in exports">IN BRIEF</span>`:""}
            <span style="margin-left:auto"></span>
            <button class="ghost sm" data-obrief="${o.id}" title="${o.includeInBrief?"Remove from exports":"Allow in exports"}">${o.includeInBrief?"🔓":"🔒"}</button>
            <button class="ghost sm nact" data-obdel="${o.id}">✕</button></div>
          <div class="otxt" data-obtxt="${o.id}">${linkify(o.text)}</div></div>`;}).join("")
        :`<p class="faint" style="font-size:12px">Nothing recorded. Dated, factual entries tied to a ticket are the ones worth having — they hold up when someone asks why a delivery slipped.</p>`}
      <p class="faint" style="font-size:11.5px;margin-top:10px">🔒 Observations stay out of every export unless you unlock one individually.</p>

      <div class="sec-title" style="margin-top:26px"><h3>Their tickets</h3><div class="ln"></div></div>
      ${ts.length?ts.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(t=>`<div class="dashitem" data-goto="${t.id}">
        <span class="pill ${MY_STATUS[t.myStatus].cls}">${MY_STATUS[t.myStatus].label}</span>
        <span class="di-main">${esc(ticketLabel(t))}</span>
        <span class="di-sub">${esc(t.tags.join(", "))}</span></div>`).join("")
        :`<p class="faint" style="font-size:12px">Nothing assigned yet.</p>`}

      <div class="sec-title" style="margin-top:26px"><h3>Meetings with ${esc(p.name)}</h3><div class="ln"></div>
        <button class="sm" id="pn-meet">＋ Log a 1:1</button></div>
      ${(()=>{const ms=meetingsForPerson(p.id).sort((a,b)=>a.date<b.date?1:-1);
        return ms.length?ms.map(mm=>`<div class="callcard" data-pnmt="${mm.id}">
          <span class="mkind">${MEETING_KINDS[mm.kind].icon} ${MEETING_KINDS[mm.kind].label}</span>
          <span class="cc-main">${esc(mm.title||MEETING_KINDS[mm.kind].label)}</span>
          <span class="cc-sub">${fmtDate(mm.date)}</span></div>`).join("")
        :`<p class="faint" style="font-size:12px">No 1:1s logged. Use this for calls about their demands or progress.</p>`;})()}
    </div>`;
  det.querySelector("#pnName").onclick=e=>editInline(e.target,p.name,v=>{if(v.trim())p.name=v.trim();touch(p);renderApp();});
  det.querySelector("#pn-team").onchange=e=>{p.team=e.target.value;touch(p);renderApp();};
  det.querySelector("#pn-role").onchange=e=>{p.role=e.target.value;touch(p);};
  det.querySelector("#pn-note").onchange=e=>{p.note=e.target.value;touch(p);};
  det.querySelector("#pnDel").onclick=()=>{
    const n=ticketsForPerson(p.id).length;
    if(!confirm("Remove "+p.name+" from the roster?"+(n?"\n\nThey're on "+n+" ticket(s) — they'll be unassigned from those.":"")))return;
    state.people=state.people.filter(x=>x.id!==p.id);purgeDeadLinks(state);
    activePersonId=null;markDirty();renderApp();};
  det.querySelectorAll("[data-goto]").forEach(d=>d.onclick=()=>gotoTicket(d.dataset.goto));
  det.querySelector("#pn-meet").onclick=()=>openMeetingModal({kind:"oneonone",team:p.team,personIds:[p.id],title:"1:1 with "+p.name});
  det.querySelectorAll("[data-pnmt]").forEach(d=>d.onclick=()=>openCall("meeting",d.dataset.pnmt));
  /* talking points */
  const tpn=det.querySelector("#tp-new");
  tpn.onkeydown=e=>{if(e.key!=="Enter")return;e.preventDefault();
    const v=tpn.value.trim();if(!v)return;
    p.talkingPoints.push(normTP({text:v}));touch(p);renderApp();};
  det.querySelectorAll("[data-tpchk]").forEach(b=>b.onclick=()=>{
    const tp=p.talkingPoints.find(x=>x.id===b.dataset.tpchk);
    tp.done=!tp.done;tp.doneOn=tp.done?todayStr():"";touch(p);renderApp();});
  det.querySelectorAll("[data-tptx]").forEach(el=>el.onclick=()=>{
    const tp=p.talkingPoints.find(x=>x.id===el.dataset.tptx);
    editInline(el,tp.text,v=>{tp.text=v;touch(p);renderApp();});});
  det.querySelectorAll("[data-tpdel]").forEach(b=>b.onclick=()=>{
    p.talkingPoints=p.talkingPoints.filter(x=>x.id!==b.dataset.tpdel);touch(p);renderApp();});
  /* skills */
  det.querySelector("#sk-add").onclick=()=>openRateModal(p,"");
  det.querySelectorAll("[data-rateev]").forEach(c=>c.onclick=()=>openRateModal(p,c.dataset.rateev));
  det.querySelectorAll("[data-srate]").forEach(b=>b.onclick=()=>{
    const sk=p.skills.find(x=>x.id===b.dataset.srate);openRateModal(p,sk.skill);});
  det.querySelectorAll("[data-sconf]").forEach(s=>s.onchange=e=>{
    p.skills.find(x=>x.id===s.dataset.sconf).confidence=e.target.value;touch(p);});
  det.querySelectorAll("[data-sdel]").forEach(b=>b.onclick=()=>{
    const sk=p.skills.find(x=>x.id===b.dataset.sdel);
    if(!confirm("Remove the "+sk.skill+" rating for "+p.name+"? The whole history goes."))return;
    p.skills=p.skills.filter(x=>x.id!==b.dataset.sdel);touch(p);renderApp();});
  /* observations */
  det.querySelector("#ob-add").onclick=()=>openObsModal(p,null);
  det.querySelectorAll("[data-sacc]").forEach(b=>b.onclick=()=>{
    const s=sugg.find(x=>x.key===b.dataset.sacc);openObsModal(p,s);});
  det.querySelectorAll("[data-sdis]").forEach(b=>b.onclick=()=>{dismissSuggestion(b.dataset.sdis);renderApp();});
  det.querySelectorAll("[data-obtxt]").forEach(el=>el.onclick=()=>{
    const o=p.observations.find(x=>x.id===el.dataset.obtxt);
    editInline(el,o.text,v=>{o.text=v;touch(p);renderApp();},true);});
  det.querySelectorAll("[data-obrief]").forEach(b=>b.onclick=()=>{
    const o=p.observations.find(x=>x.id===b.dataset.obrief);
    if(!o.includeInBrief&&!confirm("Allow this observation into exports and the Boss Brief?\n\nIt will be readable by anyone you share a generated brief with."))return;
    o.includeInBrief=!o.includeInBrief;touch(p);renderApp();});
  det.querySelectorAll("[data-obdel]").forEach(b=>b.onclick=()=>{
    if(!confirm("Delete this observation?"))return;
    p.observations=p.observations.filter(x=>x.id!==b.dataset.obdel);touch(p);renderApp();});
  det.querySelectorAll("[data-obgo]").forEach(c=>c.onclick=()=>gotoTicket(c.dataset.obgo));
}
function openRateModal(p,preset){
  const existing=preset?skillOf(p,preset):null;
  const cur=existing?curRating(existing):null;
  let picked=cur?cur.rating:5;
  const root=document.getElementById("modalRoot");
  const draw=()=>{
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:460px">
      <h2>${existing?"Re-rate":"Rate a skill"} — ${esc(p.name)}</h2>
      <div class="field"><label>Skill</label>
        <input id="rt-skill" value="${esc(preset||"")}" list="dl-skills" placeholder="Fiori" ${existing?"disabled":""} autocomplete="off">
        <datalist id="dl-skills">${allSkillNames().concat(state.settings.tags).filter((v,i,a)=>a.indexOf(v)===i).map(s=>`<option value="${esc(s)}">`).join("")}</datalist>
        <p class="faint" style="font-size:11px;margin:5px 0 0">Shared with the tag vocabulary, so ticket evidence lines up automatically.</p></div>
      <div class="field"><label id="rt-lab">Rating — ${picked}/10</label>
        <div class="ratebar" id="rt-bar">${[0,1,2,3,4,5,6,7,8,9,10].map(n=>`<button data-n="${n}" class="${n===picked?"on":""}">${n}</button>`).join("")}</div></div>
      ${cur?`<p class="faint" style="font-size:11.5px;margin:-6px 0 12px">Currently ${cur.rating}/10, rated ${fmtDate(cur.on)}. The old value is kept as history.</p>`:""}
      <div class="row"><div class="field"><label>Rated on</label><input type="date" id="rt-on" value="${todayStr()}"></div>
        <div class="field"><label>Confidence</label><select id="rt-conf">
          <option value="observed" ${(!existing||existing.confidence==="observed")?"selected":""}>I've seen this myself</option>
          <option value="reported" ${existing&&existing.confidence==="reported"?"selected":""}>Told / secondhand</option></select></div></div>
      <div class="field"><label>Note (optional)</label><input id="rt-note" placeholder="e.g. after the LUCA onboarding"></div>
      <div class="modal-foot"><button id="rt-x" class="ghost">Cancel</button><button id="rt-ok" class="primary">Save rating</button></div></div></div>`;
    /* update the bar in place — redrawing the dialog wiped the skill name, date and
       note typed before the score was picked */
    root.querySelectorAll("#rt-bar button").forEach(b=>b.onclick=()=>{picked=+b.dataset.n;
      root.querySelectorAll("#rt-bar button").forEach(x=>x.classList.toggle("on",+x.dataset.n===picked));
      root.querySelector("#rt-lab").textContent="Rating — "+picked+"/10";});
    root.querySelector("#rt-x").onclick=()=>root.innerHTML="";
    root.querySelector("#rt-ok").onclick=()=>{
      const name=canonTag(existing?existing.skill:root.querySelector("#rt-skill").value);
      if(!name){toast("Name the skill first",true);return;}
      let sk=skillOf(p,name);
      if(!sk){sk=normSkill({skill:name});p.skills.push(sk);}
      sk.confidence=root.querySelector("#rt-conf").value;
      sk.history.push(normRating({rating:picked,on:root.querySelector("#rt-on").value,note:root.querySelector("#rt-note").value.trim()}));
      sk.history.sort((a,b)=>a.on<b.on?-1:1);
      touch(p);root.innerHTML="";renderApp();toast(name+" → "+picked+"/10");};
  };
  draw();
}
function openObsModal(p,sugg){
  const root=document.getElementById("modalRoot");
  const tks=state.tickets.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:520px">
    <h2>Observation — ${esc(p.name)}</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">Record <b>what happened and when</b>, not what someone is like. The dated, ticket-linked version is the one that's useful later.</p>
    <div class="row"><div class="field"><label>Kind</label><select id="ob-kind">
        ${Object.entries(OBS_KINDS).map(([k,v])=>`<option value="${k}" ${sugg&&sugg.kind===k?"selected":""}>${v.icon} ${v.label}</option>`).join("")}</select></div>
      <div class="field"><label>Date</label><input type="date" id="ob-date" value="${todayStr()}"></div></div>
    <div class="field"><label>What happened</label><textarea id="ob-text" style="min-height:88px">${esc(sugg?sugg.text:"")}</textarea></div>
    <div class="row"><div class="field"><label>How do you know?</label><select id="ob-conf">
        <option value="observed" ${sugg?"selected":""}>I saw it myself</option>
        <option value="reported">Someone told me</option></select></div>
      <div class="field"><label>Source (if reported)</label><input id="ob-src" placeholder="Thomas"></div></div>
    <div class="field"><label>Related ticket (optional)</label><select id="ob-tk">
      <option value="">— none —</option>
      ${tks.map(t=>`<option value="${t.id}" ${sugg&&sugg.ticketId===t.id?"selected":""}>${esc(ticketLabel(t))}</option>`).join("")}</select></div>
    <p class="faint" style="font-size:11.5px">🔒 This stays out of exports and the Boss Brief unless you unlock it later.</p>
    <div class="modal-foot"><button id="ob-x" class="ghost">Cancel</button><button id="ob-ok" class="primary">Log it</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#ob-x").onclick=close;
  root.querySelector("#ob-ok").onclick=()=>{
    const txt=root.querySelector("#ob-text").value.trim();
    if(!txt){toast("Nothing to record",true);return;}
    p.observations.push(normObs({kind:root.querySelector("#ob-kind").value,date:root.querySelector("#ob-date").value,
      text:txt,confidence:root.querySelector("#ob-conf").value,source:root.querySelector("#ob-src").value.trim(),
      ticketId:root.querySelector("#ob-tk").value}));
    if(sugg)dismissSuggestion(sugg.key);
    touch(p);close();renderApp();toast("Observation logged");};
  root.querySelector("#ob-text").focus();
}

