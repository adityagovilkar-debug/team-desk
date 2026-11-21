/* ===================== MEMORY AND LOOKING BACK =====================
   Ported from Demand Desk. Seen before: incident notes, meetings, syncs, decisions, failures and
   roll-call lines that share a ticket's rarer words — the lookalike panel already finds tickets
   and patterns; this finds what was SAID about the same thing. Also under an incident note.
   A readable copy: everything as Markdown files in folders by year, readable in Notepad
   without the app. */

/* ---------- Seen before ---------- */
const SB_STOP=new Set(("that this with from have will what when where which into been were they them their there then than also only just more most some such very your about after before again "+
  "because being both down during each here once other over same should through under until while would could shall must does doing done make made need needs needed please thanks thank "+
  "regards today tomorrow yesterday week weeks month days check checked call called mail email sent send team issue issues change changes changed ticket tickets note notes sync "+
  "data report work working okay sure like still asked said told want wants given using used test tested testing fine good able already they're vendor").split(" "));
function sbTokens(s){const out=new Set();String(s||"").toLowerCase().replace(/[a-z0-9_\/]{4,}/g,w=>{if(SB_STOP.has(w))return "";if(/^\d+$/.test(w)&&w.length<5)return "";out.add(w);return "";});return out;}
const SB_PEN={Ticket:"pen-2","Incident note":"pen-6",Meeting:"pen-4",Sync:"pen-4",Decision:"pen-3",Failure:"pen-1","Roll-call":"pen-5"};
/* the index is rebuilt only after the data changes (editSeq) */
function sbIndex(){const c=sbIndex;if(c.docs&&c.seq===editSeq&&c.st===state)return c;const docs=[];
  const add=(d,text)=>{d.tok=sbTokens(text);if(d.tok.size)docs.push(d);};
  state.tickets.forEach(t=>add({k:"Ticket",id:t.id,label:ticketLabel(t),date:t.raisedDate||dstr(new Date(t.createdAt||Date.now())),go:()=>gotoTicket(t.id,"work")},
    [t.title,t.description,t.updates.map(u=>u.text).join(" "),t.hurdles.map(h=>h.text+" "+(h.resolution||"")).join(" "),
     t.resolution?[t.resolution.symptom,t.resolution.cause,t.resolution.steps].join(" "):""].join(" ")));
  state.mentions.forEach(m=>add({k:"Incident note",id:m.id,label:m.title||"(unnamed incident)",date:m.mentionedOn,
    go:()=>{activeMentionId=m.id;knowledgeTab="mentions";view="knowledge";renderApp();}},mentionText(m)+" "+(m.ref||"")));
  state.meetings.forEach(m=>add({k:"Meeting",id:m.id,label:m.title||"Meeting",date:m.date,go:()=>openCall("meeting",m.id)},
    [m.title,m.notes,m.points.map(p=>p.text).join(" "),m.actions.map(a=>a.text+" "+(a.resolution||"")).join(" ")].join(" ")));
  state.syncs.forEach(s=>add({k:"Sync",id:s.id,label:s.title||teamOf(s.team).name+" sync",date:s.date,go:()=>openCall("sync",s.id)},
    [s.notes,s.points.map(p=>p.text).join(" "),s.actions.map(a=>a.text+" "+(a.resolution||"")).join(" ")].join(" ")));
  state.decisions.forEach(x=>add({k:"Decision",id:x.id,label:clip(x.text,80),date:x.date,go:()=>{knowledgeTab="decisions";view="knowledge";renderApp();}},x.text));
  state.incidents.forEach(x=>add({k:"Failure",id:x.id,label:x.title||"(untitled failure)",date:x.date,go:()=>{activeIncidentId=x.id;perfView="log";view="perf";renderApp();}},
    [x.title,x.narrative,x.inference,x.vendorResponse,x.timeline.map(s=>s.what).join(" ")].join(" ")));
  state.rollcalls.forEach(r=>{if(r.incidents.items.length||r.note)add({k:"Roll-call",id:r.id,label:teamOf(r.team).name+" roll-call · "+fmtDate(r.date),date:r.date,
    go:()=>{if(r.syncId)openCall("sync",r.syncId);else toast("That roll-call isn't tied to a sync");}},
    [r.note,r.incidents.items.map(i=>i.text).join(" "),Object.values(r.incidents.followups).map(f=>f.answer).join(" ")].join(" "));});
  const df=new Map();docs.forEach(d=>d.tok.forEach(w=>df.set(w,(df.get(w)||0)+1)));
  Object.assign(c,{docs,df,N:docs.length,seq:editSeq,st:state});return c;}
