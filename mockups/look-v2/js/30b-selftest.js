/* ===================== SELF-TEST =====================
   TeamDesk.html?selftest — a sandbox: your file, the browser backup and the snapshots are never
   read or written. It upgrades old-format data and checks nothing is lost, checks the numbers the
   app shows (slips, broken ETAs, the roll-call balance, vendor hours…), walks a whole sync (cover,
   ETA, hurdle, roll-call lines, close, the next call's Last time), then opens every page, tab and
   dialog in every look and reports anything that broke. Run it after every update. */
function stOldFixture(){return {version:1,
  settings:{teams:[{id:"portal",name:"Legacy Portal",outsourced:true,vendorName:"Legacy vendor"},{id:"pnc",name:"Legacy P&C"}],syncDays:{portal:[2],pnc:[]},
    tags:["Legacy tag"],gateTemplates:[{name:"Legacy gate template",steps:["Legacy gate step"]}]},
  tickets:[{id:"st-o1",ticketId:"OLD-100",team:"portal",title:"Legacy ticket title",description:"Legacy ticket description",tags:["Legacy tag"],myStatus:"progress",
    theirStatus:"Legacy their status",epicId:"st-missing-epic",raisedDate:"2025-01-10",dueDate:"2025-03-01",evidence:"Legacy evidence",bossNote:"Legacy boss note",
    updates:[{ts:Date.UTC(2025,0,12),text:"Legacy update text"}],promises:[{eta:"2025-02-01",givenOn:"2025-01-12",note:"Legacy promise note"}],
    hurdles:[{text:"Legacy hurdle text",kind:"dependency",raisedOn:"2025-01-13",owner:"Legacy hurdle owner",resolution:"Legacy hurdle resolution"}],
    subtasks:[{title:"Legacy subtask",note:"Legacy subtask note"}],resolution:{symptom:"Legacy symptom",cause:"Legacy cause",steps:"Legacy steps",notes:"Legacy resolution notes"}}],
  people:[{id:"st-op1",name:"Legacy Person",team:"portal",role:"Legacy role",note:"Legacy person notes",
    skills:[{skill:"Legacy skill",note:"Legacy skill note",history:[{rating:6,on:"2025-01-01",note:"Legacy rating note"}]}],
    observations:[{date:"2025-01-02",kind:"praise",text:"Legacy observation"}],talkingPoints:[{text:"Legacy talking point"}]}],
  epics:[{id:"st-oe1",name:"Legacy epic",code:"LEG",description:"Legacy epic description",notes:"Legacy epic notes",owner:"Legacy epic owner",headline:{text:"Legacy headline",on:"2025-01-05"}}],
  syncs:[{id:"st-os1",team:"portal",date:"2025-01-12",title:"Legacy sync",attendees:"Legacy attendees",notes:"Legacy sync notes",closed:true,
    covered:[{ticketId:"st-o1",done:true}],points:[{text:"Legacy point",by:"Legacy speaker"}],actions:[{text:"Legacy action",owner:"Legacy action owner",resolution:"Legacy outcome"}]}],
  meetings:[{id:"st-om1",date:"2025-01-14",kind:"general",title:"Legacy meeting",attendees:"Legacy meeting attendees",notes:"Legacy meeting notes",points:[{text:"Legacy meeting point"}],actions:[{text:"Legacy meeting action"}]}],
  patterns:[{title:"Legacy pattern",symptom:"Legacy pattern symptom",cause:"Legacy pattern cause",steps:"Legacy pattern steps",ticketIds:["st-o1"]}],
  contacts:[{name:"Legacy contact",stack:"Legacy stack",org:"Legacy org",contact:"legacy@example.invalid",note:"Legacy contact note"}],
  decisions:[{date:"2025-01-15",text:"Legacy decision",by:"Legacy decider"}],agenda:[{team:"portal",text:"Legacy point to raise"}],
  capacity:[{team:"portal",quarter:"2025-Q1",hours:300}],efforts:[{team:"portal",ticketId:"st-o1",month:"2025-01",hours:40,approved:true,note:"Legacy effort note"}],
  approvals:[{team:"portal",kind:"prod",title:"Legacy approval",requestedOn:"2025-01-16",note:"Legacy approval note"}],
  risks:[{title:"Legacy risk",detail:"Legacy risk detail",mitigation:"Legacy mitigation",owner:"Legacy risk owner",severity:"high"}],
  incidents:[{title:"Legacy failure",narrative:"Legacy narrative",inference:"Legacy inference",vendorResponse:"Legacy vendor response",kinds:["missed-eta"],
    timeline:[{date:"2025-01-17",who:"Legacy who",what:"Legacy what"}],evidence:[{kind:"observed",text:"Legacy evidence text",source:"Legacy source"}]}],
  rollcalls:[{team:"portal",date:"2025-01-12",syncId:"st-os1",recorded:true,note:"Legacy roll-call note",
    demands:{counts:[{status:"In progress",n:3}]},incidents:{counts:[{status:"Open",n:2}]}}],
  mentions:[{team:"portal",title:"Legacy incident note",area:"Legacy area",ref:"LEGACY-REF",what:"Legacy what happened",action:"Legacy action taken",prevent:"Legacy prevention",mentionedOn:"2025-01-12"}]};}
