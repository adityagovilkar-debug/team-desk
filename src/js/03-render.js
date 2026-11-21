/* ============================================================
   TOP-LEVEL RENDER
   ============================================================ */
function renderApp(){
  noteContent();
  /* Effort tab only exists when a team is marked outsourced */
  const navEff=document.getElementById("navEffort");
  if(navEff)navEff.classList.toggle("hide",!vendorTeams().length);
  if(view==="effort"&&!vendorTeams().length)view="today";
  /* the performance log earns its tab once there's a vendor team or anything logged */
  const showPerf=vendorTeams().length>0||state.incidents.length>0;
  const navPf=document.getElementById("navPerf");
  if(navPf)navPf.classList.toggle("hide",!showPerf);
  if(view==="perf"&&!showPerf)view="today";
  document.querySelectorAll(".navbtn").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  const main=document.getElementById("main");
  main.classList.toggle("wide",view==="today"&&benchOn()&&contentCount()>0);
  {const k=[view,activeId,activeEpicId,activePersonId,activeMeetingId,activeSyncId,peopleMatrix,knowledgeTab,document.documentElement.getAttribute("data-theme")].join("|");
   if(k!==renderApp._key){renderApp._key=k;enterPulse("all");}}
  if(view==="sync"){main.innerHTML=`<div class="syncwrap" id="syncwrap"></div>`;renderSync();}
  else{
    if(!document.getElementById("side"))main.innerHTML=`<aside id="side"></aside><section class="detail" id="detail"></section>`;
    if(view==="today"){renderToday();}
    else if(view==="tickets"){renderTicketSidebar();renderTicketDetail();}
    else if(view==="epics"){renderEpicSidebar();renderEpicDetail();}
    else if(view==="knowledge"||view==="risks"){renderKnowledgeSidebar();renderKnowledgeDetail();}
    else if(view==="insights"){renderInsights();}
    else if(view==="effort"){renderEffort();}
    else if(view==="perf"){renderPerf();}
    else{renderPeopleSidebar();peopleMatrix?renderMatrix():renderPeopleDetail();}
  }
  renderSaveState();syncRail();updateSb();
}
function nopick(html){return `<div class="nopick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 9h8M8 13h5"/></svg><div>${html}</div></div>`;}

