/* ===================== LOOKALIKES (shared renderer) =====================
   Used live in quick-add and on a ticket's Work tab. Results expand IN PLACE to show
   the fix — mid-typing he wants the answer, not a navigation. */
function renderLookalikes(host,query,excludeId,opts){
  if(!host)return;
  const hits=findLookalikes(query,excludeId,(opts&&opts.limit)||4);
  if(!hits.length){host.innerHTML="";return;}
  host.innerHTML=`<div class="lookwrap">
    <div class="lk-h">⟲ Seen something like this before <span class="faint" style="font-weight:400;text-transform:none;letter-spacing:0">— ${hits.length} match${hits.length===1?"":"es"}</span></div>
    ${hits.map((h,i)=>{
      const isP=h.kind==="pattern",it=h.item;
      const seen=isP?it.ticketIds.length:0;
      return `<div class="lookrow" data-lk="${i}">
        <div class="lr-top">
          ${isP?`<span class="patbadge">PATTERN</span>`:`<span class="lr-id">${esc(it.ticketId||"—")}</span>`}
          <span class="lr-t">${esc(isP?it.title:it.title||"(untitled)")}</span>
          ${isP?`<span class="seenbadge">seen ${seen}×</span>`
            :`${it.resolution?`<span class="warnchip info">solved${it.resolution.timeTaken?" · "+esc(it.resolution.timeTaken):""}</span>`:`<span class="pill ${MY_STATUS[it.myStatus].cls}">${MY_STATUS[it.myStatus].label}</span>`}`}
        </div>
        <div class="lr-why">matched on ${esc(h.shared.slice(0,6).join(", "))||"wording"}</div>
        <div class="lr-body hide" id="lkb${i}"></div>
      </div>`;}).join("")}
  </div>`;
  host.querySelectorAll("[data-lk]").forEach(row=>row.onclick=()=>{
    const h=hits[+row.dataset.lk],body=row.querySelector(".lr-body");
    if(!body.classList.contains("hide")){body.classList.add("hide");return;}
    const it=h.item;
    const src=h.kind==="pattern"?{symptom:it.symptom,cause:it.cause,steps:it.steps,notes:it.notes}
      :(it.resolution||{symptom:it.description,cause:"",steps:"",notes:""});
    body.innerHTML=`
      ${src.symptom?`<b>Symptom</b>${esc(src.symptom)}`:""}
      ${src.cause?`<b>Root cause</b>${esc(src.cause)}`:""}
      ${src.steps?`<b>Fix</b>${esc(src.steps)}`:""}
      ${src.notes?`<b>Notes</b>${esc(src.notes)}`:""}
      ${!src.steps&&!src.cause?`<i class="faint">No resolution was captured on this one.</i>`:""}
      <div style="margin-top:10px;display:flex;gap:7px;flex-wrap:wrap">
        <button class="sm" data-open="1">↗ Open ${h.kind==="pattern"?"pattern":"ticket"}</button>
        ${opts&&opts.onLink?`<button class="sm primary" data-link="1">${h.kind==="pattern"?"↳ This is that pattern":"⬆ Make these a pattern"}</button>`:""}
      </div>`;
    body.classList.remove("hide");
    const ob=body.querySelector("[data-open]");
    if(ob)ob.onclick=ev=>{ev.stopPropagation();
      if(h.kind==="pattern"){activePatternId=it.id;knowledgeTab="patterns";view="knowledge";renderApp();}
      else gotoTicket(it.id,it.resolution?"resolution":"work");};
    const lb=body.querySelector("[data-link]");
    if(lb)lb.onclick=ev=>{ev.stopPropagation();opts.onLink(h);};
  });
}

