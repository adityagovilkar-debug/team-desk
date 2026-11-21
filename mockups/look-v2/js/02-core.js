/* ============================================================
   TEAM DESK v1 — two-team ticket, people & knowledge tracker.
   Phase 1: data model + persistence, Tickets workspace, Sync mode.
   Local .json file (File System Access API) + IndexedDB/localStorage mirror.
   Single file, no CDNs, works offline from a double-click.
   ============================================================ */

const LS_KEY="teamdesk.backup.v1", LS_HANDLE_HINT="teamdesk.hadfile", SNAP_KEY="teamdesk.snapshots.v1";
/* TeamDesk.html?selftest — a sandbox: nothing is read from or written to your data file, backup or snapshots */
const SELFTEST=/[?&]selftest\b/.test(location.search);
const uid=()=>crypto.randomUUID?crypto.randomUUID():"id-"+Date.now()+"-"+Math.random().toString(16).slice(2);
/* LOCAL date string. Deliberately NOT toISOString() — that converts to UTC, so in
   IST (+5:30) every date before 05:30 would come out as yesterday, and any date
   built by adding days would render one day short. */
function dstr(d){const p=n=>String(n).padStart(2,"0");
  return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate());}
const todayStr=()=>dstr(new Date());
const addDays=(n,from)=>dstr(new Date((from?new Date(from+"T00:00:00"):new Date()).getTime()+n*86400000));
const num=v=>{const n=parseFloat(v);return isNaN(n)?0:n;};
/* ---------- quarters & months (for vendor effort/capacity) ---------- */
function quarterOf(d){const s=String(d||todayStr());const y=s.slice(0,4),mo=parseInt(s.slice(5,7),10)||1;return y+"-Q"+(Math.floor((mo-1)/3)+1);}
function curQuarter(){return quarterOf(todayStr());}
function curMonth(){return todayStr().slice(0,7);}
function quarterMonths(q){const [y,qn]=q.split("-Q");const st=(parseInt(qn,10)-1)*3+1;return [0,1,2].map(i=>y+"-"+String(st+i).padStart(2,"0"));}
function shiftQuarter(q,d){let [y,qn]=q.split("-Q");y=parseInt(y,10);qn=parseInt(qn,10)+d;while(qn>4){qn-=4;y++;}while(qn<1){qn+=4;y--;}return y+"-Q"+qn;}
function quarterLabel(q){const [y,qn]=q.split("-Q");return "Q"+qn+" "+y;}
function monthLabel(m){const [y,mo]=String(m).split("-");return (MONTH_ABBR[parseInt(mo,10)-1]||"?")+" "+y;}
/* ---------- date DISPLAY (day-first) ----------
   Dates are STORED as ISO YYYY-MM-DD everywhere — that's what makes `a.date < b.date`
   sorting and the since/until comparisons work, so storage never changes. These two
   are display-only, used at render time. */
function fmtDate(iso){const s=String(iso==null?"":iso);
  if(!/^\d{4}-\d{2}-\d{2}/.test(s))return esc(s);
  return s.slice(8,10)+"-"+s.slice(5,7)+"-"+s.slice(0,4);}
function fmtMonth(iso){const s=String(iso==null?"":iso);
  if(!/^\d{4}-\d{2}/.test(s))return esc(s);
  return (MONTH_ABBR[parseInt(s.slice(5,7),10)-1]||"?")+" "+s.slice(0,4);}

/* my view of the ticket — deliberately short. Their status is free text (JIRA/SNOW vary). */
const MY_STATUS={
  new:{label:"New",cls:"new"},
  progress:{label:"In progress",cls:"progress"},
  blocked:{label:"Blocked",cls:"blocked"},
  review:{label:"In review / test",cls:"review"},
  done:{label:"Done",cls:"done"}
};
const OPEN_STATUSES=["new","progress","blocked","review"];
const HURDLE_KINDS={
  dependency:{label:"Dependency"}, access:{label:"Access / auth"}, knowledge:{label:"Knowledge gap"},
  vendor:{label:"Vendor / SAP"}, decision:{label:"Awaiting decision"}, environment:{label:"Environment"}, other:{label:"Other"}
};
const PRIORITIES=["P1","P2","P3","P4"];
/* Observations are dated, sourced records about a person. `confidence` keeps
   "I watched this happen" apart from "Thomas told me" — otherwise hearsay
   hardens into fact over six months. */
const OBS_KINDS={
  praise:{label:"Commendation",icon:"★",color:"var(--green)"},
  concern:{label:"Concern",icon:"▲",color:"var(--amber)"},
  growth:{label:"Growth",icon:"↗",color:"var(--teal)"},
  note:{label:"Note",icon:"•",color:"var(--muted)"}
};
const EPIC_HEALTH={
  green:{label:"On track",cls:"delivered",color:"var(--green)"},
  amber:{label:"At risk",cls:"review",color:"var(--amber)"},
  red:{label:"Off track",cls:"blocked",color:"var(--red)"},
  unknown:{label:"Not set",cls:"done",color:"var(--faint)"}
};
const HEALTH_ORDER=["unknown","green","amber","red"];
const RATING_STALE_DAYS=180;   /* a rating older than this is probably fiction */
const HEADLINE_STALE_DAYS=14;  /* the LUCA line your boss hears must stay current */
/* Meetings = the calls that AREN'T status syncs: governance/effort talks, epic
   reviews, 1:1s. Same notes/points/actions/decisions surface as a sync, minus the
   ticket queue, plus a scope (team / epic / people / tickets). */
const MEETING_KINDS={
  governance:{label:"Governance / effort",icon:"💼"},
  epic:{label:"Epic review",icon:"◆"},
  oneonone:{label:"1:1",icon:"🧑"},
  general:{label:"General",icon:"💬"}
};
/* He approves the outsourced team's changes only when they go to Production (by
   email), plus the odd weekend patch or non-demand ask. One log, kind-tagged. */
const APPROVAL_KINDS={
  prod:{label:"Move to Production",icon:"⬆"},
  weekend:{label:"Weekend patch",icon:"🛠"},
  other:{label:"Other",icon:"•"}
};
const MONTH_ABBR=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
/* Risks are the things that outlive any one ticket — "the AD team always takes a
   week", "cutting Q4 hours before LUCA lands". Hurdles belong to a ticket; these
   don't, and without a home they die in a meeting note. */
/* ---- performance log ----
   Conduct, not state. One real episode usually contains SEVERAL distinct failures
   — a late ETA, then a false "done", then a wrong root cause — and it's the mix
   that reveals how a team actually fails. So an incident carries many kinds. */
const FAIL_KINDS={
  "late-response":{label:"Slow to respond",group:"Communication"},
  "no-eta":{label:"No ETA when asked",group:"Communication"},
  "missed-eta":{label:"Missed a committed ETA",group:"Commitment"},
  "escalation-only":{label:"Moved only after escalation",group:"Commitment"},
  "false-done":{label:"Declared done, wasn't",group:"Quality"},
  "untested":{label:"Delivered untested",group:"Quality"},
  "regression":{label:"Broke working functionality",group:"Quality"},
  "weak-analysis":{label:"Failed basic analysis",group:"Analysis"},
  "misdiagnosis":{label:"Wrong root cause",group:"Analysis"},
  "deflection":{label:"Blamed another team wrongly",group:"Analysis"},
  "no-reuse":{label:"Didn't reuse earlier work",group:"Analysis"},
  "effort-inflation":{label:"Implausible effort claim",group:"Effort"},
  "process-breach":{label:"Bypassed an agreed process",group:"Process"},
  "customer-visible":{label:"Reached the end user",group:"Impact"}
};
const INC_SEV={high:{label:"High",cls:"blocked"},medium:{label:"Medium",cls:"review"},low:{label:"Low",cls:"progress"}};
const INC_STATUS={open:{label:"Logged"},raised:{label:"Raised with vendor"},
  acknowledged:{label:"Acknowledged"},disputed:{label:"Disputed"},closed:{label:"Closed"}};
/* Evidence kinds. "derived" is auto-cited from the app's own records; everything
   else is something only he can supply. */
const EV_KINDS={
  derived:{label:"From the record",icon:"◆"},
  quote:{label:"What they said",icon:"❝"},
  email:{label:"Email / message",icon:"✉"},
  thirdparty:{label:"Third-party finding",icon:"⚖"},
  observed:{label:"What I saw",icon:"👁"},
  file:{label:"File / screenshot",icon:"🖼"}
};
const RISK_SEV={high:{label:"High",cls:"blocked"},medium:{label:"Medium",cls:"review"},low:{label:"Low",cls:"progress"}};
const RISK_STATUS={open:{label:"Open"},mitigating:{label:"Mitigating"},accepted:{label:"Accepted"},closed:{label:"Closed"}};
const RISK_REVIEW_DAYS=30;   /* default gap before a risk asks to be looked at again */
/* ---- roll-call ----
   The headline numbers they read out at the top of a call: "2 blocked, 7 in
   validation, 3 in progress, 1 waiting". Recorded as a CLAIM, dated — deliberately
   NOT derived from his own tickets, because their queue is bigger than his tracking
   and deriving it would quietly answer a different question. What that buys is the
   reconciliation against what he does track, and the arithmetic between calls.
   Statuses are THEIR words, per team: a stable list, or "validation" and
   "In validation" become two series and the trend dies. */
const ROLL_LANES={
  demands:{label:"Demands",icon:"▤"},
  incidents:{label:"Incidents",icon:"⚠"}
};
const DEF_ROLL_STATUSES={
  demands:["In progress","In validation","Blocked","Waiting on us"],
  incidents:["Open","In progress","Awaiting closure"]
};
const ROLL_SOURCES={call:{label:"Said in the call"},email:{label:"Sent by email"},report:{label:"From their report"}};
const ROLL_FLOOR_WINDOW=8;   /* how far back the "this never empties" check looks */
const ROLL_FLOOR_MIN=4;      /* …and the fewest calls it will draw any conclusion from */
/* ---- incidents mentioned in a call ----
   Raised in passing, never worth a ticket, closed by the next call — and the answer
   walks out of the room with them. Deliberately NOT the performance log: that one is
   boss-facing evidence about conduct, and filling it with routine operational noise
   would make "N incidents this quarter" meaningless. A note can be promoted into it
   if the HANDLING turns out to be the story. */
const MENTION_STATUS={
  open:{label:"Open — they'll close it",cls:"progress"},
  ongoing:{label:"Still running",cls:"review"},
  closed:{label:"Closed",cls:"delivered"},
  unexplained:{label:"Closed, never explained",cls:"blocked"},
  dropped:{label:"Dropped",cls:"done"}
};
const MENTION_CHASE_DAYS=14; /* past this, an unanswered mention is probably gone for good */
const MENTION_SIM_MIN=0.45;  /* recurrence threshold — tune once there are real notes in here */
/* Words that carry no signal in a ticket corpus. "error", "issue", "user" and friends
   are in here because they appear in half the tickets and would match everything. */
const STOPWORDS=new Set(("the a an and or but if then for to of in on at by with from is are was were be been being "+
  "this that these those it its as not no we he she they i you our your their has have had do does did can could "+
  "will would should when what which who why how all any some new old get got need needs please thanks hi hello "+
  "issue issues problem problems error errors bug bugs ticket tickets request requests user users system systems "+
  "team teams work working works fix fixed fixing after before during still also only just now").split(" "));
const DEF_SOURCES=["JIRA","ServiceNow"];
const DEF_TEAMS=[
  {id:"portal",name:"Portal Team",mode:"managed",note:"I take status updates twice a week"},
  {id:"pnc",name:"P&C IT",mode:"observed",note:"Awareness only — for discussions with my boss"}
];
/* Tags double as the skill vocabulary — that's what lets ticket history become
   evidence next to a declared skill rating in Phase 2. Keep them shared. */
const DEF_TAGS=["Fiori","OData","ABAP","Authorizations","SSO","BTP","Workflow","Portal config","Performance","Interface","Data fix","UI5"];
/* Delivery gates: the predictable shape of SAP work, as a checklist per ticket.
   Templates are COPIED onto a ticket at attach time, so editing a template later
   never rewrites history on tickets already using it. */
const DEF_GATE_TEMPLATES=[
  {id:"gt-abap",name:"ABAP / Fiori change",steps:["Development complete","Transported to QA","Tested in QA","Transported to Prod","Verified in Prod"]},
  {id:"gt-config",name:"Config / customizing",steps:["Config done in Dev","TR to QA","Business sign-off","TR to Prod"]},
  {id:"gt-analysis",name:"Analysis / spike",steps:["Findings written up","Reviewed with requestor"]}
];
const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

