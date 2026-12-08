/* ===================== INSTRUMENT v2 =====================
   Ported from Demand Desk (which took it from Bench's dots.js "V2" section). Every piece carries
   a value or a state, and every one resolves to its final frame when motion is off:
   a 5×7 dot-matrix readout (and a wipe when it changes), a rail timeline, a dot calendar,
   a knob, an ID that decodes as it arrives, and segmented controls whose indicator slides. */
const V2=(()=>{const {dot,ring,label}=DK,cl=v=>v<0?0:v>1?1:v,still=()=>!motionOn();
  /* matrix readout: a 5×7 dot font; unlit cells always drawn. ';' is a blank colon for blinking a clock */
  const F={"0":["01110","10001","10011","10101","11001","10001","01110"],"1":["00100","01100","00100","00100","00100","00100","01110"],"2":["01110","10001","00001","00010","00100","01000","11111"],
    "3":["11110","00001","00001","01110","00001","00001","11110"],"4":["00010","00110","01010","10010","11111","00010","00010"],"5":["11111","10000","11110","00001","00001","10001","01110"],
    "6":["00110","01000","10000","11110","10001","10001","01110"],"7":["11111","00001","00010","00100","01000","01000","01000"],"8":["01110","10001","10001","01110","10001","10001","01110"],
    "9":["01110","10001","10001","01111","00001","00010","01100"],":":["0","0","1","0","1","0","0"],";":["0","0","0","0","0","0","0"],".":["0","0","0","0","0","0","1"],
    "-":["000","000","000","111","000","000","000"],"+":["000","000","010","111","010","000","000"]," ":["000","000","000","000","000","000","000"]};
  const lay=new Map();
  function matrixLayout(str){str=String(str);if(lay.has(str))return lay.get(str);let cols=0;const on=new Set();
    for(const ch of str){const g=F[ch]||F[" "];for(let r=0;r<7;r++)for(let k=0;k<g[r].length;k++)if(g[r][k]==="1")on.add((cols+k)+","+r);cols+=g[0].length+1;}
    const L={cols:Math.max(0,cols-1),on};if(lay.size>300)lay.clear();lay.set(str,L);return L;}
  function matrixText(c,C,str,x,y,cell,col){const L=matrixLayout(str),lit=cell*.4,off=Math.max(.6,cell*.11);
    for(let k=0;k<L.cols;k++)for(let r=0;r<7;r++){const px=x+k*cell+cell/2,py=y+r*cell+cell/2;if(L.on.has(k+","+r))dot(c,px,py,lit,col);else dot(c,px,py,off,C["ink-4"]);}
    return L.cols*cell;}
  /* matrix wipe: the old value flips to the new in a diagonal wave (16 ms a cell), the wavefront in a pen */
  function matrixWipe(c,C,from,to,x,y,cell,age,col,wave){const A=matrixLayout(from),B=matrixLayout(to),cols=Math.max(A.cols,B.cols),lit=cell*.4,off=Math.max(.6,cell*.11);if(still())age=1e9;
    for(let k=0;k<cols;k++)for(let r=0;r<7;r++){const o0=A.on.has(k+","+r),o1=B.on.has(k+","+r),lp=cl((age-(k+r)*16)/220);let v=o1?1:0;
      if(o0!==o1)v=lp<.5?(o0?1-2*lp:0):(o1?2*lp-1:0);const px=x+k*cell+cell/2,py=y+r*cell+cell/2,front=lp>0&&lp<1;
      if(v>.02)dot(c,px,py,off+(lit-off)*v,front?wave:col);else dot(c,px,py,off,front?wave:C["ink-4"],front?.6:1);}}
  /* dot calendar: weeks as columns (Mon on top); size + ink = the amount; 0 = ghost, null = not a working day; ring = today */
  const M3=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  function dotCalendar(c,C,x0,y0,w,h,vals,col){const end=new Date(),tr=(end.getDay()+6)%7,weeks=Math.ceil((vals.length+6-tr)/7)||1,L=20,T=16,cell=Math.min((w-L)/weeks,(h-T)/7);
    const start=new Date(end);start.setDate(end.getDate()-tr-7*(weeks-1));
    for(let i=0;i<weeks;i++){const d=new Date(start);d.setDate(start.getDate()+7*i);if(d.getDate()<=7)label(c,M3[d.getMonth()],x0+L+i*cell,y0+6,{size:7.5,align:"left",spacing:1,color:C["ink-3"]});
      for(let j=0;j<7;j++){const x=x0+L+i*cell+cell/2,y=y0+T+j*cell+cell/2,back=(weeks-1-i)*7+(tr-j),v=vals[vals.length-1-back];
        if(back<0){dot(c,x,y,.55,C["ink-4"],.5);continue;}
        if(v==null)ring(c,x,y,1.4,C["ink-4"]);else if(!v)dot(c,x,y,.8,C["ink-4"]);else dot(c,x,y,1+(cell*.38-1)*Math.sqrt(cl(v)),col,.35+.65*cl(v));
        if(back===0)ring(c,x,y,cell*.48,C.ink,.9);}}
    ["M","W","F"].forEach((t,k)=>label(c,t,x0+4,y0+T+k*2*cell+cell/2,{size:7.5,align:"left",color:C["ink-3"]}));}
  /* rail timeline: solid = done, pen + slow pulse = now, hollow = ahead; date above, stage below */
  function rail(c,C,x0,x1,y,st,cur,col,t){const n=st.length,X=i=>n<2?x0:x0+(x1-x0)*i/(n-1),xc=cur<0?x0-1:X(Math.min(cur,n-1));
    for(let x=x0;x<=x1;x+=4)dot(c,x,y,x<=xc?1.1:.8,x<=xc?C.ink:C["ink-4"]);
    st.forEach((s,i)=>{const x=X(i),pen=s.pen||col;
      if(i<cur){dot(c,x,y,3.3,s.pen?pen:C.ink);}
      else if(i===cur){dot(c,x,y,3.8,pen);if(!still()){const p=(t%1800)/1800;ring(c,x,y,4.5+p*10,pen,(1-p)*.6);}}
      else{dot(c,x,y,3.6,C.paper);ring(c,x,y,3.3,C["ink-3"]);}
      label(c,String(s.label).toUpperCase(),x,y+20,{size:8,color:s.pen?pen:i===cur?C.ink:C["ink-3"],spacing:1.2});
      if(s.date)label(c,s.date,x,y-18,{font:DK.MONO,size:9.5,weight:500,color:i<=cur?C["ink-2"]:C["ink-4"]});});}
  /* knob: a dot gauge you turn by dragging, scrolling or the arrow keys */
  function dotKnob(c,C,cx,cy,R,frac,col,{value="",name=""}={}){const n=27,a0=.78*Math.PI,sw=1.44*Math.PI,f=cl(frac);
    for(let i=0;i<n;i++){const t=i/(n-1),a=a0+sw*t,x=cx+Math.cos(a)*R,y=cy+Math.sin(a)*R;if(t<=f+1e-6&&f>0)dot(c,x,y,1.6+.5*t,col,.45+.55*t/Math.max(f,.01));else dot(c,x,y,1.05,C["ink-4"]);}
    ring(c,cx,cy,R-10,C["rule-strong"]);const a=a0+sw*f;dot(c,cx+Math.cos(a)*(R-15),cy+Math.sin(a)*(R-15),2,C.ink);
    label(c,String(value),cx,cy-1,{font:DK.MONO,size:14,color:C.ink});if(name)label(c,String(name).toUpperCase(),cx,cy+13,{size:7,spacing:1.4,color:C["ink-3"]});}
  function bindKnob(cv,get,set,step){let drag=null;cv.tabIndex=0;cv.style.touchAction="none";cv.style.cursor="ns-resize";
    cv.addEventListener("pointerdown",e=>{drag={y:e.clientY,v:get()};cv.setPointerCapture(e.pointerId);});
    cv.addEventListener("pointermove",e=>{if(drag)set(cl(drag.v+(drag.y-e.clientY)/140));});
    cv.addEventListener("pointerup",()=>drag=null);
    cv.addEventListener("wheel",e=>{e.preventDefault();set(cl(get()-Math.sign(e.deltaY)*step));},{passive:false});
    cv.addEventListener("keydown",e=>{const d={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!d)return;e.preventDefault();set(cl(get()+d*step));});}
  /* decode: an ID arrives as glyphs that settle one character every 40 ms */
  const G="#%&*+=-:/<>0123456789ABCDEFX";
  function decode(el,text,ms=40){if(el._dec)cancelAnimationFrame(el._dec);if(still()){el.textContent=text;return;}const t0=performance.now();
    const step=now=>{const k=Math.floor((now-t0)/ms);el.textContent=text.slice(0,k)+[...text.slice(k)].map(ch=>ch===" "?" ":G[(Math.random()*G.length)|0]).join("");
      if(k>=text.length){el.textContent=text;el._dec=0;}else el._dec=requestAnimationFrame(step);};el._dec=requestAnimationFrame(step);}
  /* segmented controls: the underline slides from the old choice to the new one, across a re-render */
  const segPos={};
  function segSlide(){document.querySelectorAll(".seg[id]").forEach(sg=>{let ind=sg.querySelector(":scope>.sgi");if(!ind){ind=document.createElement("span");ind.className="sgi";sg.prepend(ind);sg.classList.add("has-sgi");}
    const on=sg.querySelector("button.on");if(!on){ind.style.opacity="0";return;}ind.style.opacity="1";ind.style.background=getComputedStyle(on).getPropertyValue("--pen")||"var(--ink)";
    const to={x:on.offsetLeft,w:on.offsetWidth},from=segPos[sg.id];segPos[sg.id]=to;
    if(from&&!still()&&(from.x!==to.x||from.w!==to.w)){ind.style.transition="none";ind.style.width=from.w+"px";ind.style.transform=`translateX(${from.x}px)`;void ind.offsetWidth;ind.style.transition="";}
    ind.style.width=to.w+"px";ind.style.transform=`translateX(${to.x}px)`;});}
  return{matrixLayout,matrixText,matrixWipe,dotCalendar,rail,dotKnob,bindKnob,decode,segSlide};})();