function stSample(){const A=n=>addDays(n),at=(d,h,m)=>new Date(A(d)+"T"+String(h).padStart(2,"0")+":"+String(m||0).padStart(2,"0")+":00").getTime(),dow=new Date().getDay();
  const T=o=>Object.assign({source:"JIRA",priority:"P3",tags:[],assignees:[],updates:[],promises:[],hurdles:[],subtasks:[],raisedDate:A(-30),createdAt:at(-30,10),updatedAt:at(-5,11)},o);
  return {version:DATA_VERSION,
    settings:{teams:[{id:"portal",name:"Portal",outsourced:true,vendorName:"Sample vendor"},{id:"pnc",name:"P&C IT"}],syncDays:{portal:[dow],pnc:[(dow+1)%7]},autosave:true,encryption:false},
    people:[{id:"st-p1",name:"Sample Dev",team:"portal",role:"ABAP",skills:[{skill:"ABAP",history:[{rating:7,on:A(-20)}]}],observations:[{date:A(-3),kind:"praise",text:"Sample praise"}]},
      {id:"st-p2",name:"Sample Analyst",team:"pnc",role:"Analyst"}],
    epics:[{id:"st-e1",name:"Sample epic",code:"SE",health:"green",teams:["portal"],targetDate:A(30),headline:{text:"Sample headline",on:A(-2)}}],
    tickets:[
      T({id:"st-a",ticketId:"ST-1",team:"portal",title:"Sample payslip misaligned",myStatus:"progress",assignees:["st-p1"],epicId:"st-e1",
        updates:[{ts:at(-5,11),text:"Sample said last time",syncId:"st-s1"}],
        promises:[{eta:A(-10),givenOn:A(-20)},{eta:A(-5),givenOn:A(-12)},{eta:A(-7),givenOn:A(-8)},{eta:A(-2),givenOn:A(-6),syncId:"st-s1"}]}),
      T({id:"st-b",ticketId:"ST-2",team:"portal",title:"Sample upload blocked",myStatus:"blocked",epicId:"st-e1",
        hurdles:[{id:"st-h1",text:"Sample waiting on transport",kind:"dependency",raisedOn:A(-5),owner:"Basis"}]}),
      T({id:"st-c",ticketId:"ST-3",team:"portal",title:"Sample workflow agent quokka rule",myStatus:"new"}),
      T({id:"st-d",ticketId:"ST-4",team:"portal",title:"Sample earlier quokka rule fix",myStatus:"done",closedDate:A(-40),description:"Sample agent quokka workflow",
        resolution:{symptom:"Sample quokka symptom",cause:"Sample cause",steps:"Sample steps"}}),
      T({id:"st-e",ticketId:"ST-5",team:"pnc",title:"Sample IBAN validation",myStatus:"review"})],
    syncs:[{id:"st-live",team:"portal",date:A(0),title:"Sample live sync",startedAt:Date.now()-6e5,covered:[],points:[],actions:[],createdAt:Date.now()-6e5},
      {id:"st-s1",team:"portal",date:A(-5),title:"Sample last sync",closed:true,startedAt:at(-5,11),closedAt:at(-5,11,40),createdAt:at(-5,11),
        covered:[{ticketId:"st-a",done:true}],points:[{text:"Sample point raised"}],
        actions:[{id:"st-act1",text:"Sample action of mine",owner:"Me",due:A(0),carry:true},{id:"st-act2",text:"Sample action of theirs",owner:"Vendor",due:A(-1),carry:true}],
        recap:{status:[],etas:[{id:"st-a",eta:A(-2),prev:A(-7),slip:true}],hRaised:[],hCleared:[],closed:[],added:[]}}],
    rollcalls:[{id:"st-r1",team:"portal",date:A(-5),syncId:"st-s1",recorded:true,createdAt:at(-5,11,1),
      demands:{counts:[{status:"In progress",n:5}]},incidents:{counts:[{status:"Open",n:4},{status:"In progress",n:3}],
        items:[{id:"st-i1",text:"Sample job failed twice"},{id:"st-i2",text:"Sample cert warning"},{id:"st-i3",text:"Sample batch slow"}]},note:"Sample note on the numbers"}],
    mentions:[{id:"st-m1",team:"portal",title:"Sample outage",mentionedOn:A(-16),status:"open",syncId:"st-s1"}],
    agenda:[{id:"st-ag1",team:"portal",text:"Sample point to raise"}],
    decisions:[{id:"st-dc1",date:A(-5),text:"Sample decision",syncId:"st-s1"}],
    meetings:[{id:"st-mt1",date:A(-2),kind:"general",title:"Sample meeting",team:"portal",actions:[{text:"Sample meeting action",owner:"Me",due:A(1)}]}],
    patterns:[{id:"st-pt1",title:"Sample pattern",symptom:"Sample symptom",ticketIds:["st-d"]}],contacts:[{id:"st-ct1",name:"Sample contact",stack:"BTP"}],
    risks:[{id:"st-rk1",title:"Sample risk",severity:"high",status:"open",reviewOn:A(-1)}],
    approvals:[{id:"st-ap1",team:"portal",kind:"prod",ticketId:"st-a",title:"Sample approval",requestedOn:A(-1),status:"pending"}],
    capacity:[{team:"portal",quarter:curQuarter(),hours:100}],
    efforts:[{team:"portal",ticketId:"st-a",month:curMonth(),hours:30,approved:true},{team:"portal",ticketId:"st-b",month:curMonth(),hours:20,approved:false}],
    incidents:[{id:"st-f1",title:"Sample failure",team:"portal",kinds:["missed-eta"],date:A(-3)}],forecasts:[]};}