let state={version:1,settings:{teams:JSON.parse(JSON.stringify(DEF_TEAMS)),tags:[...DEF_TAGS],sources:[...DEF_SOURCES],
  encryption:false,autosave:true,staleDays:7,syncDays:{portal:[2,4],pnc:[]}},
  tickets:[],people:[],contacts:[],syncs:[],epics:[],patterns:[],decisions:[],agenda:[],meetings:[],
  capacity:[],efforts:[],forecasts:[],approvals:[],risks:[],incidents:[],rollcalls:[],mentions:[]};

let fileHandle=null, dirty=false, autoSaveTimer=null, lastSaveAuto=false, lastWriteAt=0, autoSaveDue=0;
let view="today";
let activeId=null, activeTab="work";
let activeSyncId=null, syncFocusId=null, activeMeetingId=null, syncEpicId=null;
let syncPane="", syncMentionId=null;
let activePersonId=null, activeEpicId=null, peopleMatrix=false, matrixSkill="";
let activePatternId=null, activeContactId=null, activeRiskId=null, knowledgeTab="patterns";
let activeMentionId=null;
let activeIncidentId=null, perfView="log", perfTeam="", perfKind="", perfSince="";
let effortTab="capacity", effortTeam="", effortQuarter="";
let masterPassword=null, pendingEncrypted=null;

const supportsFS="showSaveFilePicker" in window;

/* ---------- crypto (Web Crypto, no deps) ---------- */
function isEncrypted(){return !!(state.settings.encryption&&masterPassword);}
function b64(buf){let s="";const a=new Uint8Array(buf);for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s);}
function ub64(str){const s=atob(str);const a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a;}
async function deriveKey(pw,salt){const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:200000,hash:"SHA-256"},km,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}
async function encryptString(str,pw){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await deriveKey(pw,salt);const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(str));
  return JSON.stringify({_encrypted:true,app:"team-desk",v:1,salt:b64(salt),iv:b64(iv),data:b64(ct)});}
function encryptStateStr(pw){return encryptString(JSON.stringify(state),pw);}
async function decryptEnvelope(env,pw){const key=await deriveKey(pw,ub64(env.salt));
  const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:ub64(env.iv)},key,ub64(env.data));return JSON.parse(new TextDecoder().decode(pt));}
async function serializeData(){return isEncrypted()?await encryptStateStr(masterPassword):JSON.stringify(state,null,2);}
/* re-key stored snapshots when the master password is set/changed/removed, so no
   plaintext copy of the roster lingers in IndexedDB after encryption is turned on */
async function recryptSnapshots(oldPw,newPw){try{
  const arr=await getSnapshots();let changed=false;
  for(const s of arr){try{
    let plain=s.data;
    if(s.enc){ if(!oldPw)continue; plain=JSON.stringify(await decryptEnvelope(JSON.parse(s.data),oldPw)); }
    if(newPw){s.data=await encryptString(plain,newPw);s.enc=true;}else{s.data=plain;s.enc=false;}
    changed=true;
  }catch(e){}}
  if(changed)setSnapshots(arr);
}catch(e){}}

/* ---------- persistence ---------- */
let hadContent=false;
function contentCount(){return state.tickets.length+state.people.length+state.syncs.length+state.contacts.length+state.epics.length+state.patterns.length+state.decisions.length+state.agenda.length+state.meetings.length+state.efforts.length+state.approvals.length+state.risks.length+state.incidents.length+state.rollcalls.length+state.mentions.length;}
function isValidState(s){return s&&typeof s==="object"&&Array.isArray(s.tickets)&&Array.isArray(s.people)&&Array.isArray(s.contacts)&&Array.isArray(s.syncs)&&Array.isArray(s.epics)&&Array.isArray(s.patterns)&&Array.isArray(s.decisions)&&Array.isArray(s.agenda)&&Array.isArray(s.meetings)&&Array.isArray(s.capacity)&&Array.isArray(s.efforts)&&Array.isArray(s.forecasts)&&Array.isArray(s.approvals)&&Array.isArray(s.risks)&&Array.isArray(s.incidents)&&Array.isArray(s.rollcalls)&&Array.isArray(s.mentions);}
function noteContent(){if(isValidState(state)&&contentCount()>0)hadContent=true;}
/* While the startup lock is up, `state` is an empty PLACEHOLDER and the real data
   sits encrypted in pendingEncrypted. Nothing may be persisted from it: cancelling
   the unlock and adding one ticket used to overwrite the encrypted backup with a
   plaintext one-ticket state — and auto-save then wrote that over the data file. */
function safeToPersist(){return !SELFTEST&&!pendingEncrypted&&!blockedNewer&&isValidState(state)&&!(hadContent&&contentCount()===0);}
/* editSeq counts edits. A write only clears `dirty` if the count didn't move while
   it was in flight — otherwise an edit made mid-write was marked saved without ever
   reaching the disk, and the next auto-save had nothing to do. */
let editSeq=0;
function markDirty(){noteContent();editSeq++;dirty=true;renderSaveState();backupLocal();scheduleAutoSave();}
function touch(o){o.updatedAt=Date.now();markDirty();}
function renderSaveState(){const el=document.getElementById("saveState");if(!el)return;
  const lock=state.settings.encryption?" 🔒":"";
  document.title=(dirty?"● ":"")+"Team Desk";
  /* an honest state light: what it is, why, and the fix (live · stale · not set up · fault) */
  const st=(k,txt,why,cls)=>{el.innerHTML=`<i class="vic ${k}"></i>${esc(txt)}${lock}`;el.className="savestate "+cls;el.title=why;};
  if(diskConflict){st("fault","File changed on disk","Something else changed your data file, so auto-save is paused and nothing gets overwritten. Click to decide which copy wins.","conflict");return;}
  if(dirty){if(fileHandle)st("stale","Unsaved",`Changes since the last save${state.settings.autosave?" — auto-save writes them within 30 s":""}. Ctrl+S saves now.`,"dirty");
    else st("nm","Not saved","No data file chosen yet, so your changes live only in this browser's backup. Fix: Save and pick a file.","dirty");}
  else if(fileHandle)st("live",lastSaveAuto?"Auto-saved":"Saved",`Everything is in ${fileHandle.name}.`,"saved");
  else{el.innerHTML="";el.className="savestate saved";el.title="";}}
function scheduleAutoSave(){clearTimeout(autoSaveTimer);if(!state.settings.autosave||!supportsFS)return;autoSaveTimer=setTimeout(autoSaveNow,30000);autoSaveDue=Date.now()+30000;}
async function autoSaveNow(){
  if(!state.settings.autosave||!fileHandle||!dirty||diskConflict)return;
  if(!safeToPersist())return; /* silent guard — never auto-write a suspicious state */
  try{if(await writeFile()){lastSaveAuto=true;renderSaveState();maybeSnapshot();}}
  catch(e){/* permission revoked etc — stay dirty; manual Save surfaces the error */}
  if(dirty)scheduleAutoSave();   /* an edit landed mid-write — go round again */
}

/* ---------- the one path that writes the data file ----------
   Queued, so a manual save and an auto-save can never run two createWritable
   streams against the same file at once. Before writing it checks the file is
   still the one we last wrote: another tab, another machine through OneDrive, or a
   restored copy would otherwise be silently overwritten by whatever is in memory. */
let savePromise=Promise.resolve(), fileSig=null, diskConflict=false;
async function currentSig(){const f=await fileHandle.getFile();return {name:fileHandle.name,lm:f.lastModified,size:f.size};}
async function recordFileSig(){
  try{fileSig=await currentSig();if(useIdb)idbSet("filesig",fileSig).catch(()=>{});}catch(e){}
}
async function diskChanged(){
  if(!fileHandle||!fileSig)return false;
  try{const s=await currentSig();return s.lm!==fileSig.lm||s.size!==fileSig.size;}catch(e){return false;}
}
function writeFile(opts){
  if(SELFTEST)return Promise.resolve(false);
  const force=!!(opts&&opts.force);
  const run=async()=>{
    if(!fileHandle)return false;
    if(!force&&await diskChanged()){flagConflict();return false;}
    const seq=editSeq;
    if(typeof markWorking==="function")markWorking(true);
    try{const w=await fileHandle.createWritable();await w.write(await serializeData());await w.close();}
    finally{if(typeof markWorking==="function")markWorking(false);}
    await recordFileSig();lastWriteAt=Date.now();if(typeof markSaved==="function")markSaved();
    if(editSeq===seq)dirty=false;
    diskConflict=false;
    return true;
  };
  const p=savePromise.then(run,run);
  savePromise=p.catch(()=>{});
  return p;
}
function flagConflict(){
  if(diskConflict)return;
  diskConflict=true;clearTimeout(autoSaveTimer);renderSaveState();openConflictModal();
}
function openConflictModal(){
  const root=document.getElementById("modalRoot");
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:500px"><h2>⚠ Your data file changed on disk</h2>
    <p style="font-size:13px;line-height:1.6;margin-top:-4px">${esc(fileHandle?fileHandle.name:"The file")} is not the version Team Desk last saved —
      most likely Team Desk is open in another tab, the file was edited on another machine, or an older copy was restored over it.</p>
    <p class="faint" style="font-size:12px;line-height:1.6">Auto-save is paused so neither version is lost until you choose.</p>
    <div class="modal-foot" style="flex-wrap:wrap;gap:8px">
      <button id="cf-later" class="ghost">Decide later</button>
      <button id="cf-mine">Keep mine — overwrite the file</button>
      <button id="cf-load" class="primary">Load the file's version</button></div>
    <p class="faint" style="font-size:11px;margin:10px 0 0">Loading keeps what's on screen now as a snapshot first (⋯ → Restore a snapshot), so it's recoverable either way.</p>
    </div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelector("#cf-later").onclick=close;
  root.querySelector("#cf-mine").onclick=async()=>{close();
    try{if(await writeFile({force:true})){lastSaveAuto=false;renderSaveState();toast("Saved your version over the file");}}
    catch(e){toast("Save failed: "+e.message,true);}};
  root.querySelector("#cf-load").onclick=async()=>{close();
    try{await snapshotNow();
      const f=await fileHandle.getFile();
      if(!await loadFromText(await f.text(),fileHandle.name))return;
      await recordFileSig();diskConflict=false;dirty=false;
      resetSelection();backupLocal();renderApp();toast("Loaded the file's version — yours is in the snapshots");}
    catch(e){toast("Couldn't load it: "+e.message,true);}};
}

/* ---------- IndexedDB layer (optional; falls back to localStorage) ---------- */
const IDB_NAME="teamdesk", IDB_STORE="kv";
let idb=null, useIdb=false, savedHandle=null;
function idbOpen(){return new Promise((res,rej)=>{let rq;try{rq=indexedDB.open(IDB_NAME,1);}catch(e){return rej(e);}
  rq.onupgradeneeded=()=>{const db=rq.result;if(!db.objectStoreNames.contains(IDB_STORE))db.createObjectStore(IDB_STORE);};
  rq.onsuccess=()=>res(rq.result);rq.onerror=()=>rej(rq.error);rq.onblocked=()=>rej(new Error("idb blocked"));});}
function idbGet(k){return new Promise((res,rej)=>{try{const tx=idb.transaction(IDB_STORE,"readonly");const r=tx.objectStore(IDB_STORE).get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}catch(e){rej(e);}});}
function idbSet(k,v){return new Promise((res,rej)=>{try{const tx=idb.transaction(IDB_STORE,"readwrite");tx.objectStore(IDB_STORE).put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);}catch(e){rej(e);}});}
function idbDel(k){return new Promise((res)=>{try{const tx=idb.transaction(IDB_STORE,"readwrite");tx.objectStore(IDB_STORE).delete(k);tx.oncomplete=()=>res();tx.onerror=()=>res();}catch(e){res();}});}
async function initStore(){
  try{idb=await idbOpen();useIdb=!!idb;}catch(e){idb=null;useIdb=false;}
  if(useIdb){try{
    if((await idbGet("backup"))==null){const ls=localStorage.getItem(LS_KEY);if(ls){await idbSet("backup",ls);const sn=localStorage.getItem(SNAP_KEY);if(sn)await idbSet("snapshots",sn);await idbSet("hadfile","1");}}
  }catch(e){}}
}
/* Written about a second after changes stop (not on every change — after a few years
   of data that was a full copy per keystroke), to IndexedDB when the browser has it,
   else localStorage. When the window hides or closes it is written at once, and to
   localStorage too because that write can't be cut short. Each copy carries the time
   it was taken, and loading uses the newer of the two. */
