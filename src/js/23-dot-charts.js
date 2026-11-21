/* ============================================================
   INSTRUMENT MODE CHARTS — the same data drawn as discrete dots.
   The design system's one hard rule is "no filled bars, ever": a quantity is
   quantised into marks, the unlit track is always drawn (it shows the scale),
   and both radius AND opacity carry the value — a dot that only changes colour
   reads as a status light, not a measurement.
   ============================================================ */
/* Bench shares Instrument White's dot charts */
function isInstrument(){const t=document.documentElement.getAttribute("data-theme");return t==="instrument"||t==="bench";}
/* contract capacity as a bank of cells — approved filled, pending drawn as RINGS
   (claimed but not yet yours), the rest ghosted so the full contract is visible */
function capDotBank(r,barMax){
  const COLS=30,ROWS=4,total=COLS*ROWS;
  const perCell=(r.contracted||barMax)/total;
  const nAppr=Math.round(r.approved/perCell), nPend=Math.round(r.pending/perCell);
  const w=COLS*9+8,h=ROWS*9+8;
  let cells="";
  for(let i=0;i<total;i++){
    const cx=5+(i%COLS)*9, cy=5+Math.floor(i/COLS)*9;
    if(i<nAppr)cells+=`<circle cx="${cx}" cy="${cy}" r="2.1" fill="var(--green)"/>`;
    else if(i<nAppr+nPend)cells+=`<circle cx="${cx}" cy="${cy}" r="1.9" fill="none" stroke="var(--amber)" stroke-width="1.1"/>`;
    else cells+=`<circle cx="${cx}" cy="${cy}" r="1.1" fill="${DOT_GHOST}"/>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img"
    data-tip="${esc(r.approved+"h approved · "+r.pending+"h pending · one cell ≈ "+perCell.toFixed(1)+"h")}"
    class="chbar" tabindex="0">${cells}</svg>`;
}
const DOT_GHOST="var(--line2)";
function dotRun(x0,y,slots,lit,pitch,color,tip){
  let s=`<g class="chbar" tabindex="0" data-tip="${esc(tip)}">`;
  for(let i=0;i<slots;i++){
    const on=i<lit, k=slots>1?i/(slots-1):1;
    s+=`<circle cx="${(x0+i*pitch).toFixed(1)}" cy="${y}" r="${on?(1.75+k*0.75).toFixed(2):1.1}"`
      +` fill="${on?color:DOT_GHOST}"${on?` opacity="${(0.6+0.4*k).toFixed(2)}"`:""}/>`;
  }
  return s+`</g>`;
}
/* horizontal magnitude — one dot run per row */
function chDotsH(rows,o,series){
  const CAP=20,PITCH=9;
  const rowH=series.length>1?(series.length*13+(series.length-1)*3):15;
  const n=rows.length||1;
  const h=CH.pad.t+CH.pad.b+n*rowH+(n-1)*CH.gap;
  const vals=rows.flatMap(r=>series.map(s=>+r[s.key]||0));
  const rawMax=Math.max(1,...vals);
  /* Small integer counts get one dot PER UNIT — proportional scaling would draw a
     count of 1 against a max of 1 as a full run, which reads as "everything is
     maxed out". The floor of 4 stops a single-item chart filling its track. */
  const perUnit=allInts(vals)&&rawMax<=CAP;
  const SLOTS=perUnit?Math.max(4,rawMax):CAP;
  const max=rawMax;
  const x0=CH.pad.l, valX=x0+SLOTS*PITCH+14;
  const body=rows.map((r,i)=>{
    const y0=CH.pad.t+i*(rowH+CH.gap);
    const lab=`<text x="${CH.pad.l-11}" y="${y0+rowH/2+4}" fill="var(--muted)" font-size="10.5" text-anchor="end">${esc(String(r.label).slice(0,18))}</text>`;
    const runs=series.map((s,si)=>{
      const v=+r[s.key]||0;
      const y=series.length>1?y0+6+si*16:y0+rowH/2;
      const lit=perUnit?v:Math.round((v/max)*SLOTS);
      return dotRun(x0,y,SLOTS,lit,PITCH,s.color,(s.label?s.label+" · ":"")+r.label+": "+o.fmt(v)+o.unit)
        +`<text x="${valX}" y="${y+3.5}" fill="var(--muted)" font-size="10" style="font-variant-numeric:tabular-nums">${esc(o.fmt(v))}${esc(o.unit)}</text>`;
    }).join("");
    return lab+runs;
  }).join("");
  return `<svg viewBox="0 0 ${o.w} ${h}" width="100%" height="${h}" role="img">${body}</svg>`;
}
/* time series — one dot per unit, unlit track above showing the scale */
function chDotCols(cats,series,o){
  const pl=30,pr=10,pt=10,pb=30;
  const cvals=cats.flatMap(c=>series.map(s=>+c[s.key]||0));
  const rawMax=Math.max(1,...cvals);
  /* one dot per ticket while the counts are small; quantise once they aren't */
  const perUnit=rawMax<=8, slots=perUnit?Math.max(rawMax,4):12;
  /* size the panel to the data rather than stretching a 4-dot column over 150px,
     which left the marks squashed into the bottom of an empty frame */
  const pitch=13;
  const plotH=slots*pitch;
  const H=pt+plotH+pb;
  const plotW=o.w-pl-pr;
  const bandW=plotW/(cats.length||1);
  const body=cats.map((c,i)=>{
    const cx=pl+i*bandW+bandW/2;
    const cols=series.map((s,si)=>{
      const v=+c[s.key]||0;
      const lit=perUnit?v:Math.round((v/rawMax)*slots);
      const ox=cx+(si-(series.length-1)/2)*9;
      let out=`<g class="chbar" tabindex="0" data-tip="${esc(s.label+" · "+c.label+": "+o.fmt(v)+o.unit)}">`;
      for(let k=0;k<slots;k++){
        const cy=pt+plotH-k*pitch, on=k<lit, top=on&&k===lit-1;
        out+=`<circle cx="${ox.toFixed(1)}" cy="${cy.toFixed(1)}" r="${on?(top?2.4:1.9):1.1}"`
          +` fill="${on?s.color:DOT_GHOST}"${on?` opacity="${top?0.95:(0.45+0.25*(k/slots)).toFixed(2)}"`:""}/>`;
      }
      /* zero is a measurement — give it a baseline tick so it differs from "no data" */
      if(v===0)out+=`<line x1="${(ox-3).toFixed(1)}" y1="${pt+plotH+3}" x2="${(ox+3).toFixed(1)}" y2="${pt+plotH+3}" stroke="${DOT_GHOST}" stroke-width="1"/>`;
      return out+`</g>`;
    }).join("");
    const showLab=i%Math.ceil(cats.length/6||1)===0;
    return cols+(showLab?`<text x="${cx}" y="${H-9}" fill="var(--faint)" font-size="9.5" text-anchor="middle">${esc(c.label)}</text>`:"");
  }).join("");
  return `<svg viewBox="0 0 ${o.w} ${H}" width="100%" height="${H}" role="img">
    <text x="${pl-6}" y="${pt+8}" fill="var(--faint)" font-size="9.5" text-anchor="end" style="font-variant-numeric:tabular-nums">${perUnit?slots:rawMax}</text>
    <text x="${pl-6}" y="${pt+plotH+3}" fill="var(--faint)" font-size="9.5" text-anchor="end">0</text>
    ${body}
    <line x1="${pl}" y1="${pt+plotH+5}" x2="${o.w-pr}" y2="${pt+plotH+5}" stroke="var(--axis)" stroke-width="1"/></svg>`;
}
/* proportion — one dot run split between the ordered bands */
function chDotStack(rows,bands,o){
  const SLOTS=24,PITCH=9;
  const rowH=17,h=CH.pad.t+CH.pad.b+rows.length*(rowH+CH.gap);
  const x0=CH.pad.l;
  const body=rows.map((r,i)=>{
    const y=CH.pad.t+i*(rowH+CH.gap)+rowH/2;
    const total=bands.reduce((a,b)=>a+(+r[b.key]||0),0)||1;
    /* largest-remainder, so the run always totals exactly SLOTS */
    const raw=bands.map(b=>({b,exact:(+r[b.key]||0)/total*SLOTS}));
    const alloc=raw.map(x=>({...x,n:Math.floor(x.exact)}));
    let left=SLOTS-alloc.reduce((a,x)=>a+x.n,0);
    alloc.slice().sort((a,b)=>(b.exact-b.n)-(a.exact-a.n)).forEach(x=>{if(left-- >0)x.n++;});
    let idx=0,out="";
    alloc.forEach(({b,n})=>{
      const v=+r[b.key]||0;
      if(n>0)out+=`<g class="chbar" tabindex="0" data-tip="${esc(r.label+" · "+b.label+": "+v+" ("+Math.round(v/total*100)+"%)")}">`
        +Array.from({length:n},(_,j)=>`<circle cx="${(x0+(idx+j)*PITCH).toFixed(1)}" cy="${y}" r="2.1" fill="${b.color}"/>`).join("")
        +`</g>`;
      idx+=n;
    });
    return `<text x="${x0-11}" y="${y+4}" fill="var(--muted)" font-size="10.5" text-anchor="end">${esc(String(r.label).slice(0,18))}</text>`
      +out+`<text x="${x0+SLOTS*PITCH+10}" y="${y+4}" fill="var(--faint)" font-size="9.5" style="font-variant-numeric:tabular-nums">n=${total}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${o.w} ${h}" width="100%" height="${h}" role="img">${body}</svg>`;
}
function chBarsH(rows,opts){
  const o=Object.assign({w:520,series:null,fmt:v=>v,unit:""},opts||{});
  const series=o.series||[{key:"v",label:"",color:"var(--chart-bar)"}];
  if(isInstrument())return chDotsH(rows,o,series);
  const n=rows.length||1;
  const rowH=series.length>1?(series.length*CH.barH+(series.length-1)*CH.grpGap):CH.barH;
  const h=CH.pad.t+CH.pad.b+n*rowH+(n-1)*CH.gap;
  const vals=rows.flatMap(r=>series.map(s=>+r[s.key]||0));
  const max=Math.max(1,...vals);
  const ticks=niceTicks(max,4,allInts(vals));
  /* reserve room on the right so an end-of-bar value label never runs off the plot */
  const labW=28+String(o.fmt(max)).length*6+o.unit.length*6;
  const plotW=o.w-CH.pad.l-CH.pad.r-labW;
  const x=v=>CH.pad.l+(v/(ticks[ticks.length-1]||1))*plotW;
  const tickObjs=ticks.map(v=>({v,x:x(v)}));
  const bars=rows.map((r,i)=>{
    const y0=CH.pad.t+i*(rowH+CH.gap);
    const label=`<text x="${CH.pad.l-9}" y="${y0+rowH/2+4}" fill="var(--muted)" font-size="11.5" text-anchor="end">${esc(String(r.label).slice(0,18))}</text>`;
    const segs=series.map((s,si)=>{
      const v=+r[s.key]||0,bw=Math.max(v>0?3:0,x(v)-CH.pad.l);
      const y=y0+si*(CH.barH+CH.grpGap);
      if(v<=0)return `<text x="${CH.pad.l+4}" y="${y+CH.barH-4}" fill="var(--faint)" font-size="10">0</text>`;
      return `<g class="chbar" tabindex="0" data-tip="${esc((s.label?s.label+" · ":"")+r.label+": "+o.fmt(v)+o.unit)}">
        <rect x="${CH.pad.l}" y="${y}" width="${bw}" height="${CH.barH}" rx="4" fill="${s.color}"/>
        <text x="${CH.pad.l+bw+6}" y="${y+CH.barH-4}" fill="var(--muted)" font-size="10.5" style="font-variant-numeric:tabular-nums">${esc(o.fmt(v))}${esc(o.unit)}</text></g>`;
    }).join("");
    return label+segs;
  }).join("");
  return `<svg viewBox="0 0 ${o.w} ${h}" width="100%" height="${h}" role="img">
    ${chAxis(o.w,h,tickObjs,o.fmt)}
    <line x1="${CH.pad.l}" y1="${CH.pad.t}" x2="${CH.pad.l}" y2="${h-CH.pad.b}" stroke="var(--axis)" stroke-width="1"/>
    ${bars}</svg>`;
}
/* vertical grouped columns over time */
function chCols(cats,series,opts){
  const o=Object.assign({w:560,h:190,fmt:v=>v,unit:""},opts||{});
  if(isInstrument())return chDotCols(cats,series,o);
  const pl=34,pr=10,pt=10,pb=30;
  const plotW=o.w-pl-pr,plotH=o.h-pt-pb;
  const cvals=cats.flatMap(c=>series.map(s=>+c[s.key]||0));
  const max=Math.max(1,...cvals);
  const ticks=niceTicks(max,3,allInts(cvals)),top=ticks[ticks.length-1]||1;
  const bandW=plotW/(cats.length||1);
  const bw=Math.max(4,Math.min(15,(bandW-6)/series.length-2));
  const y=v=>pt+plotH-(v/top)*plotH;
  return `<svg viewBox="0 0 ${o.w} ${o.h}" width="100%" height="${o.h}" role="img">
    ${ticks.map(v=>`<g><line x1="${pl}" y1="${y(v)}" x2="${o.w-pr}" y2="${y(v)}" stroke="var(--grid)" stroke-width="1"/>
      <text x="${pl-6}" y="${y(v)+3.5}" fill="var(--faint)" font-size="10" text-anchor="end" style="font-variant-numeric:tabular-nums">${v}</text></g>`).join("")}
    ${cats.map((c,i)=>{
      const cx=pl+i*bandW+bandW/2;
      const totalW=series.length*bw+(series.length-1)*2;
      return series.map((s,si)=>{
        const v=+c[s.key]||0;if(v<=0)return "";
        const bx=cx-totalW/2+si*(bw+2),bh=Math.max(2,plotH-(y(v)-pt));
        return `<g class="chbar" tabindex="0" data-tip="${esc(s.label+" · "+c.label+": "+o.fmt(v)+o.unit)}">
          <rect x="${bx}" y="${y(v)}" width="${bw}" height="${bh}" rx="3" fill="${s.color}"/></g>`;}).join("")
        +(i%Math.ceil(cats.length/6||1)===0?`<text x="${cx}" y="${o.h-9}" fill="var(--faint)" font-size="9.5" text-anchor="middle">${esc(c.label)}</text>`:"");
    }).join("")}
    <line x1="${pl}" y1="${pt+plotH}" x2="${o.w-pr}" y2="${pt+plotH}" stroke="var(--axis)" stroke-width="1"/></svg>`;
}
/* 100% stacked bar, one row per category — ordered bands (ordinal ramp) */
function chStacked(rows,bands,opts){
  const o=Object.assign({w:520},opts||{});
  if(isInstrument())return chDotStack(rows,bands,o);
  const rowH=20,h=CH.pad.t+CH.pad.b+rows.length*(rowH+CH.gap);
  /* the trailing "n=" count is right-anchored at the frame edge, so the bar track has
     to stop short of it — otherwise the label sits on top of the last segment */
  const nW=42;
  const plotW=o.w-CH.pad.l-CH.pad.r-nW;
  return `<svg viewBox="0 0 ${o.w} ${h}" width="100%" height="${h}" role="img">
    ${rows.map((r,i)=>{
      const y=CH.pad.t+i*(rowH+CH.gap);
      const total=bands.reduce((a,b)=>a+(+r[b.key]||0),0)||1;
      let cx=CH.pad.l;
      const segs=bands.map(b=>{
        const v=+r[b.key]||0;if(v<=0)return "";
        const sw=(v/total)*plotW,x0=cx;cx+=sw;
        const pct=Math.round(v/total*100);
        return `<g class="chbar" tabindex="0" data-tip="${esc(r.label+" · "+b.label+": "+v+" ("+pct+"%)")}">
          <rect x="${x0}" y="${y}" width="${Math.max(0,sw-2)}" height="${rowH}" rx="3" fill="${b.color}"/>
          ${sw>30?`<text x="${x0+sw/2-1}" y="${y+rowH-6}" fill="#ffffff" stroke="rgba(0,0,0,.4)" stroke-width="2.6" paint-order="stroke" font-size="10.5" font-weight="700" text-anchor="middle">${pct}%</text>`:""}</g>`;}).join("");
      return `<text x="${CH.pad.l-9}" y="${y+rowH-6}" fill="var(--muted)" font-size="11.5" text-anchor="end">${esc(String(r.label).slice(0,18))}</text>`+segs
        +`<text x="${o.w-CH.pad.r}" y="${y+rowH-6}" fill="var(--faint)" font-size="10" text-anchor="end">n=${total}</text>`;
    }).join("")}</svg>`;
}
/* Small multiples: one thin line per status, one panel per row, shared y-scale so
   the panels stay comparable. A stacked area would hide the one thing that matters
   here — which stage is filling up while the others drain. Single pen throughout:
   every panel is labelled, so colour would carry no information and only risk
   another palette that fails on a deuteranope. */
function chTrend(rows,series,opts){
  const o=Object.assign({w:560,rowH:31,labW:106,valW:76,color:"var(--chart-bar)"},opts||{});
  const pad=8,h=pad*2+series.length*o.rowH+13;
  /* Shared scale across the status panels, because comparing them is the whole
     point. A TOTAL is a different quantity an order of magnitude larger, and letting
     it into the shared scale flattens every status line onto the baseline - so those
     keys get their own. Floor of 4 either way: a series that ran 0,1,0 must not draw
     as a full-height mountain. */
  const solo=new Set(o.solo||[]);
  const shared=Math.max(4,...rows.flatMap(r=>series.filter(x=>!solo.has(x.key)).map(x=>+r[x.key]||0)));
  const topFor=k=>solo.has(k)?Math.max(4,...rows.map(r=>+r[k]||0)):shared;
  const plotL=o.labW,plotR=o.w-o.valW,plotW=plotR-plotL;
  const x=i=>rows.length<2?plotL+plotW/2:plotL+(i/(rows.length-1))*plotW;
  const body=series.map((s,si)=>{
    const y0=pad+si*o.rowH,inner=o.rowH-13,mid=y0+o.rowH/2,top=topFor(s.key);
    const y=v=>y0+3+inner-(v/top)*inner;
    const pts=rows.map((r,i)=>({x:x(i),y:y(+r[s.key]||0),v:+r[s.key]||0,l:r.label}));
    const last=pts[pts.length-1].v,prev=pts.length>1?pts[pts.length-2].v:null;
    const d=prev===null?null:last-prev;
    return `<text x="${plotL-9}" y="${mid+3}" fill="var(--muted)" font-size="10.5" text-anchor="end">${esc(String(s.label).slice(0,17))}</text>
      <line x1="${plotL}" y1="${y(0).toFixed(1)}" x2="${plotR}" y2="${y(0).toFixed(1)}" stroke="var(--grid)" stroke-width="1"/>
      <polyline points="${pts.map(p=>p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ")}" fill="none" stroke="${o.color}" stroke-width="1.4" stroke-linejoin="round"/>
      ${pts.map(p=>`<circle class="chbar" tabindex="0" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.4" fill="${o.color}" data-tip="${esc(s.label+" · "+p.l+": "+p.v)}"/>`).join("")}
      ${d===null||d===0?"":`<text x="${o.w-30}" y="${mid+3}" fill="${d>0?"var(--amber)":"var(--green)"}" font-size="10" text-anchor="end" style="font-variant-numeric:tabular-nums">${d>0?"+"+d:d}</text>`}
      <text x="${o.w-4}" y="${mid+4}" fill="var(--txt)" font-size="12.5" text-anchor="end" style="font-variant-numeric:tabular-nums">${last}</text>`;
  }).join("");
  return `<svg viewBox="0 0 ${o.w} ${h}" width="100%" height="${h}" role="img">${body}
    <text x="${plotL}" y="${h-2}" fill="var(--faint)" font-size="9">${esc(rows[0].label)}</text>
    <text x="${plotR}" y="${h-2}" fill="var(--faint)" font-size="9" text-anchor="end">${esc(rows[rows.length-1].label)}</text>
    <text x="${o.w-4}" y="${h-2}" fill="var(--faint)" font-size="9" text-anchor="end">now</text></svg>`;
}
function chLegend(items){
  return `<div class="chlegend">${items.map(i=>`<span><i style="background:${i.color}"></i>${esc(i.label)}</span>`).join("")}</div>`;
}
function chTable(head,rows){
  return `<div class="tbl-wrap" style="margin:8px 0 0"><table><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r=>`<tr>${r.map((c,i)=>`<td${i?' style="font-variant-numeric:tabular-nums"':''}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