/* ---------- the ETA ledger as a rail: each date they gave, in the order they gave it ----------
   above: the date promised · below: given, or SLIPPED (pushed later) in the bad pen.
   The current one pulses while it's still ahead; once it has passed it's drawn in the bad pen. */
function etaRailHTML(t,id){const ps=promisesInOrder(t).filter(p=>p.eta);if(ps.length<2)return "";
  return `<canvas class="etarail" id="${id}" title="Every ETA they gave, in order — a red one was pushed later than the one before"></canvas>`;}
function mountEtaRail(host,t,id){const cv=host.querySelector("#"+id);if(!cv)return;const ps=promisesInOrder(t).filter(p=>p.eta).slice(-6);
  const miss=promiseMissed(t);
  DK.scope(cv,(c,w,h,tm)=>{const C=DK.C,st=ps.map((p,i)=>{const slip=i>0&&p.eta>ps[i-1].eta;
      return {date:fmtDate(p.eta).slice(0,5),label:slip?"slipped":(i?"given ":"first ")+fmtDate(p.givenOn).slice(0,5),pen:slip?C.bad:(i===ps.length-1&&miss?C.bad:null)};});
    V2.rail(c,C,30,w-34,h/2+2,st,st.length-1,miss?C.bad:C["pen-2"],tm);},{still:t.myStatus==="done"?1200:null});}