let backupTimer=null;
const LS_AT=LS_KEY+".at";
function persistBackup(str,closing){const at=Date.now();
  if(!useIdb||closing){try{localStorage.setItem(LS_KEY,str);localStorage.setItem(LS_AT,String(at));}catch(e){/* quota — IDB still covers it */}}
  try{localStorage.setItem(LS_HANDLE_HINT,"1");}catch(e){}
  if(useIdb){idbSet("backup",str).catch(()=>{});idbSet("backupAt",at).catch(()=>{});idbSet("hadfile","1").catch(()=>{});}
}
async function backupNow(closing){clearTimeout(backupTimer);backupTimer=null;
  if(!safeToPersist())return; /* never let a corrupt/emptied state clobber the good backup */
  try{persistBackup(isEncrypted()?await encryptStateStr(masterPassword):JSON.stringify(state),closing);}catch(e){}}
function backupLocal(){if(!safeToPersist())return;clearTimeout(backupTimer);backupTimer=setTimeout(()=>backupNow(false),1000);}
/* the window is going away or out of sight: don't leave a pending backup behind */
function flushBackup(){if(backupTimer)backupNow(true);}
/* the newer of the two browser copies; with no times, IndexedDB's as before */
function pickBackup(idb,ls){if(idb.raw==null)return ls.raw;if(ls.raw==null)return idb.raw;return (+ls.at||0)>(+idb.at||0)?ls.raw:idb.raw;}
async function loadBackup(){
  const idb={raw:null,at:0},ls={raw:null,at:0};
  if(useIdb){try{const v=await idbGet("backup");if(v!=null){idb.raw=v;idb.at=+(await idbGet("backupAt"))||0;}}catch(e){}}
  try{ls.raw=localStorage.getItem(LS_KEY);ls.at=+localStorage.getItem(LS_AT)||0;}catch(e){}
  const raw=pickBackup(idb,ls);
  if(raw==null)return false;
  try{const p=JSON.parse(raw);if(p&&p._encrypted){pendingEncrypted=p;return "encrypted";}
    if(!looksLikeTeamDesk(p))throw new Error("not Team Desk data");
    /* a newer copy's backup: start empty and write NOTHING until a file is opened,
       or the empty screen would replace it */
    if(newerThanMe(p)){blockedNewer=+p.version;setTimeout(()=>warnNewer(p,"The browser backup"),600);return false;}
    state=migrate(p);return true;}
  catch(e){
    /* Don't let the next edit overwrite it — an unreadable backup may still be
       recoverable by hand, and it is the only copy if there was never a file. */
    if(useIdb)idbSet("backup-unreadable",raw).catch(()=>{});
    try{localStorage.setItem(LS_KEY+".unreadable",raw);}catch(e2){}
    setTimeout(()=>toast("The local backup couldn't be read — it was set aside. Open your data file or restore a snapshot.",true),600);
    return false;}
}
async function getSnapshots(){
  if(useIdb){try{const v=await idbGet("snapshots");if(v!=null)return JSON.parse(v);}catch(e){}}
  try{return JSON.parse(localStorage.getItem(SNAP_KEY)||"[]");}catch(e){return [];}
}
function setSnapshots(arr){if(SELFTEST)return;const str=JSON.stringify(arr);try{localStorage.setItem(SNAP_KEY,str);}catch(e){}if(useIdb)idbSet("snapshots",str).catch(()=>{});}
async function maybeSnapshot(){try{
  const arr=await getSnapshots();const today=todayStr();
  if(arr.length&&arr[arr.length-1].date===today)return;
  arr.push({date:today,ts:Date.now(),enc:isEncrypted(),data:await serializeData()});
  while(arr.length>14)arr.shift();
  setSnapshots(arr);
}catch(e){}}
/* An extra snapshot taken right before anything replaces what's on screen (loading
   the disk's version over a conflict, restoring an older snapshot). Kept in the same
   list, marked, so the daily ones aren't pushed out by a busy day of these. */
async function snapshotNow(){try{
  if(!safeToPersist()||contentCount()===0)return;
  const arr=await getSnapshots();
  arr.push({date:todayStr(),ts:Date.now(),enc:isEncrypted(),data:await serializeData(),kind:"before-replace"});
  const extra=arr.filter(s=>s.kind==="before-replace");
  if(extra.length>6)arr.splice(arr.indexOf(extra[0]),1);
  while(arr.length>20)arr.shift();
  setSnapshots(arr);
}catch(e){}}

/* ---------- persistent file handle ---------- */
function rememberHandle(){if(useIdb&&fileHandle){savedHandle=fileHandle;idbSet("handle",fileHandle).catch(()=>{});}updateReconnectUI();}
async function restoreHandle(){
  if(!useIdb||!supportsFS||fileHandle)return;
  try{savedHandle=await idbGet("handle");}catch(e){savedHandle=null;}
  if(!savedHandle)return;
  let perm="prompt";try{if(savedHandle.queryPermission)perm=await savedHandle.queryPermission({mode:"readwrite"});}catch(e){}
  if(perm==="granted")await adoptHandle(savedHandle);
  updateReconnectUI();renderSaveState();
}
/* Make a remembered handle the connected file. Two checks before anything writes to
   it: did the file change since this browser last saved it (then it's a conflict,
   not a save target), and is there actually data on screen — a missing or unreadable
   local backup used to start the app empty, and the first edit then auto-saved that
   near-empty state over the real file. */
async function adoptHandle(h){
  fileHandle=h;setFileLabel(h.name);
  let s=null;try{s=useIdb?await idbGet("filesig"):null;}catch(e){}
  fileSig=(s&&s.name===h.name)?s:null;
  if(contentCount()===0&&!pendingEncrypted){
    try{const f=await h.getFile();
      if(await loadFromText(await f.text(),h.name)){await recordFileSig();dirty=false;backupLocal();renderApp();
        toast("Loaded "+h.name);return;}}
    catch(e){}
  }
  if(!fileSig)await recordFileSig();
  else if(await diskChanged())flagConflict();
}
async function reconnectFile(quiet){
  if(!savedHandle)return;
  try{
    let perm="prompt";if(savedHandle.queryPermission)perm=await savedHandle.queryPermission({mode:"readwrite"});
    if(perm!=="granted"&&savedHandle.requestPermission)perm=await savedHandle.requestPermission({mode:"readwrite"});
    if(perm==="granted"){await adoptHandle(savedHandle);updateReconnectUI();renderSaveState();
      if(dirty&&!diskConflict)scheduleAutoSave();if(!quiet)toast("Reconnected → "+savedHandle.name);}
    else toast("Permission not granted — use 📂 Open instead",true);
  }catch(e){toast("Couldn't reconnect: "+e.message,true);}
}
function updateReconnectUI(){const b=document.getElementById("btnReconnect");if(!b)return;
  if(savedHandle&&!fileHandle){b.classList.remove("hide");b.textContent="🔌 Reconnect "+(savedHandle.name||"file");}
  else b.classList.add("hide");}
async function forgetHandle(){savedHandle=null;if(useIdb)await idbDel("handle");updateReconnectUI();}

/* ---------- normalisers / migrate ---------- */
function normGateStep(s){return {id:s.id||uid(),text:s.text||"",done:!!s.done,doneOn:s.doneOn||""};}
function normGates(g){if(!g||!Array.isArray(g.steps)||!g.steps.length)return null;
  return {templateId:g.templateId||"",name:g.name||"",steps:g.steps.map(normGateStep)};}
function normTP(p){return {id:p.id||uid(),text:p.text||"",done:!!p.done,doneOn:p.doneOn||"",createdAt:p.createdAt||Date.now()};}
/* A decision is tiny on purpose: what was decided, by whom, when, where it applies.
   The value is entirely in still having it a year later. */
function normDecision(x){return {id:x.id||uid(),date:x.date||todayStr(),text:x.text||"",by:x.by||"",
  ticketId:x.ticketId||"",epicId:x.epicId||"",syncId:x.syncId||"",meetingId:x.meetingId||"",createdAt:x.createdAt||Date.now()};}
const clampRating=n=>Math.max(0,Math.min(10,Math.round(Number(n)||0)));
function normRating(r){return {id:r.id||uid(),rating:clampRating(r.rating),on:r.on||todayStr(),note:r.note||""};}
/* A skill keeps its whole rating history, so "Deepa BTP 4 → 7" is visible as a
   trajectory rather than just a number that quietly changed. */
function normSkill(s){
  let hist=(s.history||[]).map(normRating);
  if(!hist.length&&typeof s.rating==="number")hist=[normRating({rating:s.rating,on:s.ratedOn||todayStr()})]; /* pre-2a shape */
  hist.sort((a,b)=>a.on<b.on?-1:1);
  return {id:s.id||uid(),skill:s.skill||"",confidence:s.confidence==="observed"?"observed":"reported",
    note:s.note||"",history:hist};
}
function normObs(o){return {id:o.id||uid(),date:o.date||todayStr(),
  kind:OBS_KINDS[o.kind]?o.kind:"note",text:o.text||"",source:o.source||"",
  confidence:o.confidence==="observed"?"observed":"reported",
  ticketId:o.ticketId||"",
  /* stays out of every export unless he deliberately ticks it — a performance
     concern must never ride along into a brief for his boss by accident */
  includeInBrief:!!o.includeInBrief,
  createdAt:o.createdAt||Date.now()};}
function normPerson(p){return {id:p.id||uid(),name:p.name||"",team:p.team||"portal",role:p.role||"",
  skills:(p.skills||[]).map(normSkill),
  observations:(p.observations||[]).map(normObs),
  talkingPoints:(p.talkingPoints||[]).map(normTP),
  active:p.active!==false,note:p.note||"",createdAt:p.createdAt||Date.now(),updatedAt:p.updatedAt||Date.now()};}
/* A Pattern is a resolution that has hardened — the same problem seen more than once,
   written up once properly. `ticketIds` are the sightings, so "seen 3 times" is derived
   and can never drift out of step with the links. */
function normPattern(p){return {id:p.id||uid(),title:p.title||"",
  symptom:p.symptom||"",cause:p.cause||"",steps:p.steps||"",notes:p.notes||"",
  tags:[...new Set(p.tags||[])],
  ticketIds:[...new Set(p.ticketIds||[])],
  contactIds:[...new Set(p.contactIds||[])],
  createdAt:p.createdAt||Date.now(),updatedAt:p.updatedAt||Date.now()};}
function normEpic(e){return {id:e.id||uid(),name:e.name||"",code:e.code||"",description:e.description||"",
  owner:e.owner||"",teams:[...new Set(e.teams||[])],targetDate:e.targetDate||"",
  health:EPIC_HEALTH[e.health]?e.health:"unknown",
  /* the one sentence he'd say out loud if his boss asked right now */
  headline:{text:(e.headline&&e.headline.text)||"",on:(e.headline&&e.headline.on)||""},
  notes:e.notes||"",closed:!!e.closed,
  /* when a steering summary was last exported — the next one's "what changed" starts here */
  summaryOn:e.summaryOn||"",
  createdAt:e.createdAt||Date.now(),updatedAt:e.updatedAt||Date.now()};}
function normContact(c){return {id:c.id||uid(),name:c.name||"",stack:c.stack||"",org:c.org||"",contact:c.contact||"",
  note:c.note||"",createdAt:c.createdAt||Date.now(),updatedAt:c.updatedAt||Date.now()};}
function normHurdle(h){return {id:h.id||uid(),text:h.text||"",kind:HURDLE_KINDS[h.kind]?h.kind:"other",
  raisedOn:h.raisedOn||todayStr(),owner:h.owner||"",resolvedOn:h.resolvedOn||"",resolution:h.resolution||"",
  syncId:h.syncId||"",clearedSyncId:h.clearedSyncId||""};}
function normPromise(p){return {id:p.id||uid(),eta:p.eta||"",givenOn:p.givenOn||todayStr(),note:p.note||"",syncId:p.syncId||""};}
function normRecap(r){const A=x=>Array.isArray(x)?x:[];
  return {status:A(r.status),etas:A(r.etas),hRaised:A(r.hRaised),hCleared:A(r.hCleared),closed:A(r.closed),added:A(r.added)};}
