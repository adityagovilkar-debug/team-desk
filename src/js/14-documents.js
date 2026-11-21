/* ===================== GENERATED DOCUMENTS (shared shell) =====================
   Live preview on paper, Copy Markdown, download .md, Print / PDF — the same four
   things the Boss Brief offers, so every document behaves the same way. `build`
   recomputes the data on every redraw, so a control change is always reflected. */
function openDocModal(o){
  const root=document.getElementById("modalRoot");
  const draw=()=>{
    const d=o.build();
    root.innerHTML=`<div class="modal-bg"><div class="modal" style="width:880px">
      <h2>${o.title}</h2>
      <div class="row" style="align-items:flex-end;margin-bottom:12px;flex-wrap:wrap;gap:10px">${o.controls()}</div>
      <div class="chiprow" style="margin-bottom:12px">${o.chips.map(([k,l])=>`<span class="chip ${o.opts[k]?"on":""}" data-dxopt="${k}"
        style="${o.opts[k]?"border-color:var(--accent);color:var(--txt)":"opacity:.55"}">${o.opts[k]?"✓":"○"} ${esc(l)}</span>`).join("")}</div>
      ${o.note?`<p class="faint" style="font-size:11.5px;margin:-4px 0 10px;line-height:1.55">${o.note}</p>`:""}
      <div class="specpaper"><div class="briefdoc">${o.html(d,o.opts)}</div></div>
      <div class="modal-foot">
        <button id="dx-x" class="ghost">Close</button>
        <button id="dx-md">📋 Copy Markdown</button>
        <button id="dx-dl">⬇ .md</button>
        <button id="dx-print" class="primary">🖨 Print / PDF</button></div></div></div>`;
    o.wire(root,draw);
    root.querySelectorAll("[data-dxopt]").forEach(c=>c.onclick=()=>{o.opts[c.dataset.dxopt]=!o.opts[c.dataset.dxopt];draw();});
    root.querySelector("#dx-x").onclick=()=>{root.innerHTML="";};
    const exported=()=>{if(o.onExport)o.onExport();};
    root.querySelector("#dx-md").onclick=()=>{
      navigator.clipboard.writeText(o.md(d,o.opts)).then(()=>toast("Markdown copied")).catch(()=>toast("Copy blocked — use ⬇ .md",true));exported();};
    root.querySelector("#dx-dl").onclick=()=>{
      const b=new Blob([o.md(d,o.opts)],{type:"text/markdown"});
      const a=document.createElement("a");a.href=URL.createObjectURL(b);
      a.download=o.filename();a.click();URL.revokeObjectURL(a.href);exported();toast("Downloaded");};
    root.querySelector("#dx-print").onclick=()=>{
      const pa=document.getElementById("printArea");pa.className="briefdoc";pa.innerHTML=o.html(d,o.opts);
      exported();setTimeout(()=>window.print(),60);};
  };
  draw();
}
/* first and last day of a quarter, local — never via toISOString */
function quarterRange(q){const ms=quarterMonths(q),[y,m]=ms[2].split("-").map(Number);
  return {start:ms[0]+"-01",end:dstr(new Date(y,m,0))};}
function inRange(d,r){return !!d&&d>=r.start&&d<=r.end;}
function raisedOn(t){return t.raisedDate||dstr(new Date(t.createdAt||Date.now()));}
/* Every ETA that fell due in a window, judged one at a time:
     met        — closed on or before that date
     broken     — pushed to a later date, or the date passed with the work open, or it
                  was delivered after the date without a new one ever being logged
     superseded — replaced by an earlier or identical date, which is not a failure
   A date still in the future is only judged if the work is already done. */
function etaOutcomes(tickets,r){
  const today=todayStr(),out=[];
  tickets.forEach(t=>{const ps=promisesInOrder(t);
    ps.forEach((p,i)=>{
      if(!p.eta||!inRange(p.eta,r))return;
      const next=ps[i+1];let res,how="";
      if(next&&next.eta){if(next.eta>p.eta){res="broken";how="pushed back to "+fmtDate(next.eta);}else res="superseded";}
      else if(isClosed(t)&&t.closedDate<=p.eta)res="met";
      else if(p.eta<today){res="broken";how=isClosed(t)?"delivered late, on "+fmtDate(t.closedDate):"date passed, still open";}
      else return;
      out.push({t,p,res,how});});});
  return out.sort((a,b)=>a.p.eta<b.p.eta?-1:1);
}