/* ---------- calls in 26 weeks: a dot per day, its size the tickets covered in that team's sync ---------- */
function callsCalHTML(team){return `<canvas class="callcal" data-callcal="${esc(team)}" title="The last 26 weeks — a dot per weekday, sized by the tickets covered in a ${esc(teamOf(team).name)} sync that day"></canvas>`;}
function mountCallCals(host){host.querySelectorAll("[data-callcal]").forEach(cv=>{const team=cv.dataset.callcal,days=182,by=new Map();
  state.syncs.forEach(s=>{if(s.team!==team)return;const n=s.covered.filter(c=>c.done).length||1;by.set(s.date,(by.get(s.date)||0)+n);});
  const max=Math.max(1,...by.values()),vals=[];
  for(let i=days-1;i>=0;i--){const d=addDays(-i),dw=new Date(d+"T00:00:00").getDay();vals.push(dw===0||dw===6?(by.has(d)?by.get(d)/max:null):(by.get(d)||0)/max);}
  DK.scope(cv,(c,w,h)=>{const C=DK.C;V2.dotCalendar(c,C,0,0,w,h,vals,C[teamCk(team)]||C.ink);},{still:600});});}

/* ---------- after every render: slide the segments; decode a ticket's or an epic's ID the first time it opens ---------- */
let v2Last="",v2Mo=0;
/* a zero-delay timeout, not requestAnimationFrame: rAF doesn't run while the window is hidden,
   and the indicator must be in place whenever the page is next looked at */
{const d=document.getElementById("main");if(d)new MutationObserver(()=>{if(!v2Mo)v2Mo=setTimeout(()=>{v2Mo=0;try{V2.segSlide();v2Decode();}catch(e){console.error(e);}},0);}).observe(d,{childList:true,subtree:true});}
function v2Decode(){const key=view==="tickets"?"t:"+activeId:view==="epics"?"e:"+activeEpicId:"";if(!key||key===v2Last)return;
  const el=document.querySelector("#detail .bhead .bh-no>span:first-child");if(!el)return;v2Last=key;V2.decode(el,el.textContent);}