function normUpdate(u){return {id:u.id||uid(),ts:u.ts||Date.now(),text:u.text||"",syncId:u.syncId||"",by:u.by||""};}
function normAction(a){return {id:a.id||uid(),text:a.text||"",owner:a.owner||"",due:a.due||"",done:!!a.done,
  resolution:a.resolution||"",fromSyncId:a.fromSyncId||"",
  /* whether this keeps surfacing in the team's syncs until closed. Defaults ON —
     an older file has no flag and its actions should still carry — but a minor
     action from a call can be muted so the queue doesn't fill with noise. */
  carry:a.carry!==false};}
function normPoint(p){return {id:p.id||uid(),text:p.text||"",by:p.by||""};}
/* Subtasks: a flat checklist inside ONE ticket. Lets one "decommission system X"
   ticket hold its phases (analyse → migrate → decommission) instead of forcing a
   separate ticket per phase. Deliberately flat — the real cases are 2–4 steps. */
function normSubtask(x){return {id:x.id||uid(),title:x.title||"",done:!!x.done,doneOn:x.doneOn||"",note:x.note||"",owner:x.owner||""};}
/* Agenda: a point to raise in an UPCOMING sync for a team — added any time (e.g.
   the morning before an afternoon call), optionally tied to a ticket. */
function normAgenda(a){return {id:a.id||uid(),team:a.team||"portal",text:a.text||"",ticketId:a.ticketId||"",
  done:!!a.done,doneOn:a.doneOn||"",createdAt:a.createdAt||Date.now()};}
function normTicket(t){
  const st=MY_STATUS[t.myStatus]?t.myStatus:"new";
  return {id:t.id||uid(),ticketId:t.ticketId||"",source:t.source||"JIRA",team:t.team||"portal",
    title:t.title||"",description:t.description||"",
    /* dedupe on the way in — a hand-edited or merged file shouldn't double-count
       a tag in the skill evidence, or list the same person twice */
    tags:[...new Set(t.tags||[])],priority:PRIORITIES.includes(t.priority)?t.priority:"P3",
    myStatus:st,theirStatus:t.theirStatus||"",
    assignees:[...new Set(t.assignees||[])],
    epicId:t.epicId||"",
    /* Dependencies are stored ONE way only — "what am I waiting on". The inverse
       ("what am I holding up") is derived, so the two can never drift apart. */
    blockedBy:[...new Set(t.blockedBy||[])],
    subtasks:(t.subtasks||[]).map(normSubtask),
    gates:normGates(t.gates),evidence:t.evidence||"",statusChangedOn:t.statusChangedOn||"",
    raisedDate:t.raisedDate||"",startedDate:t.startedDate||"",dueDate:t.dueDate||"",closedDate:t.closedDate||"",
    promises:(t.promises||[]).map(normPromise),
    estHours:t.estHours||"",actHours:t.actHours||"",
    objects:(t.objects||[]).map(o=>({id:o.id||uid(),name:o.name||"",note:o.note||""})),
    hurdles:(t.hurdles||[]).map(normHurdle),
    contactIds:[...new Set(t.contactIds||[])],
    updates:(t.updates||[]).map(normUpdate),
    resolution:t.resolution?{symptom:t.resolution.symptom||"",cause:t.resolution.cause||"",
      steps:t.resolution.steps||"",timeTaken:t.resolution.timeTaken||"",notes:t.resolution.notes||""}:null,
    bossRelevant:!!t.bossRelevant,bossNote:t.bossNote||"",
    createdAt:t.createdAt||Date.now(),updatedAt:t.updatedAt||Date.now()};
}
/* vendor effort subsystem: contracted capacity (per quarter), monthly actuals per
   demand (each approved separately), forward forecast (per quarter), and the
   production/patch approval log */
function normCapacity(c){return {id:c.id||uid(),team:c.team||"",quarter:c.quarter||curQuarter(),hours:num(c.hours),note:c.note||""};}
function normEffort(e){return {id:e.id||uid(),team:e.team||"",ticketId:e.ticketId||"",month:e.month||curMonth(),
  hours:num(e.hours),approved:!!e.approved,approvedOn:e.approvedOn||"",note:e.note||""};}
function normForecast(f){return {id:f.id||uid(),team:f.team||"",quarter:f.quarter||curQuarter(),hours:num(f.hours),note:f.note||"",updatedOn:f.updatedOn||todayStr()};}
function normApproval(a){return {id:a.id||uid(),team:a.team||"",kind:APPROVAL_KINDS[a.kind]?a.kind:"prod",
  ticketId:a.ticketId||"",title:a.title||"",requestedOn:a.requestedOn||todayStr(),
  status:["pending","approved","rejected"].includes(a.status)?a.status:"pending",decidedOn:a.decidedOn||"",
  via:a.via||"email",note:a.note||"",createdAt:a.createdAt||Date.now()};}
function normEvidence(e){return {id:e.id||uid(),kind:EV_KINDS[e.kind]?e.kind:"observed",
  text:e.text||"",on:e.on||"",source:e.source||""};}
function normIncStep(s){return {id:s.id||uid(),date:s.date||"",who:s.who||"",what:s.what||""};}
function normIncident(x){return {id:x.id||uid(),date:x.date||todayStr(),title:x.title||"",
  team:x.team||"",ticketIds:[...new Set(x.ticketIds||[])],
  kinds:[...new Set((x.kinds||[]).filter(k=>FAIL_KINDS[k]))],
  severity:INC_SEV[x.severity]?x.severity:"medium",
  status:INC_STATUS[x.status]?x.status:"open",
  /* what happened vs what I take from it — kept apart on purpose. The first is
     evidence; the second is a conclusion, and mixing them hands the vendor
     something to argue with instead of a dated fact. */
  narrative:x.narrative||"",inference:x.inference||"",
  costDays:num(x.costDays),etasBurned:num(x.etasBurned),
  escalated:!!x.escalated,customerVisible:!!x.customerVisible,
  evidence:(x.evidence||[]).map(normEvidence),
  timeline:(x.timeline||[]).map(normIncStep),
  raisedOn:x.raisedOn||"",vendorResponse:x.vendorResponse||"",
  createdAt:x.createdAt||Date.now(),updatedAt:x.updatedAt||Date.now()};}
function normRisk(r){return {id:r.id||uid(),title:r.title||"",detail:r.detail||"",
  severity:RISK_SEV[r.severity]?r.severity:"medium",
  status:RISK_STATUS[r.status]?r.status:"open",
  owner:r.owner||"",team:r.team||"",
  raisedOn:r.raisedOn||todayStr(),reviewOn:r.reviewOn||"",closedOn:r.closedOn||"",
  mitigation:r.mitigation||"",
  ticketIds:[...new Set(r.ticketIds||[])],epicIds:[...new Set(r.epicIds||[])],
  createdAt:r.createdAt||Date.now(),updatedAt:r.updatedAt||Date.now()};}
function normMeeting(m){return {id:m.id||uid(),date:m.date||todayStr(),
  kind:MEETING_KINDS[m.kind]?m.kind:"general",title:m.title||"",attendees:m.attendees||"",
  team:m.team||"",epicId:m.epicId||"",personIds:[...new Set(m.personIds||[])],ticketIds:[...new Set(m.ticketIds||[])],
  points:(m.points||[]).map(normPoint),actions:(m.actions||[]).map(normAction),notes:m.notes||"",
  createdAt:m.createdAt||Date.now(),updatedAt:m.updatedAt||Date.now()};}
function normSync(s){return {id:s.id||uid(),date:s.date||todayStr(),team:s.team||"portal",
  /* the call as an instrument: when it started and ended, what the team's open tickets
     looked like at the start (dropped at close), and what changed — kept for next time */
  startedAt:+s.startedAt||0,closedAt:+s.closedAt||0,
  baseline:(s.baseline&&typeof s.baseline==="object"&&s.baseline.t)?s.baseline:null,
  recap:(s.recap&&typeof s.recap==="object")?normRecap(s.recap):null,
  title:s.title||"",attendees:s.attendees||"",notes:s.notes||"",
  covered:(s.covered||[]).slice(),
  points:(s.points||[]).map(normPoint),
  actions:(s.actions||[]).map(normAction),
  closed:!!s.closed,createdAt:s.createdAt||Date.now(),updatedAt:s.updatedAt||Date.now()};}
/* A roll-call lane. "" for closed/added means THEY DIDN'T SAY; 0 means they said
   none. The balance check stays silent unless both were actually stated, so the two
   must never collapse into each other. */
function optNum(v){const s=String(v==null?"":v).trim();
  if(s==="")return "";const n=Math.max(0,Math.round(num(s)));return Number.isFinite(n)?String(n):"";}
function normRollLane(l){
  l=l||{};const seen=new Set(),counts=[];
  (l.counts||[]).forEach(c=>{const st=String(c&&c.status||"").trim();
    if(!st||seen.has(st.toLowerCase()))return;
    seen.add(st.toLowerCase());
    counts.push({status:st,n:Math.max(0,Math.round(num(c.n)))});});
  /* what the incidents actually were, one line each — the count can stay the same
     while the incidents change — and what became of last call's lines */
  const items=(l.items||[]).filter(x=>x&&String(x.text||"").trim())
    .map(x=>({id:x.id||uid(),text:String(x.text).trim(),from:x.from||""}));
  const followups={};
  if(l.followups&&typeof l.followups==="object"&&!Array.isArray(l.followups))
    Object.entries(l.followups).forEach(([k,v])=>{if(v&&["still","gone","ask"].includes(v.state))followups[k]={state:v.state,answer:String(v.answer||"")};});
  return {counts,closed:optNum(l.closed),added:optNum(l.added),items,followups};
}
function normRollcall(r){return {id:r.id||uid(),team:r.team||"portal",date:r.date||todayStr(),
  syncId:r.syncId||"",source:ROLL_SOURCES[r.source]?r.source:"call",
  /* an untouched snapshot is a draft, never a data point — see rollRecorded() */
  recorded:!!r.recorded,
  demands:normRollLane(r.demands),incidents:normRollLane(r.incidents),
  note:r.note||"",createdAt:r.createdAt||Date.now(),updatedAt:r.updatedAt||Date.now()};}
function normMention(m){return {id:m.id||uid(),team:m.team||"portal",
  title:m.title||"",area:m.area||"",ref:m.ref||"",
  mentionedOn:m.mentionedOn||todayStr(),syncId:m.syncId||"",
  status:MENTION_STATUS[m.status]?m.status:"open",closedOn:m.closedOn||"",
  /* the three fields that make this knowledge rather than a diary entry */
  what:m.what||"",action:m.action||"",prevent:m.prevent||"",
  recurring:!!m.recurring,tags:[...new Set(m.tags||[])],
  ticketId:m.ticketId||"",incidentId:m.incidentId||"",
  createdAt:m.createdAt||Date.now(),updatedAt:m.updatedAt||Date.now()};}
