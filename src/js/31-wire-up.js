/* ===================== WIRE UP ===================== */
document.querySelectorAll(".navbtn,.rb[data-view]").forEach(b=>b.onclick=()=>{view=b.dataset.view;peopleMatrix=false;activeMeetingId=null;activeSyncId=null;syncSelectReset();renderApp();});
document.getElementById("railMenu").onclick=()=>openMenu();
document.getElementById("btnOpen").onclick=openFile;
document.getElementById("btnSave").onclick=saveFile;
document.getElementById("btnMenu").onclick=openMenu;
document.getElementById("btnReconnect").onclick=()=>reconnectFile();
document.getElementById("btnTheme").onclick=toggleTheme;
document.getElementById("saveState").onclick=()=>{if(diskConflict)openConflictModal();};
applyTheme(currentTheme());   /* set the button icon now the header exists */
const gs=document.getElementById("globalSearch");
gs.oninput=e=>{clearTimeout(gs._t);gs._t=setTimeout(()=>runGlobalSearch(e.target.value),150);};
gs.onblur=()=>setTimeout(()=>document.getElementById("gsearchResults").classList.add("hide"),200);
gs.onfocus=()=>{if(gs.value)runGlobalSearch(gs.value);};
/* A field's `change` only fires on blur, so text typed and never tabbed out of is
   invisible to the save path: lost on close, and not even counted as unsaved.
   Blurring the focused field commits it through its own handler. */
function flushEdits(){const a=document.activeElement;
  if(!(a&&a!==document.body&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=="password"))return null;
  const id=a.id;a.blur();return id||null;}
/* after a Ctrl+S mid-sentence, put him back where he was typing */
function refocus(id){if(!id)return;const el=document.getElementById(id);if(!el)return;
  el.focus();if(typeof el.value==="string"&&el.setSelectionRange&&el.type!=="date"){const n=el.value.length;try{el.setSelectionRange(n,n);}catch(e){}}}
/* Esc closes the open dialog — but not over typing he hasn't committed. */
function modalEdited(root){
  return [...root.querySelectorAll("textarea,input:not([type=checkbox]):not([type=radio]):not([type=password])")]
    .some(el=>!el.disabled&&el.value!==el.defaultValue);}
document.addEventListener("keydown",e=>{
  /* while locked the app underneath is inert — its shortcuts must be too, or Alt+N
     quietly builds a ticket into the locked placeholder */
  if(screenLocked||pendingEncrypted)return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="s"){e.preventDefault();saveFile();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();gs.focus();}
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==="n"){e.preventDefault();openQuickAdd();}
  if(e.key==="Escape"&&!e.defaultPrevented){const root=document.getElementById("modalRoot");
    if(root.firstElementChild&&!root.querySelector("#pw1")){
      if(modalEdited(root)){askOk("What you've typed in this dialog is lost.",{title:"Close and discard it?",ok:"Discard",danger:true}).then(y=>{if(y)root.innerHTML="";});return;}
      root.innerHTML="";}}
});
window.addEventListener("beforeunload",e=>{if(!pendingEncrypted)flushEdits();flushBackup();if(dirty){e.preventDefault();e.returnValue="";}});

/* ---------- two copies open at once ----------
   Two tabs share one local backup and one data file, and whichever saves last
   silently wins. Say so. BroadcastChannel where it exists, plus a localStorage
   heartbeat, because file:// pages don't reliably get BroadcastChannel. */
const TAB_ID=uid(),PRESENCE_KEY="teamdesk.presence",PEER_TTL=40000;
const peers={};
let bc=null;try{bc=new BroadcastChannel("teamdesk");}catch(e){bc=null;}
function presencePing(bye){if(SELFTEST)return;const msg={id:TAB_ID,ts:Date.now(),bye:!!bye};
  try{localStorage.setItem(PRESENCE_KEY,JSON.stringify(msg));}catch(e){}
  if(bc)try{bc.postMessage(msg);}catch(e){}}
function peerAlive(){const now=Date.now();return Object.values(peers).some(t=>now-t<PEER_TTL);}
function renderPeerWarn(){
  let el=document.getElementById("peerWarn");
  if(!el){el=document.createElement("div");el.id="peerWarn";el.className="peerwarn hide";
    el.innerHTML=`⚠ <b>Team Desk is open in another tab or window.</b> Edits in both will overwrite each other — close one of them.`;
    document.body.appendChild(el);}
  el.classList.toggle("hide",!peerAlive());
}
function presenceSeen(msg){
  if(!msg||msg.id===TAB_ID)return;
  if(msg.bye){delete peers[msg.id];renderPeerWarn();return;}
  const isNew=!peers[msg.id]||Date.now()-peers[msg.id]>=PEER_TTL;
  peers[msg.id]=Date.now();renderPeerWarn();
  if(isNew)presencePing();   /* answer a newcomer at once, so both tabs warn */
}
if(bc)bc.onmessage=e=>presenceSeen(e.data);
window.addEventListener("storage",e=>{if(e.key!==PRESENCE_KEY||!e.newValue)return;
  try{presenceSeen(JSON.parse(e.newValue));}catch(err){}});