/* every piece of text in a data object (ids, dates and timestamps excepted) */
function stTexts(o,k,out){out=out||[];
  if(typeof o==="string"){if(o.length>=3&&!/^(id|epicId|ticketId|syncId|ts)$/.test(k||"")&&!/^\d{4}-\d\d/.test(o))out.push(o);}
  else if(Array.isArray(o))o.forEach(x=>stTexts(x,k,out));
  else if(o&&typeof o==="object")Object.keys(o).forEach(x=>stTexts(o[x],x,out));
  return out;}
function stPanel(){let p=document.getElementById("stPanel");if(!p){p=document.createElement("div");p.id="stPanel";document.body.appendChild(p);}return p;}
async function runSelfTest(){
  const R=[],sec=n=>R.push({sec:n}),ok=(name,pass,detail)=>{R.push({name,pass:!!pass,detail:pass?"":String(detail==null?"":detail)});};
  const popups=[],wc=window.confirm,wp=window.prompt,wa=window.alert;
  window.confirm=m=>{popups.push("confirm: "+m);return false;};window.prompt=m=>{popups.push("prompt: "+m);return null;};window.alert=m=>{popups.push("alert: "+m);};
  const errs=[],onErr=e=>errs.push(String((e&&(e.message||(e.reason&&(e.reason.message||e.reason))))||"error"));
  window.addEventListener("error",onErr);window.addEventListener("unhandledrejection",onErr);
  const sleep=ms=>new Promise(r=>setTimeout(r,ms)),clone=o=>JSON.parse(JSON.stringify(o)),panel=stPanel(),t0=Date.now();
  const prog=txt=>{panel.innerHTML=`<div class="st-head"><b>Self-test</b><span>${esc(txt)}</span></div><p class="st-note">Sandbox — your data file, backup and snapshots are not touched.</p>`;};
  const step=async(name,fn)=>{const n=errs.length;let thrown="";try{await fn();}catch(e){thrown=(e&&e.message)||String(e);}await sleep(25);
    ok(name,!thrown&&errs.length===n,thrown||errs.slice(n).join(" | "));};
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),got=(a,b)=>`expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`;
  const key=(k,o={},el=document.body)=>el.dispatchEvent(new KeyboardEvent("keydown",Object.assign({key:k,bubbles:true,cancelable:true},o)));
  const undoBtn=()=>[...document.querySelectorAll("#toast button")].find(x=>x.textContent==="Undo");
  const fresh=()=>{state=migrate(stSample());resetSelection();view="today";renderApp();};

  prog("upgrading old data…");
  sec("Data upgrade");
  {const old=stOldFixture(),m1=migrate(clone(old)),s1=JSON.stringify(m1),texts=stTexts(old),lost=texts.filter(x=>!s1.includes(JSON.stringify(x).slice(1,-1)));
   ok(`Old-format data upgrades to data version ${DATA_VERSION}`,m1.version===DATA_VERSION&&isValidState(m1),got(m1.version,DATA_VERSION));
   ok(`No text lost in the upgrade (${texts.length} values checked)`,!lost.length,"missing: "+lost.slice(0,6).join(" · "));
   ok("Upgrading a second time changes nothing",eq(migrate(clone(m1)),m1),"the second pass gave different data");
   ok("A link to a deleted epic is cleared",m1.tickets[0].epicId==="");
   ok("Older records get the new fields, empty",m1.syncs[0].recap===null&&m1.syncs[0].startedAt===0&&m1.tickets[0].promises[0].syncId===""&&eq(m1.rollcalls[0].incidents.items,[]));
   const before=JSON.stringify(state),opened=await loadFromText(JSON.stringify({version:DATA_VERSION+2,tickets:[],people:[]}),"future.json");
   ok("A file from a newer Team Desk is refused, nothing changed",opened===false&&JSON.stringify(state)===before);
   ok("The sandbox can't save",!safeToPersist());}

  prog("checking the numbers…");
  sec("Numbers");
  fresh();
  {const tk=id=>state.tickets.find(t=>t.id===id),a=tk("st-a");
   ok("Slips: only an ETA pushed later counts",slipCount(a)===2,got(slipCount(a),2));
   ok("Broken ETAs: every slip plus a passed one nobody re-logged",brokenETAs(a)===3&&promiseMissed(a),got(brokenETAs(a),3));
   {const t=tk("st-e");setStatus(t,"done");const c1=isClosed(t)&&!!t.closedDate;setStatus(t,"progress");const c2=!isClosed(t)&&!t.closedDate;
    ok("Closed means done and dated; reopening clears the date",c1&&c2,`closed ${c1} · reopened ${c2}`);}
   {const p=normRollcall({team:"portal",recorded:true,demands:{counts:[{status:"A",n:7}]}}),c=normRollcall({team:"portal",recorded:true,demands:{counts:[{status:"A",n:7}],closed:"2",added:"3"}}),b=rollBalance(c,p,"demands");
    ok("Roll-call: 7 − 2 closed + 3 new should be 8 — a read-out of 7 is flagged",b&&b.expected===8&&b.gap===-1,JSON.stringify(b));
    ok("Roll-call: no balance check unless both numbers were said",rollBalance(normRollcall({team:"portal",demands:{counts:[{status:"A",n:7}],closed:"2"}}),p,"demands")===null);}
   {const q={title:tk("st-c").title,description:"",tags:[],team:"portal"},pt=state.patterns[0];
    ok("Seen before: a ticket filed under a pattern isn't listed a second time",!findLookalikes(q,"st-c",4).some(x=>x.item&&x.item.id==="st-d"));
    pt.ticketIds=[];markDirty();const h=findLookalikes(q,"st-c",4);
    ok("Seen before: a new ticket finds the solved one with the same rare words",h.some(x=>x.item&&x.item.id==="st-d"),JSON.stringify(h.map(x=>x.item&&x.item.id)));
    markDirty();const h2=findLookalikes(q,"st-c",4);ok("Seen before: the word index rebuilds after a change, same answer",eq(h.map(x=>[x.item.id,x.score]),h2.map(x=>[x.item.id,x.score])));
    pt.ticketIds=["st-d"];markDirty();}
   {const s=epicSignals(state.epics[0]);ok("Epic: a missed ETA makes the tickets read Off track",s.implied==="red"&&healthDisagrees(state.epics[0])==="red",s.implied);}
   {const r=quarterRollup("portal",curQuarter());ok("Vendor hours: approved, pending and what's left of the contract",r.approved===30&&r.pending===20&&r.remaining===70,JSON.stringify([r.approved,r.pending,r.remaining]));}
   ok("Risks: a review date that has passed is due",riskNeedsReview(state.risks[0]));
   ok("Incident notes: no close-out keeps it on the chase list",mentionNeedsAnswer(state.mentions[0]));}

  prog("walking a sync…");
  sec("A sync, start to finish");
  fresh();
  {const s=state.syncs.find(x=>x.id==="st-live");view="sync";activeSyncId=s.id;syncSelectReset();renderApp();
   ok("The call has its header: covered, captured, timer, next up",!!document.querySelector(".shead #syncTimer")&&!!document.querySelector(".sh-dots")&&!!document.getElementById("sh-next"));
   const O=queueOrder(s);ok("The queue keeps an epic's tickets together",O.ids.indexOf("st-a")!==-1&&Math.abs(O.ids.indexOf("st-a")-O.ids.indexOf("st-b"))===1,O.ids.join(","));
   key("j");await sleep(20);const first=syncFocusId;ok("J opens the first ticket in the queue",first===O.ids[0],got(first,O.ids[0]));
   const ta=document.getElementById("cap-said");ta.value="Sample half note";key("ArrowDown",{altKey:true},ta);await sleep(20);
   ok("A half-typed note survives moving on",(s.covered.find(c=>c.ticketId===first)||{}).draft==="Sample half note");
   syncSelect("ticket","st-a");await sleep(20);document.getElementById("cap-said").value="Sample said today";document.getElementById("cap-eta").value=addDays(9);
   key("Enter",{ctrlKey:true},document.getElementById("cap-said"));await sleep(20);
   const a=state.tickets.find(t=>t.id==="st-a");
   ok("Covering writes the note and the ETA to the ticket, tagged with the call, then moves on",a.updates.some(u=>u.syncId===s.id&&u.text==="Sample said today")&&a.promises.some(p=>p.syncId===s.id)&&syncFocusId!=="st-a"&&s.covered.some(c=>c.ticketId==="st-a"&&c.done));
   syncSelect("ticket","st-b");await sleep(20);const b=state.tickets.find(t=>t.id==="st-b");
   document.querySelector('[data-hclr="st-h1"]').click();await sleep(20);const cleared=!!b.hurdles[0].resolvedOn&&b.hurdles[0].clearedSyncId===s.id&&b.myStatus==="progress";
   document.activeElement&&document.activeElement.blur();key("h");document.getElementById("cap-ht").value="Sample new hurdle";document.getElementById("cap-hadd").click();await sleep(20);
   ok("A hurdle is cleared and added without leaving the call; status follows",cleared&&openHurdles(b).length===1&&b.myStatus==="blocked"&&syncFocusId==="st-b",`cleared ${cleared} · status ${b.myStatus}`);
   syncSelect("rollcall");await sleep(20);const rc=rollcallForSync(s.id);
   const fu=(id,st)=>{const b=document.querySelector(`[data-rcp="${id}"] [data-fu="${st}"]`);if(b)b.click();};
   fu("st-i1","still");await sleep(10);fu("st-i2","gone");await sleep(10);fu("st-i3","ask");await sleep(10);
   const an=document.querySelector('[data-fuans="st-i3"]');if(an){an.value="Sample answer";an.dispatchEvent(new Event("change"));}
   ok("Roll-call: last call's incidents — still there carries the line, gone and ask are kept with the answer",rc.incidents.items.length===1&&rc.incidents.items[0].from==="st-i1"&&rc.incidents.followups["st-i2"].state==="gone"&&rc.incidents.followups["st-i3"].answer==="Sample answer");
   ok("Roll-call: incident lines never confirm the numbers",rc.recorded===false);
   syncSelect("lasttime");await sleep(20);ok("Last time shows the previous call: what changed and what they said",document.querySelectorAll("#capture .rcp").length>0&&document.querySelectorAll("#capture .ltsaid").length>0);
   closeSync(s);await sleep(20);const cs=document.getElementById("cs-ok");if(cs)cs.click();await sleep(20);
   ok("Closing keeps a recap of what changed (ETA, status, hurdles)",s.closed&&s.recap&&s.recap.etas.some(x=>x.id==="st-a")&&s.recap.hCleared.length===1&&s.baseline===null,JSON.stringify(s.recap));
   const back=migrate(JSON.parse(JSON.stringify(state)));
   ok("Unconfirmed numbers with incident lines survive saving and reopening",back.rollcalls.some(r=>r.syncId===s.id&&r.incidents.items.length===1));
   startSync("portal");await sleep(20);const s2=activeSync();
   ok("The next call's Last time is the one just closed",s2&&s2.id!==s.id&&previousSync(s2)===s&&!!s2.baseline);
   syncSelect("rollcall");await sleep(20);ok("…and its roll-call offers the line that was still there",[...document.querySelectorAll(".rcl-prev .rcl-t")].some(x=>x.textContent==="Sample job failed twice"));
   view="today";renderApp();}

  prog("checking Today…");
  sec("Today");
  fresh();
  {const ag=agendaItems(),has=(k,f)=>ag.some(i=>i.k===k&&(!f||f(i)));
   ok("Agenda: today's sync, actions due, a passed ETA, the approval and the risk review",has("sync")&&has("act",i=>i.text.includes("of mine"))&&has("eta")&&has("appr")&&has("risk"),ag.map(i=>i.k).join(","));
   ok("Agenda: late first",ag.findIndex(i=>i.late)<=ag.findIndex(i=>!i.late&&i.k!=="sync")||!ag.some(i=>i.late));
   const i=[...document.querySelectorAll(".ag-row")].findIndex(r=>/of mine/.test(r.textContent)),act=state.syncs.flatMap(x=>x.actions).find(x=>x.text==="Sample action of mine");
   const bt=document.querySelector(`[data-agb="${i}"]`);if(bt)bt.click();const done=act.done;const ub=undoBtn();if(ub)ub.click();
   ok("Agenda: ✓ Done, and Undo takes it back",done&&!!ub&&!act.done);
   ok("The Watchlist holds the other cards",[...document.querySelectorAll(".ck-lbl")].some(x=>/Watchlist/.test(x.textContent)));}

  prog("checking data safety…");
  sec("Data safety");
  fresh();
  {const env=JSON.parse(await encryptStateStr("st-pass")),dec=await decryptEnvelope(env,"st-pass"),same=JSON.stringify(dec)===JSON.stringify(state);let wrong=false;
   try{await decryptEnvelope(env,"not-it");}catch(e){wrong=true;}
   ok("Encryption: the file round-trips with the master password, and only with it",same&&wrong&&!JSON.stringify(env).includes("Sample payslip"),`same ${same} · wrong refused ${wrong}`);}
  {const fh0=fileHandle,fs0=fileSig;let lm=1000;fileHandle={name:"st.json",getFile:async()=>({lastModified:lm,size:10})};fileSig=await currentSig();const same=await diskChanged();lm=2000;const moved=await diskChanged();
   fileHandle=fh0;fileSig=fs0;ok("Disk guard: a data file changed by something else is noticed",!same&&!!moved);}
  ok("Backup: the newer of the two browser copies is used",pickBackup({raw:"A",at:1},{raw:"B",at:2})==="B"&&pickBackup({raw:"A",at:5},{raw:null,at:0})==="A"&&pickBackup({raw:"A",at:0},{raw:"B",at:0})==="A");
  {const h=getComputedStyle(document.querySelector("header")),m=getComputedStyle(document.getElementById("main"));
   ok("Search results drop down over the page, not under it",(+h.zIndex||0)>(+m.zIndex||0),`header ${h.zIndex} · page ${m.zIndex}`);}
  ok("One look: only Bench (Paper / Backlit) is offered",Object.keys(THEME_OPTS).every(k=>k.startsWith("bench"))&&benchOn());

  prog("checking the look…");
  sec("Instrument v2, one look, memory, motion");
  fresh();
  {const p1=askText("Self-test question",{value:"a"});await sleep(40);const inp=document.querySelector(".ask-bg input");if(inp)inp.value="Self-test answer";
   const okb=document.querySelector('.ask-bg [data-a="ok"]');if(okb)okb.click();const v1=await p1;
   const p2=askOk("Self-test?");await sleep(40);document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));const v2=await p2;
   ok("In-app dialogs: OK answers, Esc cancels",v1==="Self-test answer"&&v2===false&&!document.querySelector(".ask-bg"),JSON.stringify([v1,v2]));}
  {view="tickets";activeId="st-e";renderApp();const n=state.tickets.length;const del=document.getElementById("tkDel");if(del)del.click();
   const gone=state.tickets.length===n-1&&!state.tickets.some(t=>t.id==="st-e");const ub=undoBtn();if(ub)ub.click();
   ok("Delete with Undo: a ticket goes without a question, and Undo brings it back",gone&&!!ub&&state.tickets.some(t=>t.id==="st-e"));}
  {view="today";renderApp();document.activeElement&&document.activeElement.blur&&document.activeElement.blur();
   key("g");key("k");const went=view==="tickets";activeId="st-a";renderApp();key("2");const tab=activeTab==="updates";
   key("?");const ks=!!document.querySelector("#modalRoot .keys");document.getElementById("modalRoot").innerHTML="";activeTab="work";
   ok("Keys: G then a letter moves between workspaces, 1–5 switch a ticket's tabs, ? lists them",went&&tab&&ks,`go ${went} · tab ${tab} · ? ${ks}`);}
  {view="tickets";activeId="st-a";activeTab="work";renderApp();await sleep(60);const d=document.getElementById("detail"),left=(d.textContent.match(/🗑|📌|🚥|⛓/g)||[]).length;
   ok("Line icons: the page's emoji are drawn as line icons",!!document.querySelector("svg.ic")&&!left,`emoji left: ${left}`);
   ok("A ticket's ETAs drawn as a rail when there's more than one",!!d.querySelector("canvas#w-rail"));
   ok("The Work tab: no second status control, fields in groups",!d.querySelector("#w-my")&&d.querySelectorAll(".mg").length>=2);
   ok("Status segments carry a sliding indicator",(await sleep(40),!!document.querySelector("#tk-seg .sgi")));}
  {const d0=dirty;dirty=true;renderSaveState();const lit=!!document.querySelector("#saveState .vic.nm,#saveState .vic.stale");dirty=d0;renderSaveState();
   ok("Instrument v2: the save light shows its state",lit);
   ok("Instrument v2: the matrix font lays out a clock",V2.matrixLayout("12:34").cols===25);}
  {const m=normMention({id:"st-mq",team:"portal",title:"Sample posting quokka job overran",what:"wombat rerun"}),mt=normMeeting({id:"st-mtq",date:addDays(-9),title:"Sample review",notes:"the quokka posting job and the wombat rerun"});
   state.mentions.push(m);state.meetings.push(mt);markDirty();const hits=seenBefore(mentionText(m),d=>d.id===m.id);
   ok("Seen before: a meeting that shares an incident note's rarer words is found",hits.some(h=>h.d.id==="st-mtq"),JSON.stringify(hits.map(h=>[h.d.k,h.why])));
   state.mentions=state.mentions.filter(x=>x!==m);state.meetings=state.meetings.filter(x=>x!==mt);markDirty();}
  {const F=rcFiles(),keys=Object.keys(F),y=state.tickets[0].raisedDate.slice(0,4);
   ok("A readable copy: Markdown by year — tickets, syncs, people — with a README",!!F["README.md"]&&keys.some(k=>k.startsWith(y+"/Tickets/ST-1"))&&keys.some(k=>/\/Syncs\//.test(k))&&keys.some(k=>k.startsWith("People/")),keys.slice(0,6).join(" · "));
   ok("The readable copy is asked for once a year, around New Year only",readableCopyDue("2030-12-20")===2030&&readableCopyDue("2031-01-10")===2030&&!readableCopyDue("2030-07-01"));}
  {const T=todayStr(),D=replayData(addDays(-30),T),n0=document.querySelectorAll(".rp-bg").length;openReplay(addDays(-30),T,"Self-test");await sleep(60);const up=document.querySelectorAll(".rp-bg").length===n0+1;
   document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
   ok("Replay: a period plays back day by day, and Esc closes it",D.days.length===31&&D.act.size>0&&D.ev.length>0&&up&&!document.querySelector(".rp-bg"),`days ${D.days.length} · active ${D.act.size} · events ${D.ev.length}`);}
  {const p0=motionPref();try{localStorage.setItem(MOTION_KEY,"show");}catch(e){}applyMotion();const on=document.documentElement.classList.contains("mo-show")&&motionOn();
   try{localStorage.setItem(MOTION_KEY,p0);}catch(e){}applyMotion();ok("Motion: Full is its own level, on top of Calm",on);}
  {view="people";activePersonId="st-p1";peopleMatrix=false;renderApp();const ph=!!document.querySelector("#detail .bhead #pnName")&&!!document.querySelector("#detail .bh-fields.hide #pn-role")&&document.querySelectorAll("#detail .bro-i").length>=6;
   view="sync";activeSyncId=null;activeMeetingId="st-mt1";renderApp();const mh=!!document.querySelector(".bhead #mt-title")&&!!document.querySelector(".bh-fields #mt-date");
   activeMeetingId=null;renderApp();const cal=!!document.querySelector("canvas.callcal");
   ok("People and meetings have the Bench header, fields under Details; the Sync page shows 26 weeks of calls",ph&&mh&&cal,`person ${ph} · meeting ${mh} · calendar ${cal}`);
   view="today";renderApp();}

  sec("Screens");
  fresh();
  const views=["today","sync","epics","tickets","people","effort","perf","insights","knowledge","risks"];
  const pick=()=>{activeId="st-a";activeEpicId="st-e1";activePersonId="st-p1";activeRiskId="st-rk1";activeMentionId="st-m1";activePatternId="st-pt1";activeContactId="st-ct1";activeIncidentId="st-f1";
    activeSyncId=null;activeMeetingId=null;syncSelectReset();peopleMatrix=false;effortTeam="portal";};
  const extra=[["ticket tab Updates",()=>{view="tickets";activeTab="updates";}],["ticket tab Hurdles",()=>{view="tickets";activeTab="hurdles";}],
    ["ticket tab People",()=>{view="tickets";activeTab="people";}],["ticket tab Resolution",()=>{view="tickets";activeTab="resolution";}],
    ["skills matrix",()=>{view="people";peopleMatrix=true;}],["vendor approvals",()=>{view="effort";effortTab="approvals";}],["failure trends",()=>{view="perf";perfView="patterns";}],
    ["incident notes",()=>{view="knowledge";knowledgeTab="mentions";}],["decisions",()=>{view="knowledge";knowledgeTab="decisions";}],["contacts",()=>{view="knowledge";knowledgeTab="contacts";}],
    ["a live sync",()=>{view="sync";activeSyncId="st-live";}],["sync · a ticket",()=>{view="sync";activeSyncId="st-live";syncFocusId="st-a";}],
    ["sync · an epic together",()=>{view="sync";activeSyncId="st-live";syncEpicId="st-e1";}],["sync · roll-call",()=>{view="sync";activeSyncId="st-live";syncPane="rollcall";}],
    ["sync · last time",()=>{view="sync";activeSyncId="st-live";syncPane="lasttime";}],["sync · incident note",()=>{view="sync";activeSyncId="st-live";syncPane="mention";syncMentionId="st-m1";}],
    ["a meeting",()=>{view="sync";activeMeetingId="st-mt1";}]];
  const modals=[["New ticket",()=>openQuickAdd()],["Point to raise",()=>openAgendaModal()],["Log a meeting",()=>openMeetingModal()],["Decision",()=>openDecisionModal({})],
    ["Contact",()=>openContactModal(null)],["Pattern",()=>openPatternModal()],["New epic",()=>openEpicModal()],["Link tickets",()=>openEpicLinkModal(state.epics[0])],
    ["Settings",()=>openMenu()],["Boss brief",()=>openBossBrief()],["Quarterly scorecard",()=>openScorecard()],["Steering summary",()=>openEpicSummary(state.epics[0])],
    ["Evidence pack",()=>openEvidencePack("portal","")],["Sync keys",()=>openSyncKeys()],["Close sync",()=>{view="sync";activeSyncId="st-live";renderApp();closeSync(state.syncs.find(x=>x.id==="st-live"));}],
    ["Roll-call statuses",()=>openRollStatusModal("portal","incidents",()=>{})],["Log vendor hours",()=>openEffortModal("portal",curQuarter())],["Approval",()=>openApprovalModal("portal")],
    ["Observation",()=>openObsModal(state.people[0])],["Snapshots",()=>openSnapshots()]];
  const closeAll=()=>{document.getElementById("modalRoot").innerHTML="";};
  const themes=Object.keys(THEME_OPTS),total=themes.length*(views.length+extra.length+modals.length);let n=0;
  for(const th of themes){applyTheme(th);lastTind=null;const L=THEME_OPTS[th];
    for(const v of views){prog(`screens — ${L} · ${++n}/${total}`);await step(`${L} · ${v}`,()=>{pick();view=v;renderApp();});}
    for(const [nm,fn] of extra){prog(`screens — ${L} · ${++n}/${total}`);await step(`${L} · ${nm}`,()=>{pick();fn();renderApp();});}
    for(const [nm,fn] of modals){prog(`screens — ${L} · ${++n}/${total}`);await step(`${L} · ${nm}`,()=>{pick();view="tickets";renderApp();fn();});closeAll();}}
  applyTheme(currentTheme());lastTind=null;fresh();
  window.removeEventListener("error",onErr);window.removeEventListener("unhandledrejection",onErr);
  window.confirm=wc;window.prompt=wp;window.alert=wa;
  R.splice(R.findIndex(r=>r.sec==="Screens"),0,{name:"No browser pop-ups anywhere in the run — only the app's own dialogs",pass:!popups.length,detail:popups.slice(0,3).join(" | ")});
  dirty=false;renderSaveState();stReport(R,Date.now()-t0);}
function stReport(R,ms){const panel=stPanel(),tests=R.filter(r=>r.name),bad=tests.filter(r=>!r.pass);
  const groups=[];R.forEach(r=>{if(r.sec)groups.push({sec:r.sec,rows:[]});else groups[groups.length-1].rows.push(r);});
  const txt=[`Team Desk self-test — ${new Date().toLocaleString()} — data version ${DATA_VERSION}`,bad.length?`${bad.length} of ${tests.length} checks FAILED`:`All ${tests.length} checks passed`,"",
    ...groups.flatMap(g=>[`## ${g.sec}`,...g.rows.filter(r=>g.sec!=="Screens"||!r.pass).map(r=>`${r.pass?"✓":"✗"} ${r.name}${r.detail?" — "+r.detail:""}`),
      g.sec==="Screens"?`(${g.rows.filter(r=>r.pass).length} of ${g.rows.length} screens opened cleanly)`:"",""])].join("\n");
  panel.className=bad.length?"bad":"good";
  panel.innerHTML=`<div class="st-head"><b>Self-test</b><span>${(ms/1000).toFixed(1)} s</span><button class="sm ghost" id="stHide" title="Look around the sandbox">Hide</button></div>
    <div class="st-sum">${bad.length?`✗ ${bad.length} of ${tests.length} checks failed`:`✓ All ${tests.length} checks passed`}</div>
    <p class="st-note">Sandbox — your data file, backup and snapshots were not touched. Nothing here is saved.</p>
    <div class="st-acts"><button class="sm" id="stCopy">Copy report</button><button class="sm" id="stAgain">Run again</button><button class="sm primary" id="stBack">Back to my data</button></div>
    ${groups.map(g=>{const show=g.sec==="Screens"?g.rows.filter(r=>!r.pass):g.rows;
      return `<div class="st-sec"><h4>${esc(g.sec)}${g.sec==="Screens"?` <span>${g.rows.filter(r=>r.pass).length} of ${g.rows.length} opened cleanly — every page, tab and dialog in ${Object.keys(THEME_OPTS).length} looks</span>`:""}</h4>
        ${show.map(r=>`<div class="st-row ${r.pass?"ok":"no"}"><i>${r.pass?"✓":"✗"}</i><span>${esc(r.name)}${r.detail?`<small>${esc(r.detail)}</small>`:""}</span></div>`).join("")}</div>`;}).join("")}`;
  const q=s=>panel.querySelector(s);
  q("#stCopy").onclick=()=>navigator.clipboard.writeText(txt).then(()=>toast("Report copied")).catch(()=>toast("Copy failed",true));
  q("#stAgain").onclick=()=>location.reload();
  q("#stBack").onclick=()=>{location.href=location.pathname;};
  q("#stHide").onclick=e=>{e.stopPropagation();panel.classList.add("min");panel.onclick=()=>panel.classList.remove("min");};}