function migrate(d){
  d.version=DATA_VERSION;
  d.settings=d.settings||{};
  const S=d.settings;
  S.teams=(S.teams&&S.teams.length)?S.teams.map(t=>({id:t.id,name:t.name||t.id,mode:t.mode==="observed"?"observed":"managed",note:t.note||"",outsourced:!!t.outsourced,vendorName:t.vendorName||""})):JSON.parse(JSON.stringify(DEF_TEAMS));
  S.tags=(S.tags&&S.tags.length)?S.tags.slice():[...DEF_TAGS];
  S.sources=(S.sources&&S.sources.length)?S.sources.slice():[...DEF_SOURCES];
  S.encryption=!!S.encryption;
  S.autosave=S.autosave!==false;
  S.staleDays=typeof S.staleDays==="number"?S.staleDays:7;
  S.syncDays=(S.syncDays&&typeof S.syncDays==="object")?S.syncDays:{portal:[2,4],pnc:[]};
  /* suggestion keys he has waved away, so the same nudge doesn't return forever */
  S.dismissedSuggestions=Array.isArray(S.dismissedSuggestions)?S.dismissedSuggestions:[];
  S.lastBriefOn=S.lastBriefOn||"";
  S.stallDays=typeof S.stallDays==="number"?S.stallDays:14;
  /* their status vocabulary, per team and per lane. Kept even for a team that has
     since been removed — it costs nothing to keep and is tedious to retype. */
  S.rollStatuses=(S.rollStatuses&&typeof S.rollStatuses==="object"&&!Array.isArray(S.rollStatuses))?S.rollStatuses:{};
  S.teams.forEach(tm=>{const cur=S.rollStatuses[tm.id]||{};
    S.rollStatuses[tm.id]={
      demands:(Array.isArray(cur.demands)&&cur.demands.length)?cur.demands.map(String):[...DEF_ROLL_STATUSES.demands],
      incidents:(Array.isArray(cur.incidents)&&cur.incidents.length)?cur.incidents.map(String):[...DEF_ROLL_STATUSES.incidents]};});
  S.gateTemplates=(S.gateTemplates&&S.gateTemplates.length)
    ?S.gateTemplates.map(g=>({id:g.id||uid(),name:g.name||"",steps:(g.steps||[]).map(String).filter(Boolean)}))
    :JSON.parse(JSON.stringify(DEF_GATE_TEMPLATES));
  d.tickets=(d.tickets||[]).map(normTicket);
  d.people=(d.people||[]).map(normPerson);
  d.contacts=(d.contacts||[]).map(normContact);
  d.syncs=(d.syncs||[]).map(normSync);
  d.epics=(d.epics||[]).map(normEpic);
  d.patterns=(d.patterns||[]).map(normPattern);
  d.decisions=(d.decisions||[]).map(normDecision);
  d.agenda=(d.agenda||[]).map(normAgenda);
  d.meetings=(d.meetings||[]).map(normMeeting);
  d.capacity=(d.capacity||[]).map(normCapacity);
  d.efforts=(d.efforts||[]).map(normEffort);
  d.forecasts=(d.forecasts||[]).map(normForecast);
  d.approvals=(d.approvals||[]).map(normApproval);
  d.risks=(d.risks||[]).map(normRisk);
  d.incidents=(d.incidents||[]).map(normIncident);
  d.rollcalls=(d.rollcalls||[]).map(normRollcall);
  d.mentions=(d.mentions||[]).map(normMention);
  purgeDeadLinks(d);
  return d;
}
/* Every cross-record link, cleaned in one place — run by migrate on load AND after
   any delete. Deletes used to clean only their most obvious links, so a pattern kept
   counting a deleted sighting, a meeting kept a removed person, until the next reload.
   Records are never dropped for a dead link (a decision outlives what it pointed at);
   only the link is cleared. The one exception is an untouched roll-call draft whose
   sync is gone or closed: it can never be edited again and was never a data point. */
function purgeDeadLinks(d){
  const eids=new Set(d.epics.map(e=>e.id));
  d.tickets.forEach(t=>{if(t.epicId&&!eids.has(t.epicId))t.epicId="";});
  const tids=new Set(d.tickets.map(t=>t.id)),cids=new Set(d.contacts.map(c=>c.id));
  d.patterns.forEach(p=>{p.ticketIds=p.ticketIds.filter(x=>tids.has(x));p.contactIds=p.contactIds.filter(x=>cids.has(x));});
  d.tickets.forEach(t=>{t.contactIds=t.contactIds.filter(x=>cids.has(x));
    /* drop dead blockers and any self-reference a hand-edit could introduce */
    t.blockedBy=t.blockedBy.filter(x=>tids.has(x)&&x!==t.id);});
  /* a decision outlives what it pointed at — keep the record, clear the dead link */
  d.decisions.forEach(x=>{if(x.ticketId&&!tids.has(x.ticketId))x.ticketId="";
    if(x.epicId&&!eids.has(x.epicId))x.epicId="";});
  d.agenda.forEach(a=>{if(a.ticketId&&!tids.has(a.ticketId))a.ticketId="";});
  const mids=new Set(d.meetings.map(m=>m.id)),pids=new Set(d.people.map(x=>x.id));
  d.meetings.forEach(m=>{if(m.epicId&&!eids.has(m.epicId))m.epicId="";
    m.personIds=m.personIds.filter(x=>pids.has(x));m.ticketIds=m.ticketIds.filter(x=>tids.has(x));});
  d.decisions.forEach(x=>{if(x.meetingId&&!mids.has(x.meetingId))x.meetingId="";});
  d.efforts.forEach(e=>{if(e.ticketId&&!tids.has(e.ticketId))e.ticketId="";});
  d.risks.forEach(r=>{r.ticketIds=r.ticketIds.filter(x=>tids.has(x));r.epicIds=r.epicIds.filter(x=>eids.has(x));});
  /* an incident is a historical record — it outlives the demand it happened on */
  d.incidents.forEach(x=>{x.ticketIds=x.ticketIds.filter(t=>tids.has(t));});
  d.approvals.forEach(a=>{if(a.ticketId&&!tids.has(a.ticketId))a.ticketId="";});
  /* a roll-call and an incident note both outlive the call that produced them —
     keep the record, clear the dead link */
  const sids=new Set(d.syncs.map(x=>x.id)),iids=new Set(d.incidents.map(x=>x.id));
  const openSids=new Set(d.syncs.filter(x=>!x.closed).map(x=>x.id));
  /* a draft whose numbers were never confirmed goes — unless it holds what the incidents
     were (or what became of last call's), which is kept even though it stays out of the trend */
  d.rollcalls=d.rollcalls.filter(r=>r.recorded||(r.syncId&&openSids.has(r.syncId))
    ||r.incidents.items.length||Object.keys(r.incidents.followups).length);
  d.rollcalls.forEach(r=>{if(r.syncId&&!sids.has(r.syncId))r.syncId="";});
  d.mentions.forEach(m=>{if(m.syncId&&!sids.has(m.syncId))m.syncId="";
    if(m.ticketId&&!tids.has(m.ticketId))m.ticketId="";
    if(m.incidentId&&!iids.has(m.incidentId))m.incidentId="";});
  /* a removed person comes off every ticket they were on; an observation keeps its
     text but loses a link to a ticket that no longer exists */
  d.tickets.forEach(t=>{t.assignees=t.assignees.filter(x=>pids.has(x));});
  d.people.forEach(p=>p.observations.forEach(o=>{if(o.ticketId&&!tids.has(o.ticketId))o.ticketId="";}));
  d.syncs.forEach(s=>{s.covered=s.covered.filter(c=>tids.has(c.ticketId));});
  d.decisions.forEach(x=>{if(x.syncId&&!sids.has(x.syncId))x.syncId="";});
}

/* ---------- file open / save ---------- */
/* Accept only a Team Desk file, judged on the RAW parse. The old check ran after
   migrate() — which fills in every missing array — so ANY JSON passed: a Demand Desk
   file, even a package.json, opened as an empty Team Desk and became the save
   target, and the next auto-save wrote Team Desk data over it. Every Team Desk file
   since Phase 1 carries both of these arrays. */
/* The data carries the version of Team Desk that wrote it. Records are rebuilt field by
   field on load, so an OLDER copy of the app would silently drop whatever it doesn't know
   about — and save it back that way. So an older copy refuses newer data instead. */
const DATA_VERSION=3;
let blockedNewer=0;
function newerThanMe(p){return !!p&&typeof p==="object"&&+p.version>DATA_VERSION;}
function warnNewer(p,what){
  toast(what+" was saved by a newer Team Desk (data v"+(+p.version)+"); this copy reads up to v"+DATA_VERSION+
    ". Nothing was opened or changed — use the newer TeamDesk.html.",true);}
function looksLikeTeamDesk(p){return !!p&&typeof p==="object"&&!Array.isArray(p)&&Array.isArray(p.tickets)&&Array.isArray(p.people);}
async function loadFromText(txt,name){
  let parsed;try{parsed=JSON.parse(txt);}catch(e){toast("Not valid JSON — nothing was changed",true);return false;}
  if(parsed&&parsed._encrypted){
    /* the envelope names its app; decrypting another tool's file with a shared
       password must not turn it into an empty Team Desk */
    if(parsed.app&&parsed.app!=="team-desk"){toast("That's an encrypted "+parsed.app+" file, not Team Desk data — nothing was changed",true);return false;}
    while(true){const pw=await promptPassword("🔒 "+(name||"File")+" is encrypted — enter its password");
      if(pw===null)return false;
      let raw;try{raw=await decryptEnvelope(parsed,pw);}catch(e){toast("Wrong password — try again",true);continue;}
      if(!looksLikeTeamDesk(raw)){toast("That file isn't Team Desk data — nothing was changed",true);return false;}
      if(newerThanMe(raw)){warnNewer(raw,name||"That file");return false;}
      state=migrate(raw);masterPassword=pw;break;}
  }else{
    if(!looksLikeTeamDesk(parsed)){toast("That isn't a Team Desk data file — nothing was changed",true);return false;}
    if(newerThanMe(parsed)){warnNewer(parsed,name||"That file");return false;}
    state=migrate(parsed);masterPassword=null;
  }
  /* whatever was locked is superseded by the file he chose to open */
  pendingEncrypted=null;blockedNewer=0;hadContent=false;noteContent();
  return true;
}
function resetSelection(){
  activeId=activeSyncId=activeMeetingId=activePersonId=activeEpicId=activePatternId=activeContactId=activeRiskId=activeIncidentId=activeMentionId=null;
  syncSelectReset();
}
async function openFile(){if(!supportsFS)return importViaInput();
  try{const[h]=await window.showOpenFilePicker({types:[{description:"Team Desk data",accept:{"application/json":[".json"]}}]});
    /* opening replaces what is on screen — keep unsaved edits recoverable */
    if(dirty)await snapshotNow();
    const f=await h.getFile();if(!await loadFromText(await f.text(),h.name))return;
    fileHandle=h;await recordFileSig();diskConflict=false;dirty=false;setFileLabel(h.name);rememberHandle();resetSelection();
    closeStartupLock();backupLocal();renderApp();toast("Opened "+h.name);
  }catch(e){if(e.name!=="AbortError")toast("Couldn't open: "+e.message,true);}}
async function saveGuardOk(action){
  if(pendingEncrypted){toast("Unlock Team Desk first — nothing was saved.",true);return false;}
  if(!isValidState(state)){toast("Save blocked — data looks corrupted; your file was NOT overwritten.",true);return false;}
  if(hadContent&&contentCount()===0){return askOk("You're about to "+action+" an empty dataset — every ticket, person, epic and sync record is empty right now. That's unusual, and may be a mistake.",{title:"Save an empty file?",ok:"Save anyway",danger:true});}
  return true;
}
async function saveFile(){
  const was=flushEdits();
  try{await saveFileInner();}finally{refocus(was);}
}
async function saveFileInner(){
  if(!supportsFS)return exportDownload();
  if(!await saveGuardOk("save"))return;
  try{
    /* Ctrl+S with a remembered file reconnects to it — it used to open Save As,
       which invites saving a second copy somewhere else by accident */
    if(!fileHandle&&savedHandle)await reconnectFile(true);
    if(diskConflict){openConflictModal();return;}
    if(!fileHandle){fileHandle=await window.showSaveFilePicker({suggestedName:"team-desk-data.json",types:[{description:"Team Desk data",accept:{"application/json":[".json"]}}]});fileSig=null;}
    if(!await writeFile())return;
    lastSaveAuto=false;setFileLabel(fileHandle.name);rememberHandle();renderSaveState();maybeSnapshot();toast("Saved → "+fileHandle.name+(isEncrypted()?" 🔒":""));
  }catch(e){if(e.name!=="AbortError")toast("Save failed: "+e.message,true);}}
function setFileLabel(n){const el=document.getElementById("fileLabel");if(el)el.textContent=n?("— "+n):"";}
async function exportDownload(){if(!await saveGuardOk("download"))return;
  const b=new Blob([await serializeData()],{type:"application/json"});const a=document.createElement("a");
  a.href=URL.createObjectURL(b);a.download="team-desk-data.json";a.click();URL.revokeObjectURL(a.href);
  /* a downloaded COPY is not a save when there's a connected file — clearing dirty
     here used to leave the real file stale and silence the close warning */
  if(!supportsFS){dirty=false;renderSaveState();}
  maybeSnapshot();toast("Downloaded a copy"+(isEncrypted()?" 🔒":""));}
function importViaInput(){const i=document.createElement("input");i.type="file";i.accept=".json,application/json";
  i.onchange=()=>{const f=i.files[0];if(!f)return;const r=new FileReader();
    r.onload=async()=>{try{if(dirty)await snapshotNow();if(!await loadFromText(r.result,f.name))return;dirty=false;resetSelection();closeStartupLock();backupLocal();renderApp();toast("Imported "+f.name);}catch(e){toast("Bad file: "+e.message,true);}};
    r.readAsText(f);};i.click();}

