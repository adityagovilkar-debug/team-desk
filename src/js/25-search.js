/* ===================== GLOBAL SEARCH ===================== */
function runGlobalSearch(qraw){
  const box=document.getElementById("gsearchResults");
  const q=String(qraw||"").trim().toLowerCase();
  if(q.length<2){box.classList.add("hide");return;}
  const hits=[];
  const push=(k,label,sub,go)=>{if(hits.length<40)hits.push({k,label,sub,go});};
  state.tickets.forEach(t=>{
    const hay=[t.ticketId,t.title,t.description,t.tags.join(" "),t.theirStatus,t.evidence,
      t.gates?t.gates.steps.map(g=>g.text).join(" "):"",
      t.subtasks.map(x=>x.title+" "+x.note).join(" "),
      t.updates.map(u=>u.text).join(" "),t.hurdles.map(h=>h.text+" "+h.resolution).join(" "),
      t.objects.map(o=>o.name+" "+o.note).join(" "),t.bossNote,
      t.resolution?[t.resolution.symptom,t.resolution.cause,t.resolution.steps,t.resolution.notes].join(" "):""
    ].join(" ").toLowerCase();
    if(hay.includes(q))push("Ticket",ticketLabel(t),teamOf(t.team).name+" · "+MY_STATUS[t.myStatus].label,()=>gotoTicket(t.id));
  });
  state.people.forEach(p=>{
    if((p.name+" "+p.role+" "+p.note).toLowerCase().includes(q))
      push("Person",p.name,p.role||teamOf(p.team).name,()=>{activePersonId=p.id;view="people";renderApp();});});
  state.contacts.forEach(c=>{
    if((c.name+" "+c.stack+" "+c.org+" "+c.note).toLowerCase().includes(q))
      push("Contact",c.name,c.stack||c.org,()=>{activeContactId=c.id;knowledgeTab="contacts";view="knowledge";renderApp();});});
  state.decisions.forEach(x=>{
    if((x.text+" "+x.by).toLowerCase().includes(q))
      push("Decision",x.text.slice(0,70),fmtDate(x.date)+(x.by?" · "+x.by:""),
        ()=>{knowledgeTab="decisions";view="knowledge";renderApp();
          setTimeout(()=>{const el=document.getElementById("dec-"+x.id);if(el)el.scrollIntoView({block:"center"});},60);});});
  state.people.forEach(p=>p.talkingPoints.forEach(tp=>{
    if(tp.text.toLowerCase().includes(q))
      push("Talking point",p.name+" — "+tp.text.slice(0,50),tp.done?"raised "+fmtDate(tp.doneOn):"open",
        ()=>{activePersonId=p.id;peopleMatrix=false;view="people";renderApp();});}));
  state.agenda.forEach(a=>{
    if(a.text.toLowerCase().includes(q))
      push("Agenda",a.text.slice(0,60),teamOf(a.team).name+(a.done?" · raised":" · to raise"),
        ()=>openCall(null,null));});
  state.patterns.forEach(p=>{
    if([p.title,p.symptom,p.cause,p.steps,p.notes,p.tags.join(" ")].join(" ").toLowerCase().includes(q))
      push("Pattern",p.title,"seen "+p.ticketIds.length+"×",
        ()=>{activePatternId=p.id;knowledgeTab="patterns";view="knowledge";renderApp();});});
  state.epics.forEach(e=>{
    if([e.name,e.code,e.description,e.notes,e.owner,e.headline.text].join(" ").toLowerCase().includes(q))
      push("Epic",e.name,EPIC_HEALTH[e.health].label+" · "+ticketsForEpic(e.id).length+" tickets",
        ()=>{activeEpicId=e.id;view="epics";renderApp();});});
  state.people.forEach(p=>p.observations.forEach(o=>{
    if((o.text+" "+o.source).toLowerCase().includes(q))
      push("Observation",p.name+" — "+o.text.slice(0,60),OBS_KINDS[o.kind].label+" · "+fmtDate(o.date),
        ()=>{activePersonId=p.id;peopleMatrix=false;view="people";renderApp();});}));
  state.syncs.forEach(s=>{
    const hay=[s.title,s.attendees,s.notes,s.points.map(p=>p.text+" "+p.by).join(" "),
      s.actions.map(a=>a.text+" "+a.owner+" "+a.resolution).join(" ")].join(" ").toLowerCase();
    if(hay.includes(q))push("Sync",s.title||teamOf(s.team).name,fmtDate(s.date),()=>openCall("sync",s.id));});
  state.meetings.forEach(m=>{
    const hay=[m.title,m.attendees,m.notes,m.points.map(p=>p.text+" "+p.by).join(" "),
      m.actions.map(a=>a.text+" "+a.owner+" "+a.resolution).join(" ")].join(" ").toLowerCase();
    if(hay.includes(q))push("Meeting",m.title||MEETING_KINDS[m.kind].label,MEETING_KINDS[m.kind].label+" · "+fmtDate(m.date),
      ()=>openCall("meeting",m.id));});
  state.incidents.forEach(x=>{
    const hay=[x.title,x.narrative,x.inference,x.vendorResponse,
      x.kinds.map(k=>FAIL_KINDS[k].label).join(" "),
      x.evidence.map(e=>e.text+" "+e.source).join(" "),
      x.timeline.map(t=>t.what+" "+t.who).join(" ")].join(" ").toLowerCase();
    if(hay.includes(q))push("Failure",x.title||"(untitled)",
      fmtDate(x.date)+(x.team?" · "+teamOf(x.team).name:""),
      ()=>{activeIncidentId=x.id;perfView="log";view="perf";renderApp();});});
  state.mentions.forEach(m=>{
    if((mentionText(m)+" "+m.ref).toLowerCase().includes(q))
      push("Incident note",m.title||"(unnamed incident)",
        teamOf(m.team).name+" · "+fmtDate(m.mentionedOn)+" · "+MENTION_STATUS[m.status].label,
        ()=>{activeMentionId=m.id;knowledgeTab="mentions";view="knowledge";renderApp();});});
  state.risks.forEach(r=>{
    if((r.title+" "+r.detail+" "+r.owner+" "+r.mitigation).toLowerCase().includes(q))
      push("Risk",r.title||"(untitled)",RISK_SEV[r.severity].label+" · "+RISK_STATUS[r.status].label,
        ()=>{activeRiskId=r.id;view="risks";renderApp();});});
  state.approvals.forEach(a=>{const t=a.ticketId?ticketByRef(a.ticketId):null;
    if((a.title+" "+a.note+" "+(t?t.ticketId:"")).toLowerCase().includes(q))
      push("Approval",a.title||APPROVAL_KINDS[a.kind].label,APPROVAL_KINDS[a.kind].label+" · "+a.status,
        ()=>{effortTeam=a.team;effortTab="approvals";view="effort";renderApp();});});

  box.innerHTML=hits.length?hits.map((h,i)=>`<div class="gsr" data-i="${i}"><span class="k">${h.k}</span>${esc(h.label)}
    <span class="faint"> — ${esc(h.sub||"")}</span></div>`).join(""):`<div class="gsr faint">No matches.</div>`;
  box.classList.remove("hide");
  box.querySelectorAll(".gsr[data-i]").forEach(d=>d.onmousedown=e=>{e.preventDefault();
    box.classList.add("hide");document.getElementById("globalSearch").value="";hits[+d.dataset.i].go();});
}