/* scored by shared rare words — the rarer, the more */
function seenBefore(text,skip){const {docs,df,N}=sbIndex(),q=sbTokens(text),idf=w=>Math.log((N+1)/((df.get(w)||0)+.5)),cut=Math.log((N+1)/(Math.max(4,N*.03)+.5));
  const rare=[...q].filter(w=>idf(w)>=cut),out=[];
  docs.forEach(d=>{if(skip&&skip(d))return;let s=0;const why=[];
    rare.forEach(w=>{if(d.tok.has(w)){s+=idf(w);if(why.length<4)why.push(w);}});
    if(s>=Math.max(1.7*cut,2)&&why.length>=2)out.push({d,s,why});});
  return out.sort((a,b)=>b.s-a.s||String(b.d.date).localeCompare(String(a.d.date))).slice(0,6);}
function seenListHTML(hits,empty){if(!hits.length)return `<div class="bempty">${empty}</div>`;
  return hits.map((h,i)=>`<div class="sb-r" data-sbi="${i}" style="--pen:var(--${SB_PEN[h.d.k]||"ink-3"})" title="${esc(h.d.k)} — shares ${esc(h.why.join(", "))}"><i></i>
    <span class="t">${esc(h.d.label)}<span class="sb-why">${esc(h.d.k)} · ${fmtDate(h.d.date)} · ${h.why.map(w=>`<b>${esc(w)}</b>`).join(" ")}</span></span></div>`).join("");}
function wireSeen(host,hits){host.querySelectorAll("[data-sbi]").forEach(el=>el.onclick=()=>{const h=hits[+el.dataset.sbi];if(h)h.d.go();});}
/* on a ticket: what was said elsewhere about the same thing (tickets have their own lookalike panel) */
function drawTicketSeen(host,t){if(!host)return;const hits=seenBefore([t.title,t.description,t.hurdles.map(h=>h.text).join(" ")].join(" "),d=>d.k==="Ticket"||(d.k==="Sync"&&false));
  if(!hits.length){host.innerHTML="";return;}
  host.innerHTML=`<div class="sec-title"><h3>Seen before in your notes</h3><div class="ln"></div><span class="faint" style="font-size:11px">incident notes, calls, decisions and failures that share its rarer words</span></div>
    <div class="sb-list">${seenListHTML(hits,"")}</div>`;wireSeen(host,hits);}
/* under an incident note: tickets and other notes that share its words */
function drawMentionSeen(host,m){if(!host)return;const hits=seenBefore(mentionText(m),d=>d.id===m.id||d.k==="Incident note");
  host.innerHTML=hits.length?`<div class="lookwrap"><div class="lk-h">Seen before — tickets, calls and failures that share its words</div><div class="sb-list">${seenListHTML(hits,"")}</div></div>`:"";wireSeen(host,hits);}