window.addEventListener("pagehide",()=>{flushBackup();presencePing(true);});
document.addEventListener("visibilitychange",()=>{if(document.hidden)flushBackup();});
/* the self-test sandbox doesn't announce itself — your real tab would warn about it */
if(!SELFTEST){presencePing();setInterval(()=>{presencePing();renderPeerWarn();},15000);}

/* ---------- day-first date pickers ----------
   A native <input type="date"> always renders in the BROWSER's locale — mm/dd/yyyy on
   this en-US machine — and neither the `lang` attribute nor CSS can reorder it (both
   verified). So mask the native text and paint a dd-mm-yyyy label over it. The input
   element is never replaced: .value stays ISO, every existing onchange handler keeps
   working, and the calendar picker is still there. */
function enhanceDateFields(){
  document.querySelectorAll('input[type="date"]:not([data-dmy])').forEach(inp=>{
    inp.setAttribute("data-dmy","1");
    const w=document.createElement("span");
    /* carry the input's classes so flex sizing (e.g. .du in action rows) still lands */
    w.className="dwrap"+(inp.className?" "+inp.className:"");
    inp.parentNode.insertBefore(w,inp);w.appendChild(inp);
    const lab=document.createElement("span");lab.className="dlabel";w.appendChild(lab);
    const sync=()=>{const v=inp.value;lab.textContent=v?fmtDate(v):"dd-mm-yyyy";lab.classList.toggle("ph",!v);};
    inp.addEventListener("input",sync);inp.addEventListener("change",sync);
    sync();
  });
}
/* renders happen constantly (and modals live outside renderApp), so watch the DOM
   rather than trying to call this from every render site */
let dmyQueued=false;
new MutationObserver(()=>{if(dmyQueued)return;dmyQueued=true;
  requestAnimationFrame(()=>{dmyQueued=false;enhanceDateFields();});})
  .observe(document.body,{childList:true,subtree:true});
enhanceDateFields();

/* ---------- idle lock (only when encryption is on) ---------- */
const IDLE_MS=15*60*1000;
let lastActivity=Date.now(),screenLocked=false;
["mousemove","keydown","mousedown","wheel","touchstart"].forEach(ev=>document.addEventListener(ev,()=>{lastActivity=Date.now();},{passive:true}));
setInterval(()=>{if(!screenLocked&&isEncrypted()&&Date.now()-lastActivity>IDLE_MS)lockScreen();},30000);
/* The app underneath a lock is made inert — not just covered. A veil alone still
   let Tab move focus to the controls behind it, and keyboard shortcuts reach them. */
function setInert(on){["app","modalRoot"].forEach(id=>{const el=document.getElementById(id);if(el)el.inert=on;});}
function lockScreen(){
  if(screenLocked)return;
  flushEdits();   /* commit a half-typed field before the page goes inert */
  screenLocked=true;setInert(true);
  const veil=document.createElement("div");veil.className="lockveil";
  veil.innerHTML=`<div class="modal" style="width:360px"><h2>🔒 Locked (idle)</h2>
    <p class="faint" style="font-size:12px">Locked after 15 minutes of inactivity. Nothing was lost — unsaved changes are kept.</p>
    <div class="field"><label>Master password</label><input type="password" id="lk-pw" autocomplete="off"></div>
    <div id="lk-err" style="color:var(--red);font-size:12px;min-height:14px"></div>
    <div class="modal-foot"><button id="lk-ok" class="primary" style="width:100%">Unlock</button></div></div>`;
  document.body.appendChild(veil);
  const pw=veil.querySelector("#lk-pw");pw.focus();
  const tryUnlock=()=>{if(pw.value===masterPassword){veil.remove();screenLocked=false;setInert(false);lastActivity=Date.now();renderApp();}
    else{veil.querySelector("#lk-err").textContent="Wrong password.";pw.value="";pw.focus();}};
  veil.querySelector("#lk-ok").onclick=tryUnlock;
  pw.onkeydown=e=>{if(e.key==="Enter")tryUnlock();};
}
/* Startup lock: a full veil over an inert app, not a dismissable prompt over a live
   one. The prompt's Cancel used to leave the app usable with an empty placeholder
   state standing in for the encrypted data — see safeToPersist(). The only ways out
   are the right password or deliberately opening a different file. */
