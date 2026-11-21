/* ===================== KNOWLEDGE (patterns + contacts) ===================== */
function activePattern(){return state.patterns.find(p=>p.id===activePatternId);}
function activeContact(){return state.contacts.find(c=>c.id===activeContactId);}
function renderKnowledgeSidebar(){
  const side=document.getElementById("side");
  const f=renderKnowledgeSidebar;
  /* Risks are live and reviewed on a date, so they have their own place in the rail;
     Knowledge keeps the reference material */
  const riskView=view==="risks",kt=riskView?"risks":(knowledgeTab==="risks"?"patterns":knowledgeTab);
  const isPat=kt==="patterns",isDec=kt==="decisions",isRisk=kt==="risks",isMent=kt==="mentions";
  let ments=mentionsFor("");
  let rks=state.risks.slice().sort((a,b)=>(a.status==="closed"?1:0)-(b.status==="closed"?1:0)||sevRank(a)-sevRank(b)||(a.reviewOn||"9999")<(b.reviewOn||"9999")?-1:1);
  let decs=state.decisions.slice().sort((a,b)=>a.date<b.date?1:-1);
  let pats=state.patterns.slice().sort((a,b)=>b.ticketIds.length-a.ticketIds.length||a.title.localeCompare(b.title));
  let cons=state.contacts.slice().sort((a,b)=>(a.stack||"").localeCompare(b.stack||"")||a.name.localeCompare(b.name));
  if(f._q){const q=f._q.toLowerCase();
    pats=pats.filter(p=>(p.title+" "+p.symptom+" "+p.cause+" "+p.steps+" "+p.tags.join(" ")).toLowerCase().includes(q));
    cons=cons.filter(c=>(c.name+" "+c.stack+" "+c.org+" "+c.note).toLowerCase().includes(q));
    decs=decs.filter(x=>(x.text+" "+x.by).toLowerCase().includes(q));
    rks=rks.filter(x=>(x.title+" "+x.detail+" "+x.owner+" "+x.mitigation).toLowerCase().includes(q));
    ments=ments.filter(x=>(mentionText(x)+" "+x.ref).toLowerCase().includes(q));}
  renderDecisionLedger._q=f._q||"";
  if(f._stack)cons=cons.filter(c=>c.stack===f._stack);
  const stacks=distinct(state.contacts.map(c=>c.stack));
  side.innerHTML=`
    <div class="side-tools">
      ${riskView?"":`<div class="segmented">
        <button class="${kt==="patterns"?"on":""}" data-kt="patterns">Patterns</button>
        <button class="${kt==="contacts"?"on":""}" data-kt="contacts">Contacts</button>
        <button class="${kt==="decisions"?"on":""}" data-kt="decisions">Decisions</button>
        <button class="${kt==="mentions"?"on":""}" data-kt="mentions">Incident notes</button></div>`}
      <button class="primary" id="kNew" style="width:100%">＋ ${kt==="patterns"?"New pattern":kt==="contacts"?"New contact":kt==="risks"?"New risk":kt==="mentions"?"Incident note":"Log a decision"}</button>
      <input id="kSearch" placeholder="Filter…" value="${esc(f._q||"")}" autocomplete="off">
      ${kt==="contacts"&&stacks.length?`<div class="filters"><select id="kStack"><option value="">Any stack</option>
        ${stacks.map(s=>`<option value="${esc(s)}" ${f._stack===s?"selected":""}>${esc(s)}</option>`).join("")}</select></div>`:""}
    </div>
    ${riskView?`<div class="stats">
      <div class="stat ov"><b>${liveRisks().length}</b>live</div>
      <div class="stat bl"><b>${liveRisks().filter(r=>r.severity==="high").length}</b>high</div>
      <div class="stat ${state.risks.filter(riskNeedsReview).length?"bl":""}"><b>${state.risks.filter(riskNeedsReview).length}</b>review due</div>
      <div class="stat dl"><b>${state.risks.filter(r=>r.status==="closed").length}</b>closed</div></div>`:`<div class="stats">
      <div class="stat op"><b>${state.patterns.length}</b>patterns</div>
      <div class="stat dl"><b>${state.tickets.filter(t=>t.resolution).length}</b>resolutions</div>
      <div class="stat"><b>${state.contacts.length}</b>contacts</div>
      <div class="stat"><b>${state.decisions.length}</b>decisions</div>
      <div class="stat ${state.mentions.filter(mentionNeedsAnswer).length?"bl":""}"><b>${state.mentions.length}</b>incident notes</div>
    </div>`}
    <div class="listwrap">
      ${isMent?(ments.length?ments.map(m=>`<div class="mcard ${m.id===activeMentionId?"active":""} ${mentionNeedsAnswer(m)?"needs":""}" data-mid="${m.id}">
          <div class="p2t">${esc(m.title||"(unnamed incident)")}</div>
          <div class="p2m"><span class="pill ${MENTION_STATUS[m.status].cls}">${esc(MENTION_STATUS[m.status].label)}</span>
            ${m.area?`<span class="stackchip">${esc(m.area)}</span>`:""}
            ${m.recurring?`<span class="seenbadge">recurring</span>`:""}
            <span class="faint mono">${fmtDate(m.mentionedOn)}</span></div>
        </div>`).join("")
        :`<div class="empty">${f._q?"No incident notes match.":"Nothing logged yet.<br><br>The incidents they mention in a call and close before the next one. Not worth a ticket, but the answer is worth keeping — add them from the sync queue as they come up."}</div>`)
      :isRisk?(rks.length?rks.map(r=>`<div class="rcard sev-${r.severity} st-${r.status} ${r.id===activeRiskId?"active":""}" data-rid="${r.id}">
          <div class="rt">${esc(r.title||"(untitled risk)")}</div>
          <div class="rm"><span class="pill ${RISK_SEV[r.severity].cls}">${RISK_SEV[r.severity].label}</span>
            <span>${esc(RISK_STATUS[r.status].label)}</span>
            ${riskNeedsReview(r)?`<span class="revchip">review due</span>`:""}
            ${r.owner?`<span class="faint">${esc(r.owner)}</span>`:""}</div>
        </div>`).join("")
        :`<div class="empty">${f._q?"No risks match.":"No risks logged.<br><br>The things that outlive one ticket — a team that's always slow, an exposure you're carrying. They'd otherwise stay in a meeting note."}</div>`)
      :isDec?(decs.length?decs.slice(0,40).map(x=>`<div class="pcard2" style="border-left-color:var(--teal)" data-did2="${x.id}">
          <div class="p2t" style="font-weight:500;font-size:12.5px">${esc(x.text.slice(0,80))}${x.text.length>80?"…":""}</div>
          <div class="p2m"><span class="mono">${fmtDate(x.date)}</span>${x.by?`<span>by ${esc(x.by)}</span>`:""}</div>
        </div>`).join("")
        :`<div class="empty">${f._q?"No decisions match.":"No decisions logged yet.<br><br>Log them from syncs — the 🧭 button — or from the pane on the right."}</div>`)
      :isPat?(pats.length?pats.map(p=>`<div class="pcard2 ${p.id===activePatternId?"active":""}" data-pid2="${p.id}">
          <div class="p2t">${esc(p.title||"(untitled pattern)")}</div>
          <div class="p2m"><span class="seenbadge">seen ${p.ticketIds.length}×</span>
            ${p.tags.slice(0,3).map(g=>`<span class="pill tag">${esc(g)}</span>`).join("")}</div>
        </div>`).join("")
        :`<div class="empty">${f._q?"No patterns match.":"No patterns yet.<br><br>When you capture a resolution and the same thing shows up again, promote it here — that's how a fix becomes a repeatable process."}</div>`)
      :(cons.length?cons.map(c=>`<div class="ccard ${c.id===activeContactId?"active":""}" data-cid2="${c.id}">
          <div class="p2t">${esc(c.name)}</div>
          <div class="p2m">${c.stack?`<span class="stackchip">${esc(c.stack)}</span>`:""}
            ${c.org?`<span>${esc(c.org)}</span>`:""}
            <span class="faint">${ticketsForContact(c.id).length} ticket${ticketsForContact(c.id).length===1?"":"s"}</span></div>
        </div>`).join("")
        :`<div class="empty">${f._q||f._stack?"No contacts match.":"No contacts yet.<br><br>The people you reach out to for answers on other stacks. Right now that list only lives in your head."}</div>`)}
    </div>`;
  side.querySelectorAll("[data-kt]").forEach(b=>b.onclick=()=>{
    knowledgeTab=b.dataset.kt;f._q="";f._stack="";renderApp();});
  side.querySelector("#kNew").onclick=()=>isPat?openPatternModal():isDec?openDecisionModal({}):isRisk?newRisk()
    :isMent?(()=>{activeMentionId=newMention(state.settings.teams[0].id,"").id;renderApp();})():openContactModal(null);
  const si=side.querySelector("#kSearch");
  si.oninput=e=>{clearTimeout(si._t);si._t=setTimeout(()=>{f._q=e.target.value;renderKnowledgeSidebar();
    const el=document.getElementById("kSearch");if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}},200);};
  const ks=side.querySelector("#kStack");if(ks)ks.onchange=e=>{f._stack=e.target.value;renderKnowledgeSidebar();};
  side.querySelectorAll("[data-pid2]").forEach(c=>c.onclick=()=>{activePatternId=c.dataset.pid2;renderApp();});
  side.querySelectorAll("[data-rid]").forEach(c=>c.onclick=()=>{activeRiskId=c.dataset.rid;renderApp();});
  side.querySelectorAll("[data-did2]").forEach(c=>c.onclick=()=>{
    const el=document.getElementById("dec-"+c.dataset.did2);
    if(el){el.scrollIntoView({block:"center",behavior:"smooth"});
      el.style.borderColor="var(--accent)";setTimeout(()=>{el.style.borderColor="";},1200);}});
  side.querySelectorAll("[data-cid2]").forEach(c=>c.onclick=()=>{activeContactId=c.dataset.cid2;renderApp();});
  side.querySelectorAll("[data-mid]").forEach(c=>c.onclick=()=>{activeMentionId=c.dataset.mid;renderApp();});
}
function openPatternModal(seedFrom){
  const root=document.getElementById("modalRoot");
  const r=seedFrom&&seedFrom.resolution;
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:560px">
    <h2>${seedFrom?"Promote to a pattern":"New pattern"}</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">${seedFrom?`Seeded from ${esc(seedFrom.ticketId||"this ticket")}. Edit it into the general version — the one that applies next time, not just to this ticket.`:"A problem you've seen more than once, written up once properly."}</p>
    <div class="field"><label>Title</label><input id="pt-t" value="${esc(seedFrom?(seedFrom.title||""):"")}" placeholder="Launchpad tiles blank for a business role" autocomplete="off"></div>
    <div class="field"><label>Symptom</label><textarea id="pt-sym" style="min-height:54px">${esc(r?r.symptom:"")}</textarea></div>
    <div class="field"><label>Root cause</label><textarea id="pt-c" style="min-height:54px">${esc(r?r.cause:"")}</textarea></div>
    <div class="field"><label>Fix</label><textarea id="pt-s" style="min-height:120px">${esc(r?r.steps:"")}</textarea></div>
    <div class="field"><label>Notes</label><textarea id="pt-n" style="min-height:50px">${esc(r?r.notes:"")}</textarea></div>
    <div class="modal-foot"><button id="pt-x" class="ghost">Cancel</button><button id="pt-ok" class="primary">${seedFrom?"Create pattern":"Create"}</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#pt-x").onclick=close;
  root.querySelector("#pt-ok").onclick=()=>{
    const p=normPattern({title:root.querySelector("#pt-t").value.trim(),
      symptom:root.querySelector("#pt-sym").value.trim(),cause:root.querySelector("#pt-c").value.trim(),
      steps:root.querySelector("#pt-s").value.trim(),notes:root.querySelector("#pt-n").value.trim(),
      tags:seedFrom?seedFrom.tags.slice():[],
      ticketIds:seedFrom?[seedFrom.id]:[],
      contactIds:seedFrom?seedFrom.contactIds.slice():[]});
    if(!p.title){toast("Give it a title first",true);return;}
    state.patterns.unshift(p);markDirty();close();
    activePatternId=p.id;knowledgeTab="patterns";view="knowledge";renderApp();
    toast("Pattern created");};
  root.querySelector("#pt-t").focus();
}
function renderKnowledgeDetail(){
  const det=document.getElementById("detail");
  const kt=view==="risks"?"risks":(knowledgeTab==="risks"?"patterns":knowledgeTab);
  if(kt==="patterns")renderPatternDetail(det);
  else if(kt==="decisions")renderDecisionLedger(det);
  else if(kt==="risks")renderRiskDetail(det);
  else if(kt==="mentions")renderMentionDetail(det);
  else renderContactDetail(det);
}
/* The standalone view of an incident note. Same form as the sync pane — one place
   the fields are defined, so the two can't drift. */