/* ---------- a readable copy: Markdown by year ---------- */
const rcSafe=s=>String(s||"").replace(/[\\/:*?"<>|\r\n\t]+/g," ").replace(/\s+/g," ").trim().slice(0,80)||"untitled";
const rcYear=d=>/^\d{4}/.test(d||"")?String(d).slice(0,4):"undated";
function rcFiles(){const F={},put=(p,lines)=>{let k=p,i=2;while(F[k])k=p.replace(/\.md$/,` (${i++}).md`);F[k]=lines.filter(x=>x!==null).join("\n")+"\n";};
  const L=(k,v)=>v?`- **${k}:** ${String(v).replace(/\n/g," ")}`:null,ts=x=>fmtTs(x);
  state.tickets.forEach(t=>{const ps=promisesInOrder(t);
    put(`${rcYear(t.raisedDate)}/Tickets/${rcSafe((t.ticketId?t.ticketId+" ":"")+t.title)}.md`,[`# ${t.ticketId?t.ticketId+" — ":""}${t.title||"(untitled)"}`,"",
      L("Team",teamOf(t.team).name),L("Source",t.source),L("My status",MY_STATUS[t.myStatus].label),L("Their status",t.theirStatus),L("Priority",t.priority),
      L("Raised",t.raisedDate&&fmtDate(t.raisedDate)),L("Due",t.dueDate&&fmtDate(t.dueDate)),L("Closed",t.closedDate&&fmtDate(t.closedDate)),
      L("People",t.assignees.map(personName).join(", ")),L("Epic",t.epicId&&(epicById(t.epicId)||{}).name),L("Tags",t.tags.join(", ")),L("Evidence",t.evidence),"",
      t.description?"## Description\n\n"+t.description+"\n":null,
      ps.length?"## ETAs they gave\n\n"+ps.map((p,i)=>`- ${fmtDate(p.eta)} — given ${fmtDate(p.givenOn)}${i&&p.eta>ps[i-1].eta?" (pushed later)":""}${p.note?" · "+p.note:""}`).join("\n")+"\n":null,
      t.updates.length?"## Updates\n\n"+t.updates.slice().sort((a,b)=>a.ts-b.ts).map(u=>`- **${ts(u.ts)}** — ${u.text.replace(/\n/g," ")}`).join("\n")+"\n":null,
      t.hurdles.length?"## Hurdles\n\n"+t.hurdles.map(h=>`- ${HURDLE_KINDS[h.kind].label}: ${h.text}${h.owner?" ("+h.owner+")":""} — raised ${fmtDate(h.raisedOn)}${h.resolvedOn?", cleared "+fmtDate(h.resolvedOn)+(h.resolution?": "+h.resolution:""):", still open"}`).join("\n")+"\n":null,
      t.subtasks.length?"## Steps\n\n"+t.subtasks.map(x=>`- [${x.done?"x":" "}] ${x.title}${x.note?" — "+x.note:""}`).join("\n")+"\n":null,
      t.resolution?"## Resolution\n\n"+[L("Symptom",t.resolution.symptom),L("Cause",t.resolution.cause),L("Steps",t.resolution.steps),L("Notes",t.resolution.notes)].filter(Boolean).join("\n")+"\n":null]);});
  state.syncs.forEach(s=>{const said=[];state.tickets.forEach(t=>t.updates.forEach(u=>{if(u.syncId===s.id)said.push(`- **${t.ticketId||t.title}** — ${u.text.replace(/\n/g," ")}`);}));
    const rc=rollcallForSync(s.id),decs=state.decisions.filter(d=>d.syncId===s.id);
    put(`${rcYear(s.date)}/Syncs/${s.date} ${rcSafe(s.title||teamOf(s.team).name+" sync")}.md`,[`# ${s.title||teamOf(s.team).name+" sync"} — ${fmtDate(s.date)}`,"",L("Team",teamOf(s.team).name),L("Attendees",s.attendees),
      L("Length",s.startedAt&&s.closedAt?durTxt(s.closedAt-s.startedAt):""),"",said.length?"## What they said\n\n"+said.join("\n")+"\n":null,
      rc?"## Their numbers\n\n"+rollSummaryLine(rc).replace(/&amp;/g,"&")+(rc.incidents.items.length?"\n\nIncidents:\n"+rc.incidents.items.map(i=>"- "+i.text).join("\n"):"")+(rc.note?"\n\nThey said: "+rc.note:"")+"\n":null,
      s.points.length?"## Points raised\n\n"+s.points.map(p=>`- ${p.text}${p.by?" ("+p.by+")":""}`).join("\n")+"\n":null,
      s.actions.length?"## Action points\n\n"+s.actions.map(a=>`- [${a.done?"x":" "}] ${a.text}${a.owner?" — "+a.owner:""}${a.due?" · due "+fmtDate(a.due):""}${a.resolution?" → "+a.resolution:""}`).join("\n")+"\n":null,
      decs.length?"## Decided\n\n"+decs.map(d=>"- "+d.text).join("\n")+"\n":null,s.notes?"## Notes\n\n"+s.notes+"\n":null]);});
  state.meetings.forEach(m=>put(`${rcYear(m.date)}/Meetings/${m.date} ${rcSafe(m.title||"Meeting")}.md`,[`# ${m.title||"Meeting"} — ${fmtDate(m.date)}`,"",L("Kind",MEETING_KINDS[m.kind].label),L("Attendees",m.attendees),"",
    m.points.length?"## Points\n\n"+m.points.map(p=>"- "+p.text).join("\n")+"\n":null,
    m.actions.length?"## Action points\n\n"+m.actions.map(a=>`- [${a.done?"x":" "}] ${a.text}${a.owner?" — "+a.owner:""}${a.resolution?" → "+a.resolution:""}`).join("\n")+"\n":null,m.notes?"## Notes\n\n"+m.notes+"\n":null]));
  state.mentions.forEach(m=>put(`${rcYear(m.mentionedOn)}/Incident notes/${m.mentionedOn} ${rcSafe(m.title)}.md`,[`# ${m.title||"(unnamed incident)"}`,"",L("Team",teamOf(m.team).name),L("Mentioned",fmtDate(m.mentionedOn)),
    L("Where it stands",MENTION_STATUS[m.status].label),L("Their reference",m.ref),L("Area",m.area),"",L("What happened",m.what),L("What they did",m.action),L("What would stop it",m.prevent)]));
  state.incidents.forEach(x=>put(`${rcYear(x.date)}/Failures/${x.date} ${rcSafe(x.title)}.md`,[`# ${x.title||"(untitled failure)"}`,"",L("Team",x.team&&teamOf(x.team).name),L("Date",fmtDate(x.date)),
    L("Failure modes",x.kinds.map(k=>FAIL_KINDS[k].label).join(" · ")),"",x.narrative?"## What happened\n\n"+x.narrative+"\n":null,x.inference?"## My reading (not a documented fact)\n\n"+x.inference+"\n":null]));
  state.epics.forEach(e=>put(`Epics/${rcSafe((e.code?e.code+" ":"")+e.name)}.md`,[`# ${e.name}`,"",L("Code",e.code),L("Owner",e.owner),L("Target",e.targetDate&&fmtDate(e.targetDate)),L("Health",EPIC_HEALTH[e.health].label),
    L("Headline",e.headline.text),"",e.description?"## Description\n\n"+e.description+"\n":null,"## Tickets\n\n"+(ticketsForEpic(e.id).map(t=>`- ${ticketLabel(t)} — ${MY_STATUS[t.myStatus].label}`).join("\n")||"_none_")+"\n"]));
  state.people.forEach(p=>put(`People/${rcSafe(p.name)}.md`,[`# ${p.name}`,"",L("Team",teamOf(p.team).name),L("Role",p.role),p.note?"\n"+p.note+"\n":null,
    p.skills.length?"## Skills\n\n"+p.skills.map(s=>`- ${s.skill}: ${s.history.map(h=>h.rating+" ("+fmtDate(h.on)+")").join(" → ")}`).join("\n")+"\n":null,
    p.observations.length?"## Observations\n\n"+p.observations.slice().sort((a,b)=>a.date<b.date?-1:1).map(o=>`- ${fmtDate(o.date)} · ${OBS_KINDS[o.kind].label} — ${o.text}`).join("\n")+"\n":null]));
  if(state.decisions.length)put("Decisions.md",["# Decisions","",...state.decisions.slice().sort((a,b)=>a.date<b.date?-1:1).map(d=>`- **${fmtDate(d.date)}** — ${d.text}${d.by?" ("+d.by+")":""}`)]);
  if(state.risks.length)put("Risks.md",["# Risks","",...state.risks.map(r=>`## ${r.title}\n\n${[L("Severity",RISK_SEV[r.severity].label),L("Status",RISK_STATUS[r.status].label),L("Owner",r.owner),L("What it is",r.detail),L("What we're doing",r.mitigation)].filter(Boolean).join("\n")}\n`)]);
  state.patterns.forEach(p=>put(`Patterns/${rcSafe(p.title)}.md`,[`# ${p.title}`,"",L("Symptom",p.symptom),L("Cause",p.cause),"",p.steps?"## Fix\n\n"+p.steps+"\n":null]));
  if(state.contacts.length)put("Contacts.md",["# Contacts","",...state.contacts.map(c=>`- **${c.name}**${c.stack?" — "+c.stack:""}${c.org?" · "+c.org:""}${c.contact?" · "+c.contact:""}`)]);
  put("README.md",["# Team Desk — a readable copy",`_Written ${fmtDate(todayStr())}._`,"","Everything in your Team Desk file, as plain text, so it can be read in Notepad without the app.",
    "Tickets, syncs, meetings, incident notes and failures are in folders by year; epics, people, patterns and the registers are at the top.","",
    "This is a copy for reading. Your data still lives in your Team Desk file — nothing here is read back."]);
  return F;}
function readableCopyDue(today){const t=today||todayStr(),m=+t.slice(5,7),d=+t.slice(8,10),yr=m===12?+t.slice(0,4):+t.slice(0,4)-1;
  if(!(m===12&&d>=15)&&m!==1)return null;return uiPref("rcYear","")===String(yr)?null:yr;}
async function openReadableCopy(){const F=rcFiles(),n=Object.keys(F).length,years=[...new Set(Object.keys(F).map(k=>k.split("/")[0]).filter(x=>/^\d{4}$/.test(x)))].sort();
  const go=await askOk(`${n} Markdown files — tickets, syncs, meetings, incident notes and failures in folders by year${years.length?" ("+years.join(", ")+")":""}, plus epics, people, patterns and the registers. `+
    "Pick a folder and Team Desk writes them there; files from an earlier copy are overwritten. Your data file isn't changed.",{title:"A readable copy",ok:"Choose a folder…"});
  if(!go)return;if(window.MOCKUP||SELFTEST){toast("Mockup — nothing is written to disk");return;}
  if(!window.showDirectoryPicker){toast("This browser can't write to a folder — use Edge or Chrome",true);return;}
  try{const root=await showDirectoryPicker({mode:"readwrite"});let done=0;markWorking(true);
    for(const [path,text] of Object.entries(F)){const parts=path.split("/"),file=parts.pop();let dir=root;for(const p of parts)dir=await dir.getDirectoryHandle(p,{create:true});
      const fh=await dir.getFileHandle(file,{create:true}),w=await fh.createWritable();await w.write(text);await w.close();done++;}
    markWorking(false);const due=readableCopyDue();if(due)setUiPref("rcYear",String(due));toast(`Wrote ${done} files to ${root.name}`);if(view==="today")renderApp();}
  catch(e){markWorking(false);if(e.name!=="AbortError")toast("Couldn't write the copy: "+e.message,true);}}
