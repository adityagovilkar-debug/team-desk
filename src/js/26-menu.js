/* ===================== MENU ===================== */
function openMenu(){
  const root=document.getElementById("modalRoot");
  const tp=currentTheme(),mp=motionPref();
  root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:540px"><h2>Team Desk — settings</h2>
    <div style="margin:0 0 14px;padding:10px 12px;border:1px solid var(--line2);border-radius:var(--radius,8px)">
      <label>Appearance</label>
      <div style="display:grid;grid-template-columns:62px 1fr;gap:6px 10px;align-items:center;font-size:12px">
        <span class="faint">Look</span><div style="display:flex;gap:5px;flex-wrap:wrap">${[["bench","Follow Windows"],["bench-paper","Paper"],["bench-backlit","Backlit"]].map(([k,l])=>`<button class="sm tpc ${tp===k?"primary":""}" data-t="${k}">${l}</button>`).join("")}</div>
        <span class="faint">Motion</span><div style="display:flex;gap:5px;flex-wrap:wrap">${[["auto","Follow Windows"],["full","Calm"],["show","Full"],["off","Off"]].map(([k,l])=>`<button class="sm mpc ${mp===k?"primary":""}" data-m="${k}">${l}</button>`).join("")}</div>
        <span class="faint">Greeting</span><input id="mn-name" value="${esc(uiPref("userName",""))}" placeholder="Your first name, for the Today greeting (optional)" style="font-size:12px;padding:4px 8px">
      </div>
      <p class="faint" style="font-size:11px;margin:8px 0 0">Paper is light, Backlit is dark, and Follow Windows switches with your Windows setting. The ☀/🌙 button in the title bar flips between them. Motion: <b>Calm</b> is the everyday level; <b>Full</b> adds movement tied to what happens — a covered ticket flies into the call's dots, readouts roll to new values, a save ripples, Today powers on. Look, motion and the greeting are remembered in this browser only — never in your data file.</p>
    </div>
    <div class="field"><label>Teams</label>
      ${state.settings.teams.map(t=>`<div style="margin-bottom:9px">
        <div class="row">
          <input value="${esc(t.name)}" data-tname="${esc(t.id)}">
          <select data-tmode="${esc(t.id)}" style="flex:0 0 170px">
            <option value="managed" ${t.mode==="managed"?"selected":""}>I manage this team</option>
            <option value="observed" ${t.mode==="observed"?"selected":""}>Awareness only</option></select></div>
        <div class="row" style="margin-top:5px;align-items:center">
          <label style="display:flex;align-items:center;gap:7px;text-transform:none;font-size:12px;letter-spacing:0;color:var(--muted);margin:0;flex:0 0 auto">
            <input type="checkbox" data-tvend="${esc(t.id)}" style="width:auto" ${t.outsourced?"checked":""}> Outsourced (vendor)</label>
          <input value="${esc(t.vendorName||"")}" data-tvname="${esc(t.id)}" placeholder="vendor firm name" ${t.outsourced?"":"disabled"} style="font-size:12px"></div></div>`).join("")}
      <p class="faint" style="font-size:11px;margin:2px 0 0">Marking a team outsourced adds the <b>Effort</b> tab — hours, contract capacity, forecast and approvals for that team.</p></div>
    <div class="field"><label>Sync days per team <span class="faint" style="text-transform:none">— drives the countdown on Today</span></label>
      ${state.settings.teams.map(t=>`<div class="row" style="margin-bottom:7px;align-items:center">
        <span style="flex:0 0 120px;font-size:12px;color:var(--muted)">${esc(t.name)}</span>
        <div style="display:flex;gap:4px;flex-wrap:wrap">${DAYS.map((d,i)=>`
          <button class="sm" data-day="${esc(t.id)}:${i}" style="${(state.settings.syncDays[t.id]||[]).includes(i)?"background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:700":""}">${d}</button>`).join("")}</div></div>`).join("")}</div>
    <div class="row">
      <div class="field"><label>“Quiet” after</label><div class="knobw"><canvas class="knob" id="mn-knob-stale" title="Drag, scroll or use the arrow keys"></canvas><input type="number" id="mn-stale" value="${state.settings.staleDays}" min="1" max="30"></div></div>
      <div class="field"><label>“No movement” after</label><div class="knobw"><canvas class="knob" id="mn-knob-stall" title="Drag, scroll or use the arrow keys"></canvas><input type="number" id="mn-stall" value="${state.settings.stallDays}" min="3" max="60"></div></div>
      <div class="field"><label>Tag vocabulary</label><input id="mn-tags" value="${esc(state.settings.tags.join(", "))}"></div>
    </div>
    ${(()=>{const un=unusedTags();return un.length?`<div class="field" style="margin-top:-6px">
      <p class="faint" style="font-size:11px;margin:0 0 5px">
        ${un.length} tag${un.length===1?"":"s"} no ticket uses — kept because the vocabulary is yours to curate, not auto-pruned.
        Filters only ever offer tags in use.</p>
      <div class="chiprow">${un.map(t=>`<span class="chip" data-untag="${esc(t)}" title="Remove from the vocabulary">${esc(t)} <span class="x">✕</span></span>`).join("")}
        <button class="sm ghost" id="mn-tagprune">Remove all ${un.length}</button></div></div>`:"";})()}
    <details style="margin-bottom:14px"><summary style="cursor:pointer;font-size:12.5px;color:var(--muted)">🚥 Gate templates <span class="faint">— checklists offered on tickets; edits only affect future attachments</span></summary>
      <div id="mn-gates" style="margin-top:10px">
        ${state.settings.gateTemplates.map(g=>`<div class="row" style="margin-bottom:7px">
          <input value="${esc(g.name)}" data-gtn="${esc(g.id)}" style="flex:0 0 170px" placeholder="template name">
          <input value="${esc(g.steps.join(", "))}" data-gts="${esc(g.id)}" placeholder="steps, comma-separated">
          <button class="ghost sm" data-gtd="${esc(g.id)}" style="flex:0 0 auto">✕</button></div>`).join("")}
        <button class="sm" id="mn-gtadd">＋ Add template</button>
      </div></details>
    <label style="display:flex;align-items:center;gap:8px;text-transform:none;font-size:13px;letter-spacing:0;color:var(--txt);margin-bottom:14px">
      <input type="checkbox" id="mn-auto" style="width:auto" ${state.settings.autosave?"checked":""}> Auto-save to the connected file (30s after a change)</label>
    <div class="sec-title"><h3>Data</h3><div class="ln"></div></div>
    <div class="row" style="flex-wrap:wrap;gap:8px">
      <button id="mn-enc">${state.settings.encryption?"🔓 Change / remove master password":"🔒 Set master password"}</button>
      <button id="mn-snap">🕘 Restore a snapshot</button>
      <button id="mn-brief">👔 Boss brief</button>
      <button id="mn-score">📋 Quarterly scorecard</button>
      <button id="mn-dl">⬇ Download a copy</button>
      <button id="mn-rc" title="Everything as Markdown files in folders by year — readable without the app">📄 Readable copy…</button>
      <button id="mn-forget">Forget remembered file</button>
    </div>
    <p class="faint" style="font-size:11.5px;margin-top:14px">
      ${state.settings.encryption?"🔒 The whole file is AES-GCM encrypted at rest, and locks after 15 minutes idle.":
      "⚠ Not encrypted. This file names colleagues and tracks their commitments — consider setting a master password."}</p>
    <div class="modal-foot"><button id="mn-close" class="primary">Done</button></div></div></div>`;
  const close=()=>root.innerHTML="";
  root.querySelectorAll("[data-tname]").forEach(i=>i.onchange=e=>{
    teamOf(i.dataset.tname).name=e.target.value;markDirty();});
  root.querySelectorAll("[data-tmode]").forEach(s=>s.onchange=e=>{
    teamOf(s.dataset.tmode).mode=e.target.value;markDirty();});
  root.querySelectorAll("[data-tvend]").forEach(c=>c.onchange=e=>{
    teamOf(c.dataset.tvend).outsourced=e.target.checked;markDirty();openMenu();});
  root.querySelectorAll("[data-tvname]").forEach(i=>i.onchange=e=>{
    teamOf(i.dataset.tvname).vendorName=e.target.value.trim();markDirty();});
  root.querySelectorAll("[data-day]").forEach(b=>b.onclick=()=>{
    const [tid,i]=b.dataset.day.split(":");const n=+i;
    const arr=state.settings.syncDays[tid]=state.settings.syncDays[tid]||[];
    const at=arr.indexOf(n);if(at>=0)arr.splice(at,1);else arr.push(n);
    arr.sort();markDirty();openMenu();});
  root.querySelector("#mn-stale").onchange=e=>{state.settings.staleDays=Math.max(1,+e.target.value||7);markDirty();};
  root.querySelector("#mn-stall").onchange=e=>{state.settings.stallDays=Math.max(1,+e.target.value||14);markDirty();};
  /* the two thresholds as knobs (Instrument v2): drag, scroll or the arrow keys; the number box stays */
  [["stale","staleDays",1,30,"quiet"],["stall","stallDays",3,60,"still"]].forEach(([id,k,lo,hi,nm])=>{const cv=root.querySelector("#mn-knob-"+id),inp=root.querySelector("#mn-"+id);if(!cv)return;
    const get=()=>(state.settings[k]-lo)/(hi-lo),set=f=>{const v=Math.round(lo+f*(hi-lo));if(v===state.settings[k])return;state.settings[k]=v;inp.value=v;markDirty();DK.wake(cv);};
    V2.bindKnob(cv,get,set,1/(hi-lo));
    DK.scope(cv,(c,w,h)=>{V2.dotKnob(c,DK.C,w/2,h/2+4,40,get(),DK.C["pen-2"],{value:state.settings[k]+" d",name:nm});});
    inp.addEventListener("input",()=>DK.wake(cv));});
  root.querySelector("#mn-rc").onclick=()=>{close();openReadableCopy();};
  root.querySelectorAll("[data-gtn]").forEach(i=>i.onchange=e=>{
    state.settings.gateTemplates.find(g=>g.id===i.dataset.gtn).name=e.target.value.trim();markDirty();});
  root.querySelectorAll("[data-gts]").forEach(i=>i.onchange=e=>{
    state.settings.gateTemplates.find(g=>g.id===i.dataset.gts).steps=e.target.value.split(",").map(x=>x.trim()).filter(Boolean);markDirty();});
  root.querySelectorAll("[data-gtd]").forEach(b=>b.onclick=()=>{
    deleteWithUndo("Template removed — tickets using it keep their checklist",()=>{state.settings.gateTemplates=state.settings.gateTemplates.filter(g=>g.id!==b.dataset.gtd);});openMenu();});
  root.querySelector("#mn-gtadd").onclick=()=>{
    state.settings.gateTemplates.push({id:uid(),name:"New template",steps:["Step 1","Step 2"]});markDirty();openMenu();};
  root.querySelector("#mn-tags").onchange=e=>{
    state.settings.tags=e.target.value.split(",").map(s=>s.trim()).filter(Boolean);markDirty();openMenu();};
  root.querySelectorAll("[data-untag]").forEach(c=>c.onclick=()=>{
    state.settings.tags=state.settings.tags.filter(t=>t!==c.dataset.untag);markDirty();openMenu();});
  const prune=root.querySelector("#mn-tagprune");
  if(prune)prune.onclick=()=>{const un=new Set(unusedTags());
    state.settings.tags=state.settings.tags.filter(t=>!un.has(t));markDirty();openMenu();
    toast("Removed "+un.size+" unused tag"+(un.size===1?"":"s"));};
  root.querySelector("#mn-auto").onchange=e=>{state.settings.autosave=e.target.checked;markDirty();};
  root.querySelector("#mn-enc").onclick=()=>{close();setMasterPassword();};
  root.querySelector("#mn-snap").onclick=()=>{close();openSnapshots();};
  root.querySelector("#mn-brief").onclick=()=>{close();openBossBrief();};
  root.querySelector("#mn-score").onclick=()=>{close();openScorecard();};
  root.querySelector("#mn-dl").onclick=()=>{close();exportDownload();};
  root.querySelector("#mn-forget").onclick=async()=>{await forgetHandle();close();toast("Forgot the remembered file");};
  root.querySelectorAll(".tpc").forEach(b=>b.onclick=()=>{setTheme(b.dataset.t);root.querySelectorAll(".tpc").forEach(x=>x.classList.toggle("primary",x===b));});
  root.querySelectorAll(".mpc").forEach(b=>b.onclick=()=>{try{localStorage.setItem(MOTION_KEY,b.dataset.m);}catch(e){}applyMotion();renderApp();root.querySelectorAll(".mpc").forEach(x=>x.classList.toggle("primary",x===b));});
  root.querySelector("#mn-name").oninput=e=>setUiPref("userName",e.target.value.trim());
  root.querySelector("#mn-close").onclick=()=>{close();renderApp();};
}
/* Three explicit choices. The old OK/Cancel confirm mapped Cancel to "remove
   encryption" — the opposite of what Cancel means everywhere else. */
function chooseEncryptionAction(){
  return new Promise(resolve=>{
    const root=document.getElementById("modalRoot");
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:420px"><h2>🔒 Master password</h2>
      <p class="faint" style="font-size:12.5px;margin-top:-6px;line-height:1.6">Your data is encrypted. What would you like to do?</p>
      <div class="modal-foot" style="flex-wrap:wrap;gap:8px">
        <button id="ec-x" class="ghost">Cancel</button>
        <button id="ec-rm" class="ghost danger">Remove encryption</button>
        <button id="ec-ch" class="primary">Change password</button></div></div></div>`;
    const done=v=>{root.innerHTML="";resolve(v);};
    root.querySelector("#ec-x").onclick=()=>done(null);
    root.querySelector("#ec-rm").onclick=()=>done("remove");
    root.querySelector("#ec-ch").onclick=()=>done("change");
  });
}
async function setMasterPassword(){
  const old=masterPassword;
  if(state.settings.encryption){
    const choice=await chooseEncryptionAction();
    if(choice==="change"){
      const pw=await promptPassword("New master password",true);if(pw===null)return;
      masterPassword=pw;await recryptSnapshots(old,pw);markDirty();renderApp();toast("Password changed 🔒");
    }else if(choice==="remove"){
      if(!await askOk("The file will be saved as plain readable JSON.",{title:"Remove encryption?",ok:"Remove it",danger:true}))return;
      state.settings.encryption=false;await recryptSnapshots(old,null);masterPassword=null;markDirty();renderApp();toast("Encryption removed");
    }
    return;
  }
  const pw=await promptPassword("Set a master password",true);if(pw===null)return;
  state.settings.encryption=true;masterPassword=pw;
  await recryptSnapshots(null,pw);
  markDirty();renderApp();
  toast("Encrypted 🔒 — there is no recovery if you lose this password");
}
async function openSnapshots(){
  const arr=(await getSnapshots()).slice().reverse();
  const root=document.getElementById("modalRoot");
  root.innerHTML=`<div class="modal-bg"><div class="modal"><h2>Daily snapshots</h2>
    <p class="faint" style="font-size:12px;margin-top:-8px">Taken automatically on the first save of each day, and just before anything replaces what's on screen. The current data is snapshotted before a restore, too.</p>
    ${arr.length?`<div class="picklist">${arr.map((s,i)=>`<div class="pickrow" data-i="${i}">
      <span class="tid">${s.ts?fmtTs(s.ts):fmtDate(s.date)}</span>
      <span style="flex:1">${s.kind==="before-replace"?"before a load/restore · ":""}${s.enc?"🔒 encrypted":"plain"}</span>
      <span class="faint">${(s.data.length/1024).toFixed(1)} KB</span></div>`).join("")}</div>`
      :`<p class="faint">No snapshots yet.</p>`}
    <div class="modal-foot"><button id="sn-x" class="primary">Close</button></div></div></div>`;
  root.querySelector("#sn-x").onclick=()=>root.innerHTML="";
  root.querySelectorAll(".pickrow").forEach(r=>r.onclick=async()=>{
    const s=arr[+r.dataset.i];
    const when=s.ts?fmtTs(s.ts):fmtDate(s.date);
    if(!await askOk("What's on screen now is snapshotted first, so this can be undone the same way.",{title:"Restore the snapshot from "+when+"?",ok:"Restore"}))return;
    try{
      let raw,pw=null;
      if(s.enc){pw=await promptPassword("Snapshot is encrypted — password");if(pw===null)return;
        raw=await decryptEnvelope(JSON.parse(s.data),pw);}
      else raw=JSON.parse(s.data);
      if(!looksLikeTeamDesk(raw)){toast("That snapshot isn't readable Team Desk data",true);return;}
      if(newerThanMe(raw)){warnNewer(raw,"That snapshot");return;}
      /* a snapshot is DATA, not a decision about protection — restoring one taken
         before encryption was switched on must not quietly switch it off */
      const keepPw=isEncrypted()?masterPassword:null;
      await snapshotNow();
      state=migrate(raw);
      if(pw)masterPassword=pw;
      if(keepPw&&!state.settings.encryption){state.settings.encryption=true;masterPassword=keepPw;}
      resetSelection();
      markDirty();root.innerHTML="";renderApp();toast("Restored the snapshot from "+when);
    }catch(e){toast("Couldn't restore: "+e.message,true);}
  });
}