function promptPassword(title,confirmIt){
  return new Promise(resolve=>{
    const root=document.getElementById("modalRoot");
    root.innerHTML=`<div class="modal-bg" style="z-index:210"><div class="modal" style="width:400px"><h2>${esc(title)}</h2>
      <div class="field"><label>Password</label><input type="password" id="pw1" autocomplete="off"></div>
      ${confirmIt?`<div class="field"><label>Confirm password</label><input type="password" id="pw2" autocomplete="off"></div>`:""}
      <div id="pw-err" style="color:var(--red);font-size:12px;min-height:14px"></div>
      <div class="modal-foot"><button id="pw-cancel" class="ghost">Cancel</button><button id="pw-ok" class="primary">OK</button></div></div></div>`;
    const p1=root.querySelector("#pw1");p1.focus();
    const done=v=>{root.innerHTML="";resolve(v);};
    const submit=()=>{const v=p1.value;
      if(confirmIt){const v2=root.querySelector("#pw2").value;
        if(v.length<4){root.querySelector("#pw-err").textContent="Use at least 4 characters.";return;}
        if(v!==v2){root.querySelector("#pw-err").textContent="Passwords don't match.";return;}}
      else if(!v){return;}
      done(v);};
    root.querySelector("#pw-ok").onclick=submit;
    root.querySelector("#pw-cancel").onclick=()=>done(null);
    root.querySelectorAll("input").forEach(inp=>inp.onkeydown=e=>{if(e.key==="Enter")submit();if(e.key==="Escape")done(null);});
  });
}

/* ---------- small helpers ---------- */
function esc(s){return(s==null?"":String(s)).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));}
/* cut to length BEFORE escaping. Slicing escaped text could split an entity, so a
   "P&C IT" label cut at the wrong place rendered as a visible "&am". */