let startupUnlocked=null;
function showStartupLock(){
  screenLocked=true;setInert(true);
  const veil=document.createElement("div");veil.className="lockveil";veil.id="startLock";
  veil.innerHTML=`<div class="modal" style="width:380px"><h2>🔒 Team Desk is locked</h2>
    <p class="faint" style="font-size:12px;line-height:1.6">Your data is encrypted with a master password.</p>
    <div class="field"><label>Master password</label><input type="password" id="sl-pw" autocomplete="off"></div>
    <div id="sl-err" style="color:var(--red);font-size:12px;min-height:14px"></div>
    <div class="modal-foot" style="justify-content:space-between">
      <button id="sl-open" class="ghost" title="Open another Team Desk file instead">📂 Open a different file</button>
      <button id="sl-ok" class="primary">Unlock</button></div></div>`;
  document.body.appendChild(veil);
  const pw=veil.querySelector("#sl-pw"),err=veil.querySelector("#sl-err");pw.focus();
  const tryUnlock=async()=>{
    if(!pw.value)return;
    let raw;try{raw=await decryptEnvelope(pendingEncrypted,pw.value);}
    catch(e){err.textContent="Wrong password.";pw.value="";pw.focus();return;}
    if(!looksLikeTeamDesk(raw)){err.textContent="That backup isn't Team Desk data — open your file instead.";return;}
    if(newerThanMe(raw)){err.textContent="This backup was saved by a newer Team Desk (data v"+(+raw.version)+") — open it with the newer TeamDesk.html.";return;}
    state=migrate(raw);masterPassword=pw.value;pendingEncrypted=null;dirty=false;
    closeStartupLock();renderApp();toast("Unlocked 🔒");};
  veil.querySelector("#sl-ok").onclick=tryUnlock;
  pw.onkeydown=e=>{if(e.key==="Enter")tryUnlock();};
  /* the veil sits above the (inert) header, so it carries its own Open */
  veil.querySelector("#sl-open").onclick=()=>{setInert(false);openFile().finally(()=>{if(document.getElementById("startLock"))setInert(true);});};
  return new Promise(res=>{startupUnlocked=res;});
}
function closeStartupLock(){
  const v=document.getElementById("startLock");if(!v)return;
  v.remove();screenLocked=false;setInert(false);lastActivity=Date.now();
  if(startupUnlocked){startupUnlocked();startupUnlocked=null;}
}

/* ---------- seed ---------- */
function emptyState(){
  return migrate({version:1,settings:{teams:JSON.parse(JSON.stringify(DEF_TEAMS)),tags:[...DEF_TAGS],sources:[...DEF_SOURCES],
    encryption:false,autosave:true,staleDays:7,syncDays:{portal:[2,4],pnc:[]}},
    tickets:[],people:[],contacts:[],syncs:[],epics:[],patterns:[],decisions:[],agenda:[],meetings:[],capacity:[],efforts:[],forecasts:[],approvals:[],risks:[],incidents:[],rollcalls:[],mentions:[]});
}
/* Example data mirrors the workflow this app was built around, so the moving
   parts (queue reasons, slippage, hurdles, resolution) are visible on day one. */