function renderMentionDetail(det){
  const m=activeMentionId?mentionById(activeMentionId):null;
  if(!m){det.innerHTML=nopick(state.mentions.length?"Pick an incident note on the left."
    :"No incident notes yet.<br><br>These are the incidents raised in a call that never became a ticket — mentioned one week, closed the next.<br><br>Add them from the sync queue while they're being talked about; the tool then keeps asking what happened until you've written it down.");return;}
  const needs=mentionNeedsAnswer(m);
  det.innerHTML=`
    <div class="detail-head">
      <div class="dh-top"><div style="flex:1;min-width:0">
        <div class="dh-id"><span class="mono" style="color:var(--amber)">🔔 INCIDENT NOTE</span>${teamPill(m.team)}
          <span class="pill ${MENTION_STATUS[m.status].cls}">${esc(MENTION_STATUS[m.status].label)}</span>
          ${m.recurring?`<span class="seenbadge">recurring</span>`:""}
          ${needs?`<span class="warnchip bad">no close-out</span>`:""}</div>
        <h1>${esc(m.title||"(unnamed incident)")}</h1></div>
        <button class="sm" id="mn-team" title="Move it to the other team">⇄ ${esc(teamOf(m.team).name)}</button></div>
      <div class="dh-dates"><span>Mentioned <b>${fmtDate(m.mentionedOn)}</b></span>
        <span>Closed <b>${m.closedOn?fmtDate(m.closedOn):"—"}</b></span>
        <span>Age <b>${mentionAge(m)}d</b></span></div>
      <div class="tabs"></div>
    </div>
    <div class="detail-body">${mentionFormHtml(m)}</div>`;
  det.querySelector("#mn-team").onclick=()=>{
    const ids=state.settings.teams.map(t=>t.id);
    m.team=ids[(ids.indexOf(m.team)+1)%ids.length];touch(m);renderApp();};
  wireMentionForm(det,m,gone=>{if(gone)activeMentionId=null;renderApp();});
}
function renderPatternDetail(det){
  const p=activePattern();
  if(!p){det.innerHTML=nopick(state.patterns.length?"Pick a pattern on the left."
    :"No patterns yet.<br><br>Capture a resolution on a closed ticket, then promote it here when the same thing recurs.");return;}
  const tks=p.ticketIds.map(ticketByRef).filter(Boolean).sort((a,b)=>(a.closedDate||"")<(b.closedDate||"")?1:-1);
  const times=tks.map(t=>t.resolution&&t.resolution.timeTaken).filter(Boolean);
  det.innerHTML=`
    <div class="detail-head">
      <div class="dh-top"><div style="flex:1;min-width:0">
        <div class="dh-id"><span class="patbadge">PATTERN</span><span class="seenbadge">seen ${tks.length}×</span></div>
        <h1 id="ptName" style="cursor:text">${esc(p.title||"(untitled)")}</h1></div>
        <button class="ghost" id="ptDel" title="Delete pattern">🗑</button></div>
      <div class="dh-dates">
        ${(()=>{const rd=tks.map(t=>t.raisedDate).filter(Boolean).sort();
          return `<span>First seen <b>${rd.length?fmtDate(rd[0]):"—"}</b></span>
        <span>Last seen <b>${rd.length?fmtDate(rd[rd.length-1]):"—"}</b></span>`;})()}
        ${times.length?`<span>Typical effort <b>${esc(times[0])}</b></span>`:""}
      </div>
      <div class="tabs"></div>
    </div>
    <div class="detail-body">
      <div class="field"><label>Symptom — how it presents</label><textarea id="pt2-sym" style="min-height:58px">${esc(p.symptom)}</textarea></div>
      <div class="field"><label>Root cause</label><textarea id="pt2-c" style="min-height:58px">${esc(p.cause)}</textarea></div>
      <div class="field"><label>Fix — the repeatable steps</label><textarea id="pt2-s" style="min-height:150px">${esc(p.steps)}</textarea></div>
      <div class="field"><label>Notes</label><textarea id="pt2-n" style="min-height:60px">${esc(p.notes)}</textarea></div>

      <div class="field"><label>Tags</label>
        <div class="chiprow" id="pt2-tags">
          ${p.tags.map(g=>`<span class="chip" data-ptag="${esc(g)}">${esc(g)} <span class="x">✕</span></span>`).join("")}
          <input id="pt2-tagin" list="dl-ptags" placeholder="+ tag" style="width:130px;padding:3px 9px">
          <datalist id="dl-ptags">${tagOptionsHtml()}</datalist></div></div>

      <div class="sec-title" style="margin-top:22px"><h3>Sightings</h3><div class="ln"></div>
        <button class="sm" id="pt2-link">🔗 Link a ticket</button></div>
      ${tks.length?tks.map(t=>`<div class="dashitem" data-ptgo="${t.id}">
        <span class="pill ${MY_STATUS[t.myStatus].cls}">${MY_STATUS[t.myStatus].label}</span>
        <span class="di-main">${esc(ticketLabel(t))}</span>
        <span class="di-sub">${t.raisedDate?fmtDate(t.raisedDate):""}${t.resolution&&t.resolution.timeTaken?" · "+esc(t.resolution.timeTaken):""}</span>
        <button class="ghost sm" data-ptunlink="${t.id}" title="Unlink">✕</button></div>`).join("")
        :`<p class="faint" style="font-size:12px">No tickets linked yet.</p>`}

      <div class="sec-title" style="margin-top:22px"><h3>Who to ask</h3><div class="ln"></div></div>
      <div class="chiprow">
        ${p.contactIds.map(id=>{const c=contactById(id);
          return `<span class="chip" data-pcdel="${esc(id)}">${esc(c?c.name:"?")}${c&&c.stack?` <span class="faint">· ${esc(c.stack)}</span>`:""} <span class="x">✕</span></span>`;}).join("")}
        ${state.contacts.length?`<select id="pt2-cadd" style="width:auto;padding:3px 9px"><option value="">+ link a contact</option>
          ${state.contacts.filter(c=>!p.contactIds.includes(c.id)).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}${c.stack?" — "+esc(c.stack):""}</option>`).join("")}</select>`:``}
      </div>
      <p class="faint" style="font-size:11.5px;margin-top:8px">The POC for this class of problem — so next time nobody has to work out who to chase.</p>
    </div>`;
  const q=s=>det.querySelector(s);
  q("#ptName").onclick=e=>editInline(e.target,p.title,v=>{if(v.trim())p.title=v.trim();touch(p);renderApp();});
  q("#pt2-sym").onchange=e=>{p.symptom=e.target.value;touch(p);};
  q("#pt2-c").onchange=e=>{p.cause=e.target.value;touch(p);};
  q("#pt2-s").onchange=e=>{p.steps=e.target.value;touch(p);};
  q("#pt2-n").onchange=e=>{p.notes=e.target.value;touch(p);};
  q("#ptDel").onclick=()=>{if(!confirm("Delete the pattern “"+p.title+"”?\n\nThe tickets behind it stay."))return;
    state.patterns=state.patterns.filter(x=>x.id!==p.id);activePatternId=null;markDirty();renderApp();};
  det.querySelectorAll("[data-ptag]").forEach(c=>c.onclick=()=>{
    p.tags=p.tags.filter(x=>x!==c.dataset.ptag);touch(p);renderApp();});
  q("#pt2-tagin").onkeydown=e=>{if(e.key!=="Enter")return;e.preventDefault();
    const v=canonTag(e.target.value);if(v&&!p.tags.includes(v))p.tags.push(v);
    e.target.value="";touch(p);renderApp();};
  q("#pt2-link").onclick=()=>openPatternLinkModal(p);
  det.querySelectorAll("[data-ptgo]").forEach(d=>d.onclick=()=>gotoTicket(d.dataset.ptgo,"resolution"));
  det.querySelectorAll("[data-ptunlink]").forEach(b=>b.onclick=e=>{e.stopPropagation();
    p.ticketIds=p.ticketIds.filter(x=>x!==b.dataset.ptunlink);touch(p);renderApp();});
  det.querySelectorAll("[data-pcdel]").forEach(c=>c.onclick=()=>{
    p.contactIds=p.contactIds.filter(x=>x!==c.dataset.pcdel);touch(p);renderApp();});
  const ca=q("#pt2-cadd");if(ca)ca.onchange=e=>{if(e.target.value){p.contactIds.push(e.target.value);touch(p);renderApp();}};
}
function openPatternLinkModal(p){
  const root=document.getElementById("modalRoot");
  const draw=()=>{
    const tks=state.tickets.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:560px"><h2>Sightings of “${esc(p.title)}”</h2>
      <p class="faint" style="font-size:12px;margin-top:-8px">Tick every ticket that turned out to be this same problem.</p>
      <div class="picklist">${tks.map(t=>{const on=p.ticketIds.includes(t.id);
        return `<div class="pickrow" data-tid3="${t.id}">
          <span class="chk" style="width:16px;height:16px;flex:0 0 16px;border:1.5px solid var(--line2);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:11px;${on?"background:var(--green);border-color:var(--green);color:var(--on-accent)":""}">${on?"✓":""}</span>
          <span class="tid">${esc(t.ticketId||"—")}</span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.title)}</span>
          ${t.resolution?`<span class="warnchip info">solved</span>`:""}</div>`;}).join("")}</div>
      <div class="modal-foot"><button id="pl-x" class="primary">Done</button></div></div></div>`;
    root.querySelector("#pl-x").onclick=()=>{root.innerHTML="";renderApp();};
    root.querySelectorAll(".pickrow").forEach(r=>r.onclick=()=>{
      const id=r.dataset.tid3;
      p.ticketIds=p.ticketIds.includes(id)?p.ticketIds.filter(x=>x!==id):p.ticketIds.concat(id);
      touch(p);draw();});
  };
  draw();
}
function renderContactDetail(det){
  const c=activeContact();
  if(!c){det.innerHTML=nopick(state.contacts.length?"Pick a contact on the left."
    :"No contacts yet.<br><br><button class='sm' id='cnp'>＋ New contact</button>");
    const b=det.querySelector("#cnp");if(b)b.onclick=()=>openContactModal(null);return;}
  const tks=ticketsForContact(c.id).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
  const pats=patternsForContact(c.id);
  det.innerHTML=`
    <div class="detail-head">
      <div class="dh-top"><div style="flex:1;min-width:0">
        <div class="dh-id">${c.stack?`<span class="stackchip">${esc(c.stack)}</span>`:""}${c.org?`<span class="faint" style="font-weight:400">${esc(c.org)}</span>`:""}</div>
        <h1 id="ctName" style="cursor:text">${esc(c.name)}</h1></div>
        <button class="ghost" id="ctDel" title="Delete contact">🗑</button></div>
      <div class="dh-dates"><span>${tks.length} ticket${tks.length===1?"":"s"}</span>
        <span>${pats.length} pattern${pats.length===1?"":"s"}</span>
        ${c.contact?`<span>${esc(c.contact)}</span>`:""}</div>
      <div class="tabs"></div>
    </div>
    <div class="detail-body">
      <div class="grid2">
        <div class="field"><label>Stack / area</label><input id="ct-s" value="${esc(c.stack)}" list="dl-stacks" placeholder="BTP, AD, Network…">
          <datalist id="dl-stacks">${distinct(state.contacts.map(x=>x.stack)).map(s=>`<option value="${esc(s)}">`).join("")}</datalist></div>
        <div class="field"><label>Team / org</label><input id="ct-o" value="${esc(c.org)}"></div>
      </div>
      <div class="field"><label>How to reach them</label><input id="ct-c" value="${esc(c.contact)}" placeholder="email / Teams"></div>
      <div class="field"><label>What they help with</label><textarea id="ct-n" style="min-height:70px">${esc(c.note)}</textarea></div>

      <div class="sec-title" style="margin-top:20px"><h3>Consulted on</h3><div class="ln"></div></div>
      ${tks.length?tks.map(t=>`<div class="dashitem" data-ctgo="${t.id}">
        <span class="pill ${MY_STATUS[t.myStatus].cls}">${MY_STATUS[t.myStatus].label}</span>
        <span class="di-main">${esc(ticketLabel(t))}</span>
        <span class="di-sub">${esc(teamOf(t.team).name)}</span></div>`).join("")
        :`<p class="faint" style="font-size:12px">Not linked to any ticket yet. Link them from a ticket's People &amp; POCs tab.</p>`}

      ${pats.length?`<div class="sec-title" style="margin-top:22px"><h3>Go-to for these patterns</h3><div class="ln"></div></div>
        ${pats.map(p=>`<div class="dashitem" data-ctpat="${p.id}"><span class="patbadge">PATTERN</span>
          <span class="di-main">${esc(p.title)}</span><span class="di-sub">seen ${p.ticketIds.length}×</span></div>`).join("")}`:""}
    </div>`;
  const q=s=>det.querySelector(s);
  q("#ctName").onclick=e=>editInline(e.target,c.name,v=>{if(v.trim())c.name=v.trim();touch(c);renderApp();});
  q("#ct-s").onchange=e=>{c.stack=e.target.value.trim();touch(c);renderApp();};
  q("#ct-o").onchange=e=>{c.org=e.target.value.trim();touch(c);};
  q("#ct-c").onchange=e=>{c.contact=e.target.value.trim();touch(c);};
  q("#ct-n").onchange=e=>{c.note=e.target.value;touch(c);};
  q("#ctDel").onclick=()=>{
    const n=ticketsForContact(c.id).length;
    if(!confirm("Delete "+c.name+"?"+(n?"\n\nThey're linked to "+n+" ticket(s); those links go too.":"")))return;
    state.contacts=state.contacts.filter(x=>x.id!==c.id);purgeDeadLinks(state);
    activeContactId=null;markDirty();renderApp();};
  det.querySelectorAll("[data-ctgo]").forEach(d=>d.onclick=()=>gotoTicket(d.dataset.ctgo));
  det.querySelectorAll("[data-ctpat]").forEach(d=>d.onclick=()=>{
    activePatternId=d.dataset.ctpat;knowledgeTab="patterns";renderApp();});
}

