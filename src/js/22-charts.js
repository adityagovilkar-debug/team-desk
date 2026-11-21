/* ===================== CHART PRIMITIVES =====================
   Hand-rolled SVG — no CDN, offline. Magnitude is carried by bar LENGTH, so those
   charts stay one hue; colour is only spent where the job is telling series apart. */
const CH={pad:{l:104,r:16,t:10,b:26},barH:17,gap:9,grpGap:5};
function chAxis(w,h,ticks,fmt){
  return ticks.map(t=>`<g><line x1="${t.x}" y1="${CH.pad.t}" x2="${t.x}" y2="${h-CH.pad.b}" stroke="var(--grid)" stroke-width="1"/>
    <text x="${t.x}" y="${h-CH.pad.b+15}" fill="var(--faint)" font-size="10" text-anchor="middle" style="font-variant-numeric:tabular-nums">${esc(fmt?fmt(t.v):t.v)}</text></g>`).join("");
}
/* `intOnly` keeps counts on whole-number ticks — an axis reading 0 / 0.5 / 1 for
   "tickets closed" is nonsense, and with small data it's most of the axis */
function niceTicks(max,n,intOnly){
  if(max<=0)return [0];
  const raw=max/(n||4),mag=Math.pow(10,Math.floor(Math.log10(raw)));
  let step=[1,2,2.5,5,10].map(m=>m*mag).find(s=>s>=raw)||mag*10;
  if(intOnly)step=Math.max(1,Math.round(step));
  /* Floor the axis at 4 for small counts. Without it a single ticket draws a
     full-width bar, which reads as "maxed out" when it means "one". The axis is
     labelled either way, so this is legibility, not flattery. */
  const top=(intOnly&&max<4)?4:max;
  const out=[];for(let v=0;v<=top+step*0.001;v+=step)out.push(+v.toFixed(6));
  if(out[out.length-1]<top)out.push(+(out[out.length-1]+step).toFixed(6));
  return out;
}
const allInts=a=>a.every(v=>Number.isInteger(v));
/* horizontal bars; series[] optional for grouped (2 teams), else single hue */