function seedDemo(){
  const john=normPerson({name:"John",team:"portal",role:"Fiori / UI5 developer",
    skills:[{skill:"Fiori",confidence:"observed",history:[{rating:8,on:"2026-06-20",note:"after the launchpad catalog fix"}]},
      {skill:"Authorizations",confidence:"observed",history:[{rating:6,on:"2026-06-20"}]}]});
  const meera=normPerson({name:"Meera",team:"portal",role:"Portal config",
    skills:[{skill:"Portal config",confidence:"observed",history:[{rating:7,on:"2026-07-05"}]},
      {skill:"SSO",confidence:"observed",history:[{rating:5,on:"2026-07-05"}]}]});
  /* Deepa shows the trajectory case: rated on Fiori, then picked up BTP later */
  const deepa=normPerson({name:"Deepa",team:"pnc",role:"P&C IT — Fiori",
    skills:[{skill:"Fiori",confidence:"reported",history:[{rating:6,on:"2026-05-11",note:"per her manager"}]},
      {skill:"BTP",confidence:"reported",history:[{rating:4,on:"2026-06-02",note:"just started on it"},
        {rating:7,on:"2026-07-14",note:"after the LUCA onboarding work"}]}],
    observations:[
      {kind:"praise",date:"2026-06-27",text:"Thomas passed on strong praise for the headcount reconciliation report she built — said it saved his team a day a month.",
        source:"Thomas",confidence:"reported",includeInBrief:false},
      {kind:"concern",date:"2026-07-09",text:"Committed to raising the AC3 access request on 12 Jun and again on 26 Jun; still not raised by 9 Jul. Delivery slipped roughly two weeks with no work possible in the meantime.",
        source:"",confidence:"observed",includeInBrief:false}]});
  const rakesh=normContact({name:"Rakesh",stack:"BTP / Cloud Connector",org:"Basis",contact:"rakesh@corp",note:"Certificates, destinations, Cloud Connector. Fast — usually same day if you give him the demand ID."});
  const priya=normContact({name:"Priya",stack:"Active Directory",org:"Identity & Access",contact:"priya@corp",note:"SAML, AD group membership, password reset flows. Escalation point when the AD queue stalls."});
  const thomas=normContact({name:"Thomas",stack:"Payroll (business)",org:"P&C",contact:"thomas@corp",note:"Business owner for payroll reporting. Good sanity check before promising a data change."});
  const DAY=86400000;
  const t1=normTicket({ticketId:"MYIN-1234",source:"JIRA",team:"portal",title:"Fiori launchpad tiles blank for HR role",
    tags:["Fiori","Authorizations"],priority:"P2",myStatus:"done",theirStatus:"Closed",
    assignees:[john.id],raisedDate:"2026-06-08",startedDate:"2026-06-09",closedDate:"2026-06-19",
    estHours:"8",actHours:"21",contactIds:[rakesh.id],
    description:"Users with the HR display role see an empty launchpad. Works for admins.",
    promises:[{eta:"2026-06-12",givenOn:"2026-06-09",note:"initial estimate"},
      {eta:"2026-06-17",givenOn:"2026-06-12",note:"catalog assignment turned out to be the issue"},
      {eta:"2026-06-19",givenOn:"2026-06-17",note:"waiting on transport window"}],
    objects:[{id:uid(),name:"ZHR_TILE_CATALOG",note:"catalog was missing the target mapping"}],
    hurdles:[{id:uid(),text:"Needed the BTP destination cert renewed before we could even reproduce it",kind:"access",
      raisedOn:"2026-06-10",owner:"Rakesh (Basis)",resolvedOn:"2026-06-13",resolution:"Rakesh renewed the cert; documented the request path."}],
    updates:[{id:uid(),ts:Date.now()-DAY*40,text:"John picked it up. Suspects the catalog assignment, not the role itself."},
      {id:uid(),ts:Date.now()-DAY*36,text:"Confirmed: catalog assigned to the role but the target mapping was missing. Cert issue blocked reproduction for 3 days."},
      {id:uid(),ts:Date.now()-DAY*31,text:"Fixed and transported. Closed."}],
    resolution:{symptom:"Launchpad renders but shows no tiles for a specific business role; admins unaffected.",
      cause:"Catalog was assigned to the role, but the tile's target mapping was missing from the catalog — so the tile resolved to nothing and was hidden.",
      steps:"1. /UI2/FLPD_CUST → open the catalog\n2. Check the tile has BOTH a tile and a target mapping\n3. Add the missing target mapping\n4. /UI2/INVALIDATE_CLIENT_CACHE and re-test with the business role\n5. Transport the catalog change",
      timeTaken:"21h over 11 days (3 days lost to the cert)",
      notes:"If reproduction is blocked by a destination/cert error, go to Rakesh in Basis first — that's a 1-day request, not a 3-day one."}});
  const t2=normTicket({ticketId:"MYIN-2345",source:"JIRA",team:"portal",title:"Tiles missing for the new Payroll display role",
    tags:["Fiori","Authorizations"],priority:"P2",myStatus:"progress",theirStatus:"In Progress",
    assignees:[john.id],raisedDate:todayStr(),startedDate:todayStr(),
    description:"Same shape as the HR one from June — payroll display role shows an empty launchpad.",
    promises:[{eta:addDays(3),givenOn:todayStr(),note:""}],
    updates:[{id:uid(),ts:Date.now()-DAY*1,text:"Sounds familiar — checking whether it's the same target-mapping cause as MYIN-1234."}]});
  const t3=normTicket({ticketId:"MYIN-2201",source:"ServiceNow",team:"portal",title:"SSO loop on the external portal after password reset",
    tags:["SSO","Portal config"],priority:"P1",myStatus:"blocked",theirStatus:"In Progress",
    assignees:[meera.id],raisedDate:"2026-07-02",startedDate:"2026-07-03",dueDate:addDays(2),
    promises:[{eta:"2026-07-10",givenOn:"2026-07-03",note:""},{eta:"2026-07-16",givenOn:"2026-07-10",note:"waiting on AD team"}],
    hurdles:[{id:uid(),text:"AD team hasn't confirmed whether the reset flow clears the SAML session",kind:"dependency",
      raisedOn:"2026-07-08",owner:"AD team (via Priya)",resolvedOn:"",resolution:""}],
    updates:[{id:uid(),ts:Date.now()-DAY*12,text:"Meera reproduced it. Loop only happens if the reset is done from the mobile portal."},
      {id:uid(),ts:Date.now()-DAY*9,text:"Raised with the AD team. Waiting."}]});
  const t4=normTicket({ticketId:"PC-8871",source:"ServiceNow",team:"pnc",title:"Payroll posting run fails for two company codes",
    tags:["ABAP","Data fix"],priority:"P1",myStatus:"progress",theirStatus:"In Progress",
    assignees:[deepa.id],raisedDate:"2026-07-14",startedDate:"2026-07-15",
    bossRelevant:true,bossNote:"Month-end exposure. P&C think it's a config issue, not code — they expect it closed before the 25th.",
    updates:[{id:uid(),ts:Date.now()-DAY*3,text:"Heard secondhand: Deepa is on it, they think it's a posting-variant config issue."}]});
  const s1=normSync({date:"2026-07-16",team:"portal",title:"Portal sync — 16 Jul",attendees:"John, Meera, me",closed:true,
    covered:[{ticketId:t3.id,draft:"",done:true}],
    points:[{id:uid(),text:"AD team turnaround is consistently 5+ days — this is our second SSO ticket stuck the same way.",by:"Meera"},
      {id:uid(),text:"Asked whether we should document the Fiori tile fix as a standard process.",by:"John"}],
    actions:[{id:uid(),text:"Chase the AD team on MYIN-2201 — escalate to Priya if no answer by Friday",owner:"Me",due:addDays(1),done:false,resolution:""},
      {id:uid(),text:"John to write up the launchpad tile fix as a repeatable process",owner:"John",due:"",done:false,resolution:""}]});
  /* createdAt = when it entered Team Desk, which is what "new since last sync"
     means. Backdate the demo ones so the example queue reads truthfully. */
  /* LUCA: the cross-team epic — the "what's the status of X?" case */
  const luca=normEpic({name:"LUCA",code:"LUCA-2026",owner:"Me",targetDate:"2026-09-30",health:"green",
    description:"Payroll and headcount data consolidation programme. P&C IT own the data layer; Portal own the front end.",
    headline:{text:"On track for the September milestone, but the AC3 access dependency is the real risk — third week now with no movement.",on:"2026-07-17"},
    notes:"Boss asks about this most weeks. Steering call is monthly."});
  const t5=normTicket({ticketId:"PC-8903",source:"ServiceNow",team:"pnc",title:"LUCA — headcount extract needs AC3 source access",
    tags:["Data fix","Authorizations"],priority:"P2",myStatus:"blocked",theirStatus:"In Progress",
    assignees:[deepa.id],epicId:luca.id,raisedDate:"2026-06-05",startedDate:"2026-06-10",
    dueDate:addDays(-4),bossRelevant:true,
    bossNote:"The one genuinely at risk. Blocked on an access request that hasn't been raised.",
    promises:[{eta:"2026-06-26",givenOn:"2026-06-12",note:""},{eta:"2026-07-10",givenOn:"2026-06-26",note:"access still not raised"},
      {eta:"2026-07-24",givenOn:"2026-07-10",note:""}],
    hurdles:[{id:uid(),text:"AC3 source system access never requested despite being agreed twice in calls",kind:"access",
      raisedOn:"2026-06-12",owner:"Deepa",resolvedOn:"",resolution:""}],
    updates:[{id:uid(),ts:Date.now()-DAY*11,text:"Still no AC3 access. This is now the critical path for the whole extract."}]});
  const t6=normTicket({ticketId:"MYIN-2410",source:"JIRA",team:"portal",title:"LUCA — headcount dashboard tiles",
    tags:["Fiori","UI5"],priority:"P3",myStatus:"progress",theirStatus:"In Progress",
    assignees:[john.id],epicId:luca.id,raisedDate:"2026-06-20",startedDate:"2026-06-24",
    estHours:"30",promises:[{eta:"2026-08-14",givenOn:"2026-06-24",note:""}],
    updates:[{id:uid(),ts:Date.now()-DAY*4,text:"Tiles laid out, waiting on the real data shape from P&C."}]});
  /* two more Portal tickets on LUCA, so the epic grouping in the sync queue has
     something real to group — an epic normally spans several tickets per team */
  const t6b=normTicket({ticketId:"MYIN-2418",source:"JIRA",team:"portal",title:"LUCA — roles and authorisations for the dashboard",
    tags:["Fiori","Authorizations"],priority:"P3",myStatus:"progress",theirStatus:"In Progress",
    assignees:[meera.id],epicId:luca.id,raisedDate:"2026-06-22",startedDate:"2026-07-01",
    estHours:"12",promises:[{eta:"2026-08-07",givenOn:"2026-07-01",note:""}],
    updates:[{id:uid(),ts:Date.now()-DAY*6,text:"Catalog and role skeleton done; needs the final tile list before it can be finished."}]});
  const t6c=normTicket({ticketId:"MYIN-2427",source:"JIRA",team:"portal",title:"LUCA — export the headcount view to the payroll pack",
    tags:["Fiori","OData"],priority:"P4",myStatus:"new",theirStatus:"New",
    epicId:luca.id,raisedDate:addDays(-5),
    updates:[]});
  const t7=normTicket({ticketId:"PC-8850",source:"ServiceNow",team:"pnc",title:"LUCA — payroll mapping table",
    tags:["ABAP"],priority:"P3",myStatus:"done",theirStatus:"Closed",
    assignees:[deepa.id],epicId:luca.id,raisedDate:"2026-05-20",startedDate:"2026-05-22",closedDate:"2026-06-04",
    estHours:"20",actHours:"12",
    updates:[{id:uid(),ts:Date.now()-DAY*46,text:"Done early. Deepa turned this round quickly."}]});
  [t1,t2,t3,t4,t5,t6,t6b,t6c,t7].forEach(t=>{if(t.raisedDate)t.createdAt=new Date(t.raisedDate+"T09:00:00").getTime();});
  /* one pattern already promoted, so the lookalike path is visible on day one:
     MYIN-1234 was written up, and MYIN-2345 is the recurrence it should catch */
  const pat=normPattern({title:"Launchpad tiles blank for a business role",
    symptom:"A business role's launchpad renders but shows no tiles. Admins are unaffected, which makes it look like an authorization problem when it usually isn't.",
    cause:"The catalog is assigned to the role, but the tile's target mapping is missing from the catalog — the tile resolves to nothing and is silently hidden.",
    steps:"1. /UI2/FLPD_CUST → open the catalog for that role\n2. Check the tile has BOTH a tile AND a target mapping (missing mapping is the usual culprit)\n3. Add the missing target mapping\n4. /UI2/INVALIDATE_CLIENT_CACHE\n5. Re-test with the actual business role, not an admin\n6. Transport the catalog change",
    notes:"If you can't even reproduce it because of a destination or certificate error, that's a different problem — go to Rakesh in Basis first. That's a one-day request, not a three-day one.",
    tags:["Fiori","Authorizations"],ticketIds:[t1.id],contactIds:[rakesh.id]});
  /* Phase 4 seed: gates mid-flight on the recurrence ticket, evidence on the closed
     one, talking points parked, two decisions on record */
  t2.gates={templateId:"gt-abap",name:"ABAP / Fiori change",
    steps:[{id:uid(),text:"Development complete",done:true,doneOn:addDays(-2)},
      {id:uid(),text:"Transported to QA",done:true,doneOn:addDays(-1)},
      {id:uid(),text:"Tested in QA",done:false,doneOn:""},
      {id:uid(),text:"Transported to Prod",done:false,doneOn:""},
      {id:uid(),text:"Verified in Prod",done:false,doneOn:""}]};
  t1.evidence="H03K900812 → H02 21.06 · go-live bundle H03K900900 → H01 28.06 · re-tested with the HR display role by Priya";
  t1.statusChangedOn="2026-06-19";
  john.talkingPoints=[normTP({text:"The tile-fix pattern write-up — he owes a draft since the 16 Jul sync"})];
  deepa.talkingPoints=[normTP({text:"AC3 access request — did it actually go in this time? Get the request number."})];
  /* decommission epic — the "one ticket per system, subtasks for the phases" pattern */
  const decom=normEpic({name:"Decommission legacy backends",code:"DECOM-26",owner:"Me",targetDate:"2026-12-15",health:"amber",
    description:"Retire the old regional backends. Each system: analyse applications → migrate its ADS server → decommission.",
    headline:{text:"BRAVO done, CHARLIE mid-migration, DELTA not started. On track for December if the ADS migrations hold.",on:addDays(-2)}});
  const decomSteps=()=>[{title:"Analyse applications on the system",done:false},{title:"Migrate the ADS server",done:false},{title:"Decommission the system",done:false}];
  const sysB=normTicket({ticketId:"DECOM-BRAVO",source:"ServiceNow",team:"pnc",title:"Decommission system BRAVO",
    tags:["Data fix"],priority:"P3",myStatus:"done",theirStatus:"Closed",epicId:decom.id,assignees:[deepa.id],
    raisedDate:"2026-06-10",startedDate:"2026-06-12",closedDate:"2026-07-08",
    subtasks:[{id:uid(),title:"Analyse applications on the system",done:true,doneOn:"2026-06-20"},
      {id:uid(),title:"Migrate the ADS server",done:true,doneOn:"2026-07-01"},
      {id:uid(),title:"Decommission the system",done:true,doneOn:"2026-07-08"}]});
  const sysC=normTicket({ticketId:"DECOM-CHARLIE",source:"ServiceNow",team:"pnc",title:"Decommission system CHARLIE",
    tags:["Data fix"],priority:"P3",myStatus:"progress",theirStatus:"In Progress",epicId:decom.id,assignees:[deepa.id],
    raisedDate:"2026-06-25",startedDate:"2026-07-02",
    subtasks:[{id:uid(),title:"Analyse applications on the system",done:true,doneOn:"2026-07-10",note:"14 apps found; 2 still call it directly — flagged to owners"},
      {id:uid(),title:"Migrate the ADS server",done:false,note:"waiting on a maintenance window"},
      {id:uid(),title:"Decommission the system",done:false}]});
  const sysD=normTicket({ticketId:"DECOM-DELTA",source:"ServiceNow",team:"pnc",title:"Decommission system DELTA",
    tags:["Data fix"],priority:"P4",myStatus:"new",theirStatus:"New",epicId:decom.id,
    raisedDate:addDays(-3),subtasks:decomSteps()});
  /* the cross-team handoff: the Portal dashboard can't finish until P&C deliver the extract */
  t6.blockedBy=[t5.id];
  [sysB,sysC,sysD].forEach(t=>{if(t.raisedDate)t.createdAt=new Date(t.raisedDate+"T09:00:00").getTime();});
  state=emptyState();
  state.people=[john,meera,deepa];
  state.contacts=[rakesh,priya,thomas];
  state.patterns=[pat];
  state.epics=[luca,decom];
  /* today's governance call with the (outsourced) Portal lead — a MEETING, not a sync */
  const effMeeting=normMeeting({kind:"governance",team:"portal",date:todayStr(),
    title:"Portal effort review & Q4 forecast",attendees:"Ravi (Portal lead, vendor), me",
    points:[{id:uid(),text:"How do we objectively measure effort against demands? Some demands span months and hop between people.",by:"Ravi"},
      {id:uid(),text:"Flagged the risk of cutting Q4 hours before the LUCA and DECOM workloads are known.",by:"Ravi"}],
    actions:[{id:uid(),text:"Ravi to send a per-month / per-quarter hours forecast ahead of each quarter",owner:"Ravi",due:addDays(7),done:false,resolution:""}],
    notes:"They contract quarterly and send actuals in Excel a month in arrears — hard to reconcile against the contract. Forecasting ahead is the fix."});
  state.meetings=[effMeeting];
  state.decisions=[
    normDecision({date:todayStr(),text:"Plan forecasts better: the Portal vendor will provide a monthly/quarterly hours forecast in advance so we can decide whether to increase or reduce contracted hours before each quarter.",
      by:"Me + Ravi",meetingId:effMeeting.id}),
    normDecision({date:"2026-06-20",text:"Route the LUCA headcount extract through AC3 rather than a direct RFC — auth team won't approve a new RFC user before September.",
      by:"Me + Thomas",epicId:luca.id}),
    normDecision({date:"2026-06-24",text:"Fiori catalog fixes always go to Prod bundled via a Transport of Copies, never as loose TRs — agreed with Basis after the June near-miss.",
      by:"Me + Rakesh"})];
  /* a point the boss asked about this morning, parked for the next Portal sync */
  state.agenda=[
    normAgenda({team:"portal",text:"Boss asked: does anyone in Portal recall the old 'Meridian' portal migration from ~2022? He wants a name to ask."}),
    normAgenda({team:"portal",text:"Technical question on the SSO loop demand — are we sure the mobile reset path is the only trigger?",ticketId:t3.id})];
  state.tickets=[t2,t3,t4,t5,t6,t6b,t6c,t7,t1,sysC,sysD,sysB];
  state.syncs=[s1];
  /* Portal is outsourced — seed the effort subsystem so it's visible on day one */
  state.settings.teams.find(t=>t.id==="portal").outsourced=true;
  state.settings.teams.find(t=>t.id==="portal").vendorName="Altair IT Services";
  const cq=curQuarter(),cm=curMonth();
  state.capacity=[normCapacity({team:"portal",quarter:cq,hours:480,note:"Q3 contract"})];
  state.forecasts=[normForecast({team:"portal",quarter:shiftQuarter(cq,1),hours:560,note:"vendor's forecast — LUCA + more portal work landing"})];
  state.efforts=[
    normEffort({team:"portal",ticketId:t1.id,month:cm,hours:55,approved:true,approvedOn:todayStr()}),
    normEffort({team:"portal",ticketId:t3.id,month:cm,hours:35,approved:false}),
    normEffort({team:"portal",ticketId:t2.id,month:cm,hours:20,approved:false}),
    normEffort({team:"portal",ticketId:"",month:cm,hours:10,approved:false,note:"General support & standups"})];
  /* both of these are literally points raised in the seeded meetings — exactly the
     kind of thing that used to die in a meeting note */
  state.risks=[
    normRisk({title:"AD team turnaround is consistently 5+ days",
      detail:"Second SSO ticket stuck the same way. Any demand needing an AD change should assume a week of dead time, and we have no escalation path that actually moves them.",
      severity:"high",status:"mitigating",owner:"Me",team:"portal",
      raisedOn:"2026-07-16",reviewOn:addDays(-2),
      mitigation:"Priya agreed to be the escalation contact. Chase after 3 days rather than waiting.",
      ticketIds:[t3.id]}),
    normRisk({title:"Cutting Q4 vendor hours before LUCA and DECOM are sized",
      detail:"The vendor forecast is 560h against a 480h contract. Reducing hours now would leave no capacity if the LUCA extract slips into Q4, which it is currently on track to do.",
      severity:"medium",status:"open",owner:"Me",team:"portal",
      raisedOn:todayStr(),reviewOn:addDays(21),
      mitigation:"Hold the decision until the vendor's Q4 forecast lands and PC-8903 has a firm date.",
      epicIds:[luca.id]})];
  /* the Wave-2 tile episode: one incident carrying six distinct failure modes.
     This is the shape the log exists for — the mix is what reveals the pattern. */
  state.incidents=[
    normIncident({date:"2026-06-29",team:"portal",severity:"high",status:"raised",
      title:"Wave 2 tile change — declared done untested, then misdiagnosed",
      kinds:["late-response","missed-eta","false-done","untested","misdiagnosis","deflection","weak-analysis","escalation-only","customer-visible","no-reuse"],
      ticketIds:[t2.id],costDays:6,etasBurned:2,escalated:true,customerVisible:true,
      narrative:"Work assigned 08-06. No ETA until 17-06, and only after a reminder on 16-06. Committed to code ready 28-06. On 27-06 they reported the code complete; the change did not render on the Fiori tile. They attributed the fault to the BTP team. On 29-06 that team demonstrated the root cause was in Portal's own code. A second ETA (03-07) was then given. After escalation the fix was delivered within one day. Both committed dates had already been communicated to the end user.",
      inference:"The work was almost certainly not started in earnest until late, and never tested before being declared complete. The one-day turnaround after escalation suggests the capacity existed throughout.",
      raisedOn:"2026-06-30",vendorResponse:"Acknowledged the testing gap; disputed the timeline.",
      timeline:[
        {id:uid(),date:"2026-06-08",who:"Me",what:"Work assigned; ETA requested."},
        {id:uid(),date:"2026-06-16",who:"Me",what:"Reminder sent — still no ETA after eight days."},
        {id:uid(),date:"2026-06-17",who:"Portal",what:"ETA given: code ready 28-06."},
        {id:uid(),date:"2026-06-27",who:"Portal",what:"Reported code complete. Tile does not render the change."},
        {id:uid(),date:"2026-06-28",who:"Portal",what:"Attributed the fault to the BTP team; restated the 28-06 ETA as still valid."},
        {id:uid(),date:"2026-06-29",who:"BTP team",what:"Demonstrated the root cause sits in Portal's own code."},
        {id:uid(),date:"2026-06-29",who:"Portal",what:"New ETA given: 03-07."},
        {id:uid(),date:"2026-07-01",who:"Me",what:"Escalated. Fix delivered the following day."}],
      evidence:[
        {id:uid(),kind:"thirdparty",on:"2026-06-29",source:"BTP team analysis",
         text:"BTP traced the failure to a missing target mapping in Portal's catalog — their own scope, not BTP's."},
        {id:uid(),kind:"observed",on:"2026-06-27",source:"Me",
         text:"Opened the launchpad myself on 27-06 after the completion notice; the tile was unchanged."},
        {id:uid(),kind:"quote",on:"2026-06-28",source:"Portal lead, sync call",
         text:"“The code is done on our side, this is a BTP problem now.”"},
        {id:uid(),kind:"observed",on:"2026-06-08",source:"Wave 1 records",
         text:"Wave 1 built the catalog framework this change extends, so the groundwork already existed."}]}),
    normIncident({date:"2026-05-18",team:"portal",severity:"medium",status:"raised",
      title:"Effort claim of 25h on work comparable to 5h",
      kinds:["effort-inflation"],ticketIds:[],costDays:0,etasBurned:0,
      narrative:"25 hours were billed against a single-field selection-screen change. Three comparable changes in the same quarter were billed at 4, 5 and 6 hours.",
      inference:"The claim looks inflated rather than mistaken, given how closely the comparable items cluster.",
      raisedOn:"2026-05-20",vendorResponse:"Said the figure included analysis time; no breakdown provided.",
      evidence:[{id:uid(),kind:"observed",on:"2026-05-18",source:"Monthly effort report",
         text:"25h claimed. The three closest comparable changes that quarter were 4h, 5h and 6h."}]})];
  /* five weeks of Portal roll-calls. Deliberately shaped so each reading has
     something to show: validation fills while in-progress drains (the bottleneck),
     blocked never drops below 2 (the pile that never empties), and the call on the
     4th week doesn't reconcile — they claimed 3 closed and 1 new, but the total
     only fell by 1. */
  const rcDates=[addDays(-28),addDays(-21),addDays(-14),addDays(-7),addDays(-1)];
  const rcSeries=[
    {p:3,v:4,b:2,w:1,closed:"",added:"",   inc:2,note:"First set of numbers I've asked them for."},
    {p:4,v:5,b:2,w:1,closed:"2",added:"4", inc:2,note:""},
    {p:3,v:6,b:3,w:1,closed:"2",added:"3", inc:3,note:"Validation is filling up faster than it drains."},
    {p:2,v:8,b:2,w:1,closed:"3",added:"1", inc:2,note:"Asked twice for the closed/new split before they gave it."},
    {p:2,v:7,b:2,w:2,closed:"2",added:"2", inc:3,note:"Both blocked ones are still the AD team."}];
  state.rollcalls=rcSeries.map((x,i)=>normRollcall({team:"portal",date:rcDates[i],recorded:true,source:"call",
    note:x.note,
    demands:{closed:x.closed,added:x.added,
      counts:[{status:"In progress",n:x.p},{status:"In validation",n:x.v},
        {status:"Blocked",n:x.b},{status:"Waiting on us",n:x.w}]},
    incidents:{closed:"",added:"",counts:[{status:"Open",n:x.inc}]}}));
  /* three incident notes: one answered (the learning), one still owed an answer so
     it keeps surfacing in the sync, one they closed and never explained */
  state.mentions=[
    normMention({team:"portal",title:"Portal login slow for about an hour on Monday morning",
      area:"SSO",ref:"INC0044120",mentionedOn:addDays(-14),status:"closed",closedOn:addDays(-7),
      what:"SAML token cache filled after the weekend patch; the node stopped issuing tokens until it was recycled.",
      action:"Recycled the node and raised the cache limit.",
      prevent:"Recycle the SSO nodes as part of the weekend patch checklist rather than waiting for the Monday complaints."}),
    normMention({team:"portal",title:"Payroll interface failed overnight, reran in the morning",
      area:"Interfaces",ref:"INC0044318",mentionedOn:addDays(-6),status:"open",
      /* no close-out yet — this is the one the tool keeps asking about */
      what:"",action:""}),
    normMention({team:"portal",title:"Launchpad slow for the HR role for part of the afternoon",
      area:"Fiori",ref:"",mentionedOn:addDays(-20),status:"unexplained",closedOn:addDays(-13),
      what:"",action:"",
      prevent:"Ask for a cause at the time. By the following week they had closed it and nobody could say what it was."})];
  state.approvals=[
    normApproval({team:"portal",kind:"prod",ticketId:t1.id,title:"Move the launchpad tile fix to Production",requestedOn:addDays(-3),status:"approved",decidedOn:addDays(-2),note:"CAB approved"}),
    normApproval({team:"portal",kind:"prod",ticketId:t2.id,title:"Move the payroll launchpad fix to Production",requestedOn:addDays(-1),status:"pending"}),
    normApproval({team:"portal",kind:"weekend",ticketId:"",title:"Weekend security patch on the portal servers",requestedOn:todayStr(),status:"pending",note:"Sat 02:00 window"})];
}

async function boot(){
  if(SELFTEST){state=migrate(stSample());renderApp();runSelfTest();return;}
  await initStore();
  const res=await loadBackup();
  if(res==="encrypted"){ renderApp(); await showStartupLock(); }
  else {
    if(!res){ state=emptyState(); }
    renderApp();
    let hadFile=false;try{hadFile=useIdb?!!(await idbGet("hadfile")):!!localStorage.getItem(LS_HANDLE_HINT);}catch(e){}
    if(res&&hadFile)toast("Loaded from local backup");
  }
  await restoreHandle();
}
boot();