function clip(s,n){s=String(s==null?"":s);return esc(s.length>n?s.slice(0,n-1)+"…":s);}
const URL_RE=/(https?:\/\/[^\s<>"')\]]+)/g;
function linkify(raw){return String(raw||"").split(URL_RE).map((p,i)=>i%2?`<a href="${esc(p)}" target="_blank" rel="noopener">${esc(p)}</a>`:esc(p)).join("");}
function linkChips(text){const m=String(text||"").match(URL_RE);if(!m)return"";const u=[...new Set(m)];
  return `<div class="chiprow" style="margin-top:6px">${u.map(x=>`<a class="chip" href="${esc(x)}" target="_blank" rel="noopener" style="text-decoration:none">🔗 ${esc(x.length>62?x.slice(0,59)+"…":x)}</a>`).join("")}</div>`;}
function toast(m,err){const t=document.getElementById("toast");t.textContent=m;t.className="toast show"+(err?" err":"");clearTimeout(toast._t);toast._t=setTimeout(()=>t.className="toast",2600);}
function daysUntil(d){if(!d)return null;return Math.round((new Date(d+"T00:00:00")-new Date(todayStr()+"T00:00:00"))/86400000);}
function daysSince(ts){if(!ts)return null;return Math.floor((Date.now()-ts)/86400000);}
/* both halves local — mixing a UTC date with a local time reads as an off-by-one */
function fmtTs(ts){const d=new Date(ts);return fmtDate(dstr(d))+" "+d.toTimeString().slice(0,5);}
function dueClass(d,st){if(!d||st==="done")return"";const n=daysUntil(d);if(n===null)return"";if(n<0)return"over";if(n<=3)return"soon";return"";}

function teamOf(id){return state.settings.teams.find(t=>t.id===id)||{id:id,name:id||"—",mode:"managed"};}
function teamCls(id){return "tm-"+(id||"portal");}
function teamPill(id){const t=teamOf(id);return `<span class="teampill ${teamCls(id)}">${esc(t.name)}</span>`;}
function teamColor(id){return id==="pnc"?"var(--team-pnc)":"var(--team-portal)";}
/* nth team beyond the two seeded ones falls back to muted ink rather than an
   invented hue — a generated 3rd colour would not survive the CVD checks */
function teamChartColor(id){const i=state.settings.teams.findIndex(t=>t.id===id);
  return i===0?"var(--team-portal)":i===1?"var(--team-pnc)":"var(--muted)";}
function activeTicket(){return state.tickets.find(t=>t.id===activeId);}
function activeSync(){return state.syncs.find(s=>s.id===activeSyncId);}
function ticketByRef(id){return state.tickets.find(t=>t.id===id);}
function personById(id){return state.people.find(p=>p.id===id);}
function personName(id){const p=personById(id);return p?p.name:"—";}
function ticketLabel(t){return (t.ticketId?t.ticketId+" · ":"")+(t.title||"(untitled)");}
function isOpen(t){return OPEN_STATUSES.includes(t.myStatus);}
function openHurdles(t){return t.hurdles.filter(h=>!h.resolvedOn);}
function lastUpdateTs(t){return t.updates.length?Math.max(...t.updates.map(u=>u.ts)):(t.createdAt||0);}
/* The ledger in the order the dates were GIVEN. Insertion order breaks the moment an
   older ETA is back-filled ("they also promised the 10th, back in June"), and then
   "latest" and the slip count both read the wrong entry. Sort is stable, so
   same-day entries keep the order they were logged in. */
function promisesInOrder(t){return t.promises.slice().sort((a,b)=>a.givenOn<b.givenOn?-1:a.givenOn>b.givenOn?1:0);}
function latestPromise(t){const ps=promisesInOrder(t);return ps.length?ps[ps.length-1]:null;}
/* A slip is an ETA pushed LATER than the one before it. Pulling a date in, or
   re-confirming the same date, is not a slip — counting every revision overstated
   the ledger, and the performance log hands that number to his boss. */
function slipCount(t){const ps=promisesInOrder(t);let n=0;
  for(let i=1;i<ps.length;i++){const a=ps[i-1].eta,b=ps[i].eta;if(a&&b&&b>a)n++;}
  return n;}
function promiseMissed(t){const p=latestPromise(t);if(!p||!p.eta||t.myStatus==="done")return false;return daysUntil(p.eta)<0;}
/* committed dates that have failed: every slip, plus the current one if it has
   already passed with the work still open — a miss nobody has re-logged yet, which
   otherwise counted as "first ETA held" */
function brokenETAs(t){return slipCount(t)+(promiseMissed(t)?1:0);}
/* Closed means done AND dated. A reopened ticket used to keep its closedDate, so it
   stayed in the brief's "Closed this period", in throughput, and had a cycle time. */
function isClosed(t){return t.myStatus==="done"&&!!t.closedDate;}
/* ONE path for status changes, so statusChangedOn (which feeds the no-movement
   signal) can never be skipped by one of the several places status is set */
function setStatus(t,v){
  if(v===t.myStatus)return;
  if(v==="done"&&!t.closedDate)t.closedDate=todayStr();
  if(t.myStatus==="done"&&v!=="done")t.closedDate="";   /* reopened — no longer closed */
  if(v!=="new"&&!t.startedDate)t.startedDate=todayStr();
  t.myStatus=v;t.statusChangedOn=todayStr();
}
/* ---------- delivery gates ---------- */
function gateProg(t){if(!t.gates)return null;
  return {done:t.gates.steps.filter(s=>s.done).length,total:t.gates.steps.length};}
function gateNext(t){return t.gates?t.gates.steps.find(s=>!s.done):null;}
/* ---------- movement: did ANYTHING factual change, vs merely "we talked" ----------
   Quiet = no update text. Stalled = no update, no status change, no gate passed,
   no hurdle activity, no new ETA. Stalled is the sharper question. */
function lastMovementTs(t){
  const dts=x=>x?new Date(x+"T12:00:00").getTime():0;
  let ts=lastUpdateTs(t);
  ts=Math.max(ts,dts(t.statusChangedOn));
  if(t.gates)t.gates.steps.forEach(s=>{ts=Math.max(ts,dts(s.doneOn));});
  t.subtasks.forEach(x=>{ts=Math.max(ts,dts(x.doneOn));});
  t.hurdles.forEach(h=>{ts=Math.max(ts,dts(h.raisedOn),dts(h.resolvedOn));});
  t.promises.forEach(pr=>{ts=Math.max(ts,dts(pr.givenOn));});
  return ts;
}
function isStalled(t){if(!isOpen(t))return false;
  const d=daysSince(lastMovementTs(t));return d!==null&&d>=(state.settings.stallDays||14);}
/* ---------- talking points ---------- */
function openTPs(p){return p.talkingPoints.filter(x=>!x.done);}
function tpsForTeam(team){return state.people.filter(p=>p.team===team)
  .map(p=>({p,tps:openTPs(p)})).filter(x=>x.tps.length);}
/* ---------- subtasks ---------- */
function subProg(t){if(!t.subtasks.length)return null;
  return {done:t.subtasks.filter(x=>x.done).length,total:t.subtasks.length};}
function subNext(t){return t.subtasks.find(x=>!x.done)||null;}
/* ---------- cross-ticket dependencies ----------
   The seam between his two teams is where work actually stalls: a Portal ticket
   waiting on a P&C deliverable used to live only as free text in an update. */
function blockersOf(t){return (t.blockedBy||[]).map(ticketByRef).filter(Boolean);}
function openBlockersOf(t){return blockersOf(t).filter(isOpen);}
function blockingList(id){return state.tickets.filter(t=>(t.blockedBy||[]).includes(id));}
function openBlockingList(id){return blockingList(id).filter(isOpen);}
/* every blocker finished but this is still open — the moment to say "you can start now" */
function nowUnblocked(t){return isOpen(t)&&(t.blockedBy||[]).length>0&&openBlockersOf(t).length===0;}
function crossTeamBlockers(t){return openBlockersOf(t).filter(b=>b.team!==t.team);}
/* walking the chain stops A→B→A ever being created; also caps runaway depth */
function wouldCycle(ticketId,candidateBlockerId){
  if(ticketId===candidateBlockerId)return true;
  const seen=new Set();const walk=id=>{
    if(id===ticketId)return true;
    if(seen.has(id))return false;seen.add(id);
    const t=ticketByRef(id);if(!t)return false;
    return (t.blockedBy||[]).some(walk);};
  return walk(candidateBlockerId);
}
/* ---------- risk register ---------- */
function openRisks(){return state.risks.filter(r=>r.status!=="closed");}
function liveRisks(){return state.risks.filter(r=>r.status==="open"||r.status==="mitigating");}
function riskNeedsReview(r){return r.status!=="closed"&&r.reviewOn&&daysUntil(r.reviewOn)<=0;}
function risksForEpic(id){return state.risks.filter(r=>r.epicIds.includes(id));}
function risksForTicket(id){return state.risks.filter(r=>r.ticketIds.includes(id));}
function sevRank(r){return r.severity==="high"?0:r.severity==="medium"?1:2;}
/* Derived risk candidates: a hurdle KIND that keeps recurring across tickets isn't a
   ticket problem any more, it's a systemic one. Same accept/dismiss contract as the
   observation suggestions, so a waved-away nudge stays away. */
function suggestRisks(){
  const dis=new Set(state.settings.dismissedSuggestions||[]);
  const byKind={};
  state.tickets.forEach(t=>t.hurdles.forEach(h=>{
    const end=h.resolvedOn||todayStr();
    const days=Math.max(0,Math.round((new Date(end+"T00:00:00")-new Date(h.raisedOn+"T00:00:00"))/86400000));
    const k=h.kind;(byKind[k]=byKind[k]||{n:0,days:0,tickets:new Set()});
    byKind[k].n++;byKind[k].days+=days;byKind[k].tickets.add(t.id);}));
  const out=[];
  Object.entries(byKind).forEach(([k,v])=>{
    /* What makes it systemic is the same KIND of blocker hitting SEVERAL tickets for
       real time — not how many times it was logged. An early version gated on
       occurrence count and stayed silent on 46 days lost across two tickets. */
    if(v.tickets.size<2||v.days<25)return;
    const key="risk:"+k+":"+v.tickets.size;if(dis.has(key))return;
    const label=HURDLE_KINDS[k].label;
    /* already covered? either the wording names this kind, or a live risk is already
       attached to most of the same tickets */
    if(liveRisks().some(r=>(r.title+" "+r.detail).toLowerCase().includes(label.toLowerCase())))return;
    if(liveRisks().some(r=>{const ov=[...v.tickets].filter(id=>r.ticketIds.includes(id)).length;
      return ov>=Math.ceil(v.tickets.size/2);}))return;
    out.push({key,kind:k,
      title:label+" delays are a recurring pattern",
      detail:label+" hurdles have cost roughly "+v.days+" days across "+v.tickets.size+" tickets ("+v.n+" occurrences). This is no longer a one-off.",
      ticketIds:[...v.tickets],
      why:v.days+" days lost across "+v.tickets.size+" tickets"});
  });
  return out.sort((a,b)=>b.ticketIds.length-a.ticketIds.length);
}
/* ---------- performance log ---------- */
function activeIncident(){return state.incidents.find(x=>x.id===activeIncidentId);}
function incidentsFor(team){return state.incidents.filter(x=>!team||x.team===team);}
function incSevRank(x){return x.severity==="high"?0:x.severity==="medium"?1:2;}
/* Evidence the app can cite for itself. He shouldn't retype "they logged effort on
   the 20th and 22nd" — the effort log already knows, and a quoted record is harder
   to dispute than a recollection. */
function derivedEvidence(inc){
  const out=[];
  inc.ticketIds.map(ticketByRef).filter(Boolean).forEach(t=>{
    const id=t.ticketId||"demand";
    const ps=promisesInOrder(t);
    if(ps.length)out.push({kind:"derived",on:ps[ps.length-1].givenOn,
      source:id+" · commitment ledger",
      text:ps.length+" ETA"+(ps.length===1?"":"s")+" given — "+
        ps.map(p=>fmtDate(p.eta)+" (told "+fmtDate(p.givenOn)+")").join(" → ")+
        (slipCount(t)?"; pushed back "+slipCount(t)+" time"+(slipCount(t)===1?"":"s"):"")+
        (promiseMissed(t)?"; the current date has passed with the work still open":"")});
    const es=state.efforts.filter(e=>e.ticketId===t.id);
    if(es.length)out.push({kind:"derived",on:"",source:id+" · effort log",
      text:sumHours(es)+"h logged across "+[...new Set(es.map(e=>monthLabel(e.month)))].join(", ")+
        (t.estHours?", against a "+t.estHours+"h estimate":"")});
    t.hurdles.forEach(h=>{
      const end=h.resolvedOn||todayStr();
      const days=Math.max(0,Math.round((new Date(end+"T00:00:00")-new Date(h.raisedOn+"T00:00:00"))/86400000));
      out.push({kind:"derived",on:h.raisedOn,source:id+" · hurdle",
        text:HURDLE_KINDS[h.kind].label+" hurdle open "+days+" days"+(h.owner?", owned by "+h.owner:"")+(h.text?" — "+h.text:"")});});
    if(t.raisedDate)out.push({kind:"derived",on:isClosed(t)?t.closedDate:t.raisedDate,source:id+" · dates",
      text:"Raised "+fmtDate(t.raisedDate)+(isClosed(t)?", closed "+fmtDate(t.closedDate)+
        (cycleDays(t)!=null?" — "+cycleDays(t)+" days end to end":""):", still open")});
  });
  return out;
}
/* hours actually recorded against a demand, from the vendor effort log */
function hoursOn(t){const es=state.efforts.filter(e=>e.ticketId===t.id);
  return es.length?sumHours(es):num(t.actHours);}
/* ---- derived detections: candidate incidents, surfaced not remembered ---- */
function detectPerf(){
  const dis=new Set(state.settings.dismissedSuggestions||[]);
  const out=[];
  const vend=new Set(vendorTeams().map(t=>t.id));
  state.tickets.forEach(t=>{
    if(vend.size&&!vend.has(t.team))return;
    /* 1 — effort plausibility, judged against comparable work rather than a hunch */
    const h=hoursOn(t);
    if(h>0){
      const peers=state.tickets.filter(o=>o.id!==t.id&&o.team===t.team&&hoursOn(o)>0
        &&o.tags.some(g=>t.tags.includes(g)));
      if(peers.length>=2){
        const med=medianOf(peers.map(hoursOn));
        if(med>0&&h>=med*2.5&&h-med>=8){
          const key="perf:effort:"+t.id+":"+h;
          if(!dis.has(key))out.push({key,kind:"effort-inflation",ticketId:t.id,
            title:"Implausible effort on "+(t.ticketId||"a demand"),
            detail:h+"h claimed. "+peers.length+" comparable "+teamOf(t.team).name+" demands sharing its tags have a median of "+med+"h.",
            why:h+"h vs a peer median of "+med+"h"});
        }
      }
    }
    /* 2 — repeated broken commitments on one demand */
    if(brokenETAs(t)>=2){
      const key="perf:eta:"+t.id+":"+t.promises.length;
      if(!dis.has(key))out.push({key,kind:"missed-eta",ticketId:t.id,
        title:"Repeated missed ETAs on "+(t.ticketId||"a demand"),
        detail:[t.promises.length+" ETAs given: "+promisesInOrder(t).map(p=>fmtDate(p.eta)).join(" → ")+".",
          slipCount(t)?"Pushed back "+slipCount(t)+" time"+(slipCount(t)===1?"":"s")+".":"",
          promiseMissed(t)?"The current date has already passed.":""].filter(Boolean).join(" "),
        why:brokenETAs(t)+" broken commitments"});
    }
    /* 3 — sat for weeks, then closed within days of the final commitment: the
       capacity was there all along, it just needed escalating */
    if(isClosed(t)&&t.raisedDate&&slipCount(t)>=1){
      const age=cycleDays(t);
      const lp=latestPromise(t);
      if(age!=null&&age>=21&&lp&&lp.givenOn){
        const gap=Math.round((new Date(t.closedDate+"T00:00:00")-new Date(lp.givenOn+"T00:00:00"))/86400000);
        if(gap>=0&&gap<=2){
          const key="perf:fast:"+t.id;
          if(!dis.has(key))out.push({key,kind:"escalation-only",ticketId:t.id,
            title:"Closed in "+gap+" day"+(gap===1?"":"s")+" after "+age+" days open — "+(t.ticketId||"a demand"),
            detail:"Open "+age+" days with "+slipCount(t)+" missed ETA"+(slipCount(t)===1?"":"s")+", then closed "+gap+" day"+(gap===1?"":"s")+" after the final commitment on "+fmtDate(lp.givenOn)+".",
            why:age+" days open, then "+gap+" to close"});
        }
      }
    }
  });
  return out;
}
/* ---- the pattern rollup: the answer to "how does this team fail?" ---- */
function perfRollup(team,since){
  const list=state.incidents.filter(x=>(!team||x.team===team)&&(!since||x.date>=since));
  const byKind={};
  list.forEach(x=>x.kinds.forEach(k=>{
    (byKind[k]=byKind[k]||{n:0,days:0,ids:[]});
    byKind[k].n++;byKind[k].days+=num(x.costDays);byKind[k].ids.push(x.id);}));
  const kinds=Object.entries(byKind).map(([k,v])=>({kind:k,...v})).sort((a,b)=>b.n-a.n||b.days-a.days);
  const byGroup={};
  kinds.forEach(k=>{const g=FAIL_KINDS[k.kind].group;(byGroup[g]=byGroup[g]||{n:0,days:0});
    byGroup[g].n+=k.n;byGroup[g].days+=k.days;});
  /* month buckets, so "is this getting better or worse" is answerable */
  const months={};
  list.forEach(x=>{const m=x.date.slice(0,7);months[m]=(months[m]||0)+1;});
  return {list,kinds,
    groups:Object.entries(byGroup).map(([g,v])=>({group:g,...v})).sort((a,b)=>b.n-a.n),
    months:Object.entries(months).sort().map(([m,n])=>({label:monthLabel(m).slice(0,3),m,n})),
    totals:{n:list.length,days:list.reduce((a,x)=>a+num(x.costDays),0),
      etas:list.reduce((a,x)=>a+num(x.etasBurned),0),
      escalated:list.filter(x=>x.escalated).length,
      customer:list.filter(x=>x.customerVisible).length,
      raised:list.filter(x=>x.status!=="open").length}};
}
/* ---------- agenda (points to raise in an upcoming sync) ---------- */
function agendaFor(team){return state.agenda.filter(a=>a.team===team&&!a.done);}
/* ---------- meetings (non-sync calls) ---------- */
function activeMeeting(){return state.meetings.find(m=>m.id===activeMeetingId);}
function meetingsForEpic(id){return state.meetings.filter(m=>m.epicId===id);}
function meetingsForPerson(id){return state.meetings.filter(m=>m.personIds.includes(id));}
function meetingLabel(m){return (MEETING_KINDS[m.kind].icon)+" "+(m.title||MEETING_KINDS[m.kind].label);}
/* ---------- vendor effort / capacity / forecast / approvals ---------- */
function vendorTeams(){return state.settings.teams.filter(t=>t.outsourced);}
function isVendorTeam(id){const t=teamOf(id);return !!(t&&t.outsourced);}
function capacityFor(team,q){const c=state.capacity.find(x=>x.team===team&&x.quarter===q);return c?c.hours:null;}
function forecastFor(team,q){const f=state.forecasts.find(x=>x.team===team&&x.quarter===q);return f||null;}
function effortsForQuarter(team,q){const ms=quarterMonths(q);return state.efforts.filter(e=>e.team===team&&ms.includes(e.month));}
function effortsForMonth(team,m){return state.efforts.filter(e=>e.team===team&&e.month===m);}
function sumHours(arr){return arr.reduce((a,e)=>a+num(e.hours),0);}
/* the reconciliation numbers for one vendor team + quarter */
function quarterRollup(team,q){
  const es=effortsForQuarter(team,q);
  const approved=sumHours(es.filter(e=>e.approved)), pending=sumHours(es.filter(e=>!e.approved));
  const contracted=capacityFor(team,q);
  const fc=forecastFor(team,q);
  return {contracted,approved,pending,total:approved+pending,
    remaining:contracted!=null?contracted-approved:null,
    forecast:fc?fc.hours:null,entries:es};
}
/* per-demand breakdown for a quarter (ticketId -> hours) */
function effortByDemand(team,q){
  const map={};effortsForQuarter(team,q).forEach(e=>{const k=e.ticketId||"__none";
    map[k]=map[k]||{hours:0,approved:0,pending:0};map[k].hours+=num(e.hours);
    if(e.approved)map[k].approved+=num(e.hours);else map[k].pending+=num(e.hours);});
  return Object.entries(map).map(([k,v])=>({ticketId:k==="__none"?"":k,...v})).sort((a,b)=>b.hours-a.hours);
}
function pendingEfforts(){return state.efforts.filter(e=>!e.approved&&isVendorTeam(e.team));}
function pendingApprovals(){return state.approvals.filter(a=>a.status==="pending");}
function approvalsForTicket(id){return state.approvals.filter(a=>a.ticketId===id);}
/* forecast vs contract signal for the NEXT quarter — the "increase or reduce hours" call */
function forecastSignal(team){
  const nq=shiftQuarter(curQuarter(),1);
  const fc=forecastFor(team,nq),cap=capacityFor(team,nq)!=null?capacityFor(team,nq):capacityFor(team,curQuarter());
  if(fc==null||cap==null)return null;
  const diff=fc.hours-cap, pct=cap?Math.round(diff/cap*100):0;
  if(Math.abs(pct)<8)return {nq,fc:fc.hours,cap,pct,dir:"hold"};
  return {nq,fc:fc.hours,cap,pct,dir:pct>0?"up":"down"};
}
/* people are created passively from whatever name he types during a call — by the
   time the Phase 2 skills matrix arrives, the roster is already real */
function personIdByName(name,team){
  const n=String(name||"").trim();if(!n)return null;
  let p=state.people.find(x=>x.name.toLowerCase()===n.toLowerCase());
  if(!p){p=normPerson({name:n,team:team||"portal"});state.people.push(p);markDirty();}
  return p.id;
}
function ticketsForPerson(pid){return state.tickets.filter(t=>t.assignees.includes(pid));}

/* ---------- skills ---------- */
function curRating(sk){return sk.history.length?sk.history[sk.history.length-1]:null;}
function prevRating(sk){return sk.history.length>1?sk.history[sk.history.length-2]:null;}
function ratingStale(sk){const c=curRating(sk);if(!c)return false;return -daysUntil(c.on)>RATING_STALE_DAYS;}
function skillOf(p,name){return p.skills.find(s=>s.skill.toLowerCase()===String(name||"").toLowerCase());}
function ratingColor(n){return n>=8?"var(--green)":n>=6?"var(--teal)":n>=4?"var(--amber)":"var(--red)";}
/* evidence = tags on tickets this person actually worked; independent of any rating */
function evidenceFor(pid){
  const c={};ticketsForPerson(pid).forEach(t=>t.tags.forEach(g=>{c[g]=(c[g]||0)+1;}));return c;}
/* every skill name in play: rated by anyone, or present as ticket evidence */
function allSkillNames(){
  const set=new Set();
  state.people.forEach(p=>{p.skills.forEach(s=>{if(s.skill)set.add(s.skill);});
    Object.keys(evidenceFor(p.id)).forEach(g=>set.add(g));});
  return [...set].sort((a,b)=>a.localeCompare(b));
}
function openLoad(pid){return ticketsForPerson(pid).filter(isOpen).length;}
/* who can do X, best first, across BOTH teams — this is the pairing question */
function rankedFor(skill){
  return state.people.map(p=>{
    const sk=skillOf(p,skill);const c=sk?curRating(sk):null;
    return {p,sk,rating:c?c.rating:null,ev:evidenceFor(p.id)[skill]||0,load:openLoad(p.id)};
  }).filter(x=>x.rating!==null||x.ev>0)
    .sort((a,b)=>(b.rating??-1)-(a.rating??-1)||b.ev-a.ev);
}
/* Two different things, deliberately kept apart: a skill exactly one person is good
   at is a genuine single point of failure; a skill nobody has rated is just an
   unrated skill, and telling him it's a "risk" would be noise. */
function busFactorGaps(){
  const out={single:[],unrated:[]};
  allSkillNames().forEach(sk=>{
    const ranked=rankedFor(sk);
    const able=ranked.filter(x=>(x.rating??0)>=6);
    const anyRated=ranked.some(x=>x.rating!==null);
    if(able.length===1)out.single.push({skill:sk,able});
    else if(!anyRated&&ranked.length)out.unrated.push({skill:sk,ranked});
  });
  return out;
}

/* ---------- lookalike detection ----------
   The "this sounds familiar" instinct, automated — so it fires even when his memory
   doesn't. Plain IDF-weighted token overlap: rare words (launchpad, catalog) count for
   much more than common ones, which is what stops everything matching everything. */
function tokenize(s){
  return String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").split(" ")
    .filter(w=>w.length>2&&!STOPWORDS.has(w)&&!/^\d+$/.test(w));
}
function ticketText(t){
  return [t.title,t.description,t.resolution?[t.resolution.symptom,t.resolution.cause,t.resolution.steps].join(" "):"",
    t.hurdles.map(h=>h.text).join(" ")].join(" ");
}
function patternText(p){return [p.title,p.symptom,p.cause,p.steps].join(" ");}
/* Document frequency and each record's words, across every ticket + pattern. Built once
   per change (keyed on the edit counter and the state object, so it can't go stale): it
   used to be rebuilt for every ticket asked about, and Today asks about every open one —
   with a few years of tickets that alone took seconds. */
let _lkIdx=null;
function lookIndex(){
  if(_lkIdx&&_lkIdx.seq===editSeq&&_lkIdx.st===state)return _lkIdx;
  const df=Object.create(null),tok=new Map(),ptok=new Map();let n=0;
  const add=txt=>{n++;const w=new Set(tokenize(txt));w.forEach(x=>{df[x]=(df[x]||0)+1;});return w;};
  state.tickets.forEach(t=>tok.set(t.id,add(ticketText(t))));
  state.patterns.forEach(p=>ptok.set(p.id,add(patternText(p))));
  _lkIdx={seq:editSeq,st:state,df,n:Math.max(1,n),tok,ptok,inPattern:new Set(state.patterns.flatMap(p=>p.ticketIds))};
  return _lkIdx;
}
function buildDF(){const I=lookIndex();return {df:I.df,n:I.n};}
function idf(w,D){return Math.log(1+D.n/(1+(D.df[w]||0)));}
/* query = {title, description, tags, team}; returns ranked {kind, item, score, shared} */
function findLookalikes(query,excludeId,limit){
  const qTokens=new Set(tokenize((query.title||"")+" "+(query.description||"")));
  const qTags=new Set(query.tags||[]);
  if(!qTokens.size&&!qTags.size)return [];
  const I=lookIndex(),D={df:I.df,n:I.n};
  const norm=Math.sqrt(Math.max(1,qTokens.size));
  const score=(toks,tags,bonus)=>{
    let s=0,shared=[];
    qTokens.forEach(w=>{if(toks.has(w)){s+=idf(w,D);shared.push(w);}});
    s/=norm;
    const st=(tags||[]).filter(g=>qTags.has(g));
    /* Tags AMPLIFY textual similarity, they don't substitute for it. A flat additive
       bonus let a single broad tag ("Authorizations") clear the bar with zero shared
       wording — which matched a launchpad-tiles pattern to an access request. No shared
       words means not a lookalike, however many tags coincide. */
    if(s<=0)return {s:0,shared:[]};
    return {s:s*(1+0.6*st.length)*bonus,shared:[...new Set(st.concat(shared))]};
  };
  const out=[];
  state.patterns.forEach(p=>{
    /* patterns rank above raw tickets — the hardened write-up beats the original */
    const r=score(I.ptok.get(p.id)||new Set(),p.tags,1.5);
    if(r.s>0)out.push({kind:"pattern",item:p,score:r.s,shared:r.shared});
  });
  state.tickets.forEach(t=>{
    if(t.id===excludeId)return;
    if(I.inPattern.has(t.id))return;      /* its pattern already represents it */
    let bonus=1;
    if(t.resolution)bonus*=1.3;            /* a solved one is actionable */
    if(query.team&&t.team===query.team)bonus*=1.05;
    const r=score(I.tok.get(t.id)||new Set(),t.tags,bonus);
    if(r.s>0)out.push({kind:"ticket",item:t,score:r.s,shared:r.shared});
  });
  return out.filter(x=>x.score>=1.2).sort((a,b)=>b.score-a.score).slice(0,limit||4);
}
function patternForTicket(tid){return state.patterns.find(p=>p.ticketIds.includes(tid));}
function patternsForContact(cid){return state.patterns.filter(p=>p.contactIds.includes(cid));}
function ticketsForContact(cid){return state.tickets.filter(t=>t.contactIds.includes(cid));}
function contactById(id){return state.contacts.find(c=>c.id===id);}

/* ---------- epics ---------- */
function activeEpic(){return state.epics.find(e=>e.id===activeEpicId);}
function epicById(id){return state.epics.find(e=>e.id===id);}
function ticketsForEpic(id){return state.tickets.filter(t=>t.epicId===id);}
function headlineStale(e){
  if(!e.headline.text||!e.headline.on)return true;
  return -daysUntil(e.headline.on)>HEADLINE_STALE_DAYS;
}
/* what the tickets imply, so a green headline over three blocked tickets gets challenged */
function epicSignals(e){
  const ts=ticketsForEpic(e.id),open=ts.filter(isOpen);
  const blocked=open.filter(t=>openHurdles(t).length);
  const slipped=open.filter(t=>slipCount(t)>=2);
  const missed=open.filter(promiseMissed);
  const overdue=open.filter(t=>t.dueDate&&daysUntil(t.dueDate)<0);
  let implied="green";
  if(missed.length||overdue.length||blocked.length>=2)implied="red";
  else if(blocked.length||slipped.length)implied="amber";
  if(!ts.length)implied="unknown";
  return {ts,open,blocked,slipped,missed,overdue,implied,
    done:ts.filter(t=>t.myStatus==="done").length,
    teams:[...new Set(ts.map(t=>t.team))],
    people:[...new Set(ts.flatMap(t=>t.assignees))]};
}
function healthDisagrees(e){
  const s=epicSignals(e);
  if(e.health==="unknown"||s.implied==="unknown")return null;
  return HEALTH_ORDER.indexOf(s.implied)>HEALTH_ORDER.indexOf(e.health)?s.implied:null;
}

/* ---------- observation suggestions ----------
   Built from signals already captured elsewhere, so the record fills from work he
   has already done rather than from remembering to write things down. Each carries
   a stable key so a dismissal sticks. */
function suggestObservations(){
  const out=[],dis=new Set(state.settings.dismissedSuggestions||[]);
  const byName=n=>state.people.find(p=>p.name.toLowerCase()===String(n||"").trim().toLowerCase());
  state.tickets.forEach(t=>{
    /* a hurdle someone owned that stayed open a long time */
    t.hurdles.forEach(h=>{
      if(!h.owner)return;
      const p=byName(h.owner);if(!p)return;
      const end=h.resolvedOn||todayStr();
      const days=Math.round((new Date(end+"T00:00:00")-new Date(h.raisedOn+"T00:00:00"))/86400000);
      if(days<14)return;
      const key="hurdle:"+h.id;if(dis.has(key))return;
      out.push({key,personId:p.id,kind:"concern",ticketId:t.id,
        text:`${HURDLE_KINDS[h.kind].label} hurdle on ${t.ticketId||"a ticket"} stayed open ${days} days`+
          (h.text?` — ${h.text}`:"")+(h.resolvedOn?"":" (still open)"),
        why:`${days} days open, owned by ${p.name}`});
    });
    /* repeated slippage on a ticket they're on */
    if(slipCount(t)>=3&&isOpen(t)){
      t.assignees.forEach(pid=>{
        const key="slip:"+t.id+":"+pid+":"+t.promises.length;if(dis.has(key))return;
        const p=personById(pid);if(!p)return;
        out.push({key,personId:pid,kind:"concern",ticketId:t.id,
          text:`${t.ticketId||"Ticket"} ETA pushed back ${slipCount(t)} times: `+promisesInOrder(t).map(x=>fmtDate(x.eta)).join(" → "),
          why:`pushed back ${slipCount(t)} times`});
      });
    }
    /* a closed ticket that beat its estimate — worth noticing the good too */
    if(t.myStatus==="done"&&t.estHours&&t.actHours){
      const e=parseFloat(t.estHours),a=parseFloat(t.actHours);
      if(e>0&&a>0&&a<=e*0.7){
        t.assignees.forEach(pid=>{
          const key="fast:"+t.id+":"+pid;if(dis.has(key))return;
          if(!personById(pid))return;
          out.push({key,personId:pid,kind:"praise",ticketId:t.id,
            text:`Closed ${t.ticketId||"a ticket"} in ${t.actHours}h against a ${t.estHours}h estimate`,
            why:"came in well under estimate"});
        });
      }
    }
  });
  return out;
}
function dismissSuggestion(key){
  state.settings.dismissedSuggestions.push(key);markDirty();}
/* tag vocabulary is managed: same string always, so retrieval + skill evidence line up */
function canonTag(raw){
  const n=String(raw||"").trim();if(!n)return "";
  const hit=state.settings.tags.find(t=>t.toLowerCase()===n.toLowerCase());
  if(hit)return hit;
  state.settings.tags.push(n);state.settings.tags.sort((a,b)=>a.localeCompare(b));
  return n;
}
function tagOptionsHtml(){return state.settings.tags.map(t=>`<option value="${esc(t)}">`).join("");}
/* Tags actually carried by a ticket right now. The managed vocabulary is offered
   when you're TYPING a tag — that's its job, and it deliberately holds tags
   nothing uses yet — but a FILTER must only offer values that return something,
   or removing the last use of a tag leaves a dead option behind forever. */
function tagsInUse(){return [...new Set(state.tickets.flatMap(t=>t.tags))].sort((a,b)=>a.localeCompare(b));}
function unusedTags(){const used=new Set(tagsInUse());return state.settings.tags.filter(t=>!used.has(t));}
function distinct(arr){return [...new Set(arr.filter(Boolean))].sort();}
function theirStatusOptions(){return distinct(state.tickets.map(t=>t.theirStatus)).map(s=>`<option value="${esc(s)}">`).join("");}

/* editable-in-place text node */
function editInline(el,cur,onSave,multiline){
  if(el._editing)return;el._editing=true;
  const ta=document.createElement(multiline?"textarea":"input");
  ta.value=cur||"";ta.style.width="100%";if(multiline)ta.style.minHeight="60px";
  el.replaceWith(ta);ta.focus();if(!multiline)ta.select();
  const finish=save=>{if(ta._done)return;ta._done=true;if(save)onSave(ta.value);else renderApp();};
  ta.onblur=()=>finish(true);
  ta.onkeydown=e=>{
    if(e.key==="Escape"){e.preventDefault();finish(false);}
    if(e.key==="Enter"&&(!multiline||e.ctrlKey)){e.preventDefault();finish(true);}
  };
}

