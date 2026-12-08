/* ===================== BENCH LOOK: dots, motion, cockpit =====================
   The default look (Bench's Instrument aesthetic, Paper + Backlit), as in Demand
   Desk. Everything that moves is drawn from the real data file — a dot is a real
   ticket, a ring is a real share of an epic — and all of it switches off with
   Settings → Motion: Off or Windows' "reduce animations". Classic themes don't
   render any of this. */
const DK=(()=>{
  const TAU=Math.PI*2,C={};let MONO="monospace",SANS="sans-serif";
  const KEYS=["paper","paper-2","ink","ink-2","ink-3","ink-4","rule","rule-strong","pen-1","pen-2","pen-3","pen-4","pen-5","pen-6","good","watch","bad","team-portal","team-pnc"];
  const scopes=[];
  function readColors(){const cs=getComputedStyle(document.documentElement);KEYS.forEach(k=>C[k]=cs.getPropertyValue("--"+k).trim());
    MONO=cs.getPropertyValue("--mono").trim()||MONO;SANS=cs.getPropertyValue("--sans").trim()||SANS;scopes.forEach(s=>s.w=0);}
  function dot(ctx,x,y,r,col,a=1){ctx.globalAlpha=a;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();}
  function ring(ctx,x,y,r,col,a=1,lw=1){ctx.globalAlpha=a;ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.stroke();}
  /* gauge: a 240° arc of dots; radius and ink both carry the value */
  function dotArc(ctx,cx,cy,R,frac,n,col,lw=2.1){const a0=.78*Math.PI,sw=1.44*Math.PI,f=Math.max(0,Math.min(1,frac));
    for(let i=0;i<n;i++){const t=i/(n-1),a=a0+sw*t,x=cx+Math.cos(a)*R,y=cy+Math.sin(a)*R;
      if(t<=f+1e-6&&f>0)dot(ctx,x,y,lw*(.75+.25*t/Math.max(f,.01)),col,.45+.55*t/Math.max(f,.01));else dot(ctx,x,y,1.15,C["ink-4"]);}
    const a=a0+sw*f;ctx.globalAlpha=.32;ctx.strokeStyle=col;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*(R-6),cy+Math.sin(a)*(R-6));ctx.stroke();
    dot(ctx,cx+Math.cos(a)*(R-6),cy+Math.sin(a)*(R-6),2.2,col);ring(ctx,cx+Math.cos(a)*(R-6),cy+Math.sin(a)*(R-6),5,col,.3);}
  /* proportion: dots round a circle, filled clockwise from 12 o'clock; unlit dots always drawn */
  function dotRing(ctx,cx,cy,R,frac,n,col,spin=0){for(let i=0;i<n;i++){const t=i/n,a=-Math.PI/2+t*TAU+spin,x=cx+Math.cos(a)*R,y=cy+Math.sin(a)*R;
    if(t<frac)dot(ctx,x,y,1.6+.6*(t/frac),col,.5+.5*(t/frac));else dot(ctx,x,y,1.05,C["ink-4"]);}}
  function label(ctx,text,x,y,{font=SANS,size=9,weight=600,color=C["ink-3"],align="center",base="middle",spacing=0}={}){
    ctx.globalAlpha=1;ctx.fillStyle=color;ctx.font=`${weight} ${size}px ${font}`;ctx.textAlign=align;ctx.textBaseline=base;
    if("letterSpacing" in ctx)ctx.letterSpacing=spacing+"px";ctx.fillText(text,x,y);if("letterSpacing" in ctx)ctx.letterSpacing="0px";}
  function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  /* one requestAnimationFrame loop for every canvas; a canvas that leaves the page drops out */
  /* A chart whose drawing settles says so with data-still="ms" on its canvas (or opts.still):
     once that long after it appears it is left as drawn, and redrawn only on a resize, a
     theme change or wake(). Canvases without it keep animating. */
  function scope(cv,draw,opts={}){if(!cv)return null;const st=opts.still!=null?opts.still:cv.dataset.still!=null?+cv.dataset.still:null;
    const s={cv,draw,ctx:cv.getContext("2d"),w:0,h:0,keep:!!opts.keep,dead:false,born:performance.now(),data:opts.data,still:st,dirty:false};scopes.push(s);return s;}
  /* the share of the way to move this frame, for an easing tuned at 60 fps: frame-rate independent */
  const ease=(dt,k)=>1-Math.pow(1-k,(dt||16.7)/16.7);
  function wake(cv){scopes.forEach(s=>{if(!cv||s.cv===cv)s.dirty=true;});}
  /* one loop, capped like Bench and Demand Desk: 30 frames a second while the window has
     focus, 10 behind other windows, none while hidden. Animations run on elapsed time,
     so a lower rate only looks calmer — it used to redraw at the full screen rate forever. */
  let last=performance.now(),lastDraw=0;
  function frame(t){requestAnimationFrame(frame);
    if(document.hidden){last=t;return;}
    if(t-lastDraw<(document.hasFocus()?1000/30-2:1000/10-2))return;lastDraw=t;
    const dt=Math.min(120,t-last);last=t;const dpr=window.devicePixelRatio||1;
    for(let i=scopes.length-1;i>=0;i--){const s=scopes[i];
      if(s.dead||!s.cv.isConnected){scopes.splice(i,1);continue;}
      if(s.cv.offsetParent===null)continue;
      const w=s.cv.clientWidth,h=s.cv.clientHeight;if(!w||!h)continue;
      if(w!==s.w||h!==s.h){s.w=w;s.h=h;s.cv.width=Math.round(w*dpr);s.cv.height=Math.round(h*dpr);s.fresh=true;}
      if(s.still!=null&&t-s.born>s.still+100&&!s.fresh&&!s.dirty)continue;
      s.ctx.setTransform(dpr,0,0,dpr,0,0);if(!s.keep)s.ctx.clearRect(0,0,w,h);s.ctx.globalAlpha=1;
      try{s.draw(s.ctx,w,h,t,dt,s);}catch(e){console.error(e);s.dead=true;}s.fresh=false;s.dirty=false;}}
  requestAnimationFrame(frame);
  return{TAU,C,readColors,dot,ring,dotArc,dotRing,label,rng,scope,wake,ease,get MONO(){return MONO;},get scopes(){return scopes;}};
})();
const benchOn=()=>document.documentElement.getAttribute("data-theme")==="bench";
/* per-viewer UI preferences (greeting name) — this browser only, never the data file */
function uiPref(k,d){try{const v=localStorage.getItem("teamdesk.ui."+k);return v==null?d:v;}catch(e){return d;}}
function setUiPref(k,v){try{localStorage.setItem("teamdesk.ui."+k,v);}catch(e){}}
/* Motion: Settings choice, or follow Windows' "reduce animations" */
const MOTION_KEY="teamdesk.motion",reducedMQ=matchMedia("(prefers-reduced-motion: reduce)");
function motionPref(){try{return localStorage.getItem(MOTION_KEY)||"auto";}catch(e){return "auto";}}
/* full = Calm (the everyday level), show = Full (27e-motion.js) */
function motionOn(){const p=motionPref();return p==="full"||p==="show"||(p==="auto"&&!reducedMQ.matches);}
function applyMotion(){document.documentElement.classList.toggle("nomotion",!motionOn());document.documentElement.classList.toggle("mo-show",motionPref()==="show");}
reducedMQ.addEventListener("change",applyMotion);
/* my-status → pen: new blue, in progress ochre, blocked red, review violet, done green */
const MY_PEN={new:"var(--pen-2)",progress:"var(--pen-4)",blocked:"var(--pen-1)",review:"var(--pen-5)",done:"var(--pen-3)"};
const MY_CK={new:"pen-2",progress:"pen-4",blocked:"pen-1",review:"pen-5",done:"pen-3"};
const HEALTH_CK={green:"good",amber:"watch",red:"bad",unknown:"ink-3"};
const p2=n=>String(n).padStart(2,"0");
const hashAngle=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return ((h>>>0)%3600)/3600*DK.TAU;};
/* a team keeps its SHAPE as well as its colour — Portal a dot, P&C a ring — so identity never rests on hue alone */
function teamCk(id){const i=state.settings.teams.findIndex(t=>t.id===id);return i===1?"team-pnc":i===0?"team-portal":"ink-3";}
function teamMark(ctx,x,y,id,r=3){const {dot,ring,C}=DK,k=teamCk(id);if(k==="team-pnc")ring(ctx,x,y,r,C[k],1,1.4);else dot(ctx,x,y,r,C[k]);}

/* a change travels to where it lands — e.g. a status change flies to the ticket's card */
function flyDot(fromEl,toEl,color){if(!fromEl||!toEl||!benchOn()||!motionOn())return;
  const a=fromEl.getBoundingClientRect(),b=toEl.getBoundingClientRect();if(!a.width||!b.width)return;
  const f=document.createElement("div");
  f.style.cssText=`position:fixed;z-index:90;pointer-events:none;width:8px;height:8px;border-radius:50%;background:${color};left:${a.left+a.width/2-4}px;top:${a.top+a.height/2-4}px;transition:transform .7s cubic-bezier(.6,.05,.25,1),opacity .7s`;
  document.body.appendChild(f);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{f.style.transform=`translate(${b.left+16-(a.left+a.width/2)}px,${b.top+b.height/2-(a.top+a.height/2)}px) scale(.6)`;}));
  setTimeout(()=>{f.style.opacity="0";},620);setTimeout(()=>f.remove(),820);}
/* content rises in when you arrive somewhere — never on ordinary edits */
function enterPulse(kind){if(!benchOn()||!motionOn())return;const a=document.getElementById("app");
  a.classList.remove("enter-all","enter-detail");void a.offsetWidth;a.classList.add(kind==="detail"?"enter-detail":"enter-all");
  clearTimeout(enterPulse._t);enterPulse._t=setTimeout(()=>a.classList.remove("enter-all","enter-detail"),1100);}
/* the tab indicator slides from the old tab to the new one, even across a re-render */
let lastTind=null;
function placeTabInd(root){if(!benchOn()||!root)return;const tabs=root.querySelector(".tabs");if(!tabs)return;
  let ti=tabs.querySelector(".tind");const on=tabs.querySelector(".tab.active");if(!on)return;
  if(!ti){ti=document.createElement("span");ti.className="tind";tabs.appendChild(ti);}
  const to={l:on.offsetLeft,t:on.offsetTop+on.offsetHeight-2,w:on.offsetWidth};
  if(lastTind&&motionOn()){ti.style.transition="none";ti.style.left=lastTind.l+"px";ti.style.top=lastTind.t+"px";ti.style.width=lastTind.w+"px";void ti.offsetWidth;ti.style.transition="";}
  ti.style.left=to.l+"px";ti.style.top=to.t+"px";ti.style.width=to.w+"px";lastTind=to;}

/* ---------- title bar: animated wordmark + clock · icon rail · status bar ---------- */
{const m=document.getElementById("mark");if(m)for(let i=0;i<9;i++)m.appendChild(document.createElement("i"));}
/* "Working" (Instrument v2): the wordmark holds still while nothing is happening and traces a
   snake path (120 ms a step) only while something real is in progress — a save, writing the
   readable copy. Twinkling at rest said "busy" when nothing was. */
let markWork=0,markUntil=0,markStep=0;const MARK_PATH=[0,1,2,5,4,3,6,7,8];
setInterval(()=>{const m=[...document.querySelectorAll("#mark i")];if(!m.length)return;
  if((markWork>0||Date.now()<markUntil)&&benchOn()&&motionOn()&&!document.hidden){markStep=(markStep+1)%9;
    m.forEach((x,i)=>{const age=(markStep-MARK_PATH.indexOf(i)+9)%9;x.classList.toggle("on",age<4);x.style.opacity=age<4?String(1-age*.22):"";});}
  else if(markStep!==-1){markStep=-1;m.forEach((x,i)=>{x.style.opacity="";x.classList.toggle("on",i===0||i===4||i===8);});}},120);
function markWorking(on){markWork=Math.max(0,markWork+(on?1:-1));if(on)markUntil=Math.max(markUntil,Date.now()+700);}
function markSaved(){lastWriteAt=Date.now();markUntil=Date.now()+900;}
function greetText(){const h=new Date().getHours(),n=uiPref("userName","").trim();
  return (h<5?"Up late":h<12?"Good morning":h<17?"Good afternoon":"Good evening")+(n?", "+n:"")+".";}
setInterval(()=>{const d=new Date(),hc=document.getElementById("hclock");
  if(hc)hc.textContent=`${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const bc=document.getElementById("ckClock");if(bc)bc.textContent=":"+p2(d.getSeconds());
  const g=document.getElementById("ckGreet");if(g)g.textContent=greetText();
  const stm=document.getElementById("syncTimer");if(stm){const sx=activeSync();if(sx)stm.textContent=syncElapsed(sx);}
  updateSb();},1000);
function syncRail(){const r=document.getElementById("rail");if(!r)return;
  const eff=document.getElementById("railEffort"),pf=document.getElementById("railPerf");
  if(eff)eff.classList.toggle("hide",!vendorTeams().length);
  if(pf)pf.classList.toggle("hide",!(vendorTeams().length>0||state.incidents.length>0));
  r.querySelectorAll(".rb[data-view]").forEach(b=>b.classList.toggle("on",b.dataset.view===view));
  const b=r.querySelector(`.rb[data-view="${view}"]`),ind=document.getElementById("railInd");
  if(b&&ind&&benchOn()){ind.style.transform=`translateY(${b.offsetTop+6}px)`;ind.style.background=getComputedStyle(b).getPropertyValue("--pen");}
  const set=(id,n)=>{const el=document.getElementById(id);if(el)el.textContent=n?String(n):"";};
  set("rcSync",state.syncs.filter(s=>!s.closed).length);
  set("rcTickets",state.tickets.filter(isOpen).length);
  set("rcEffort",pendingApprovals().length+pendingEfforts().length);
  set("rcRisks",state.risks.filter(riskNeedsReview).length);
  set("rcKnow",state.settings.teams.reduce((n,tm)=>n+openMentions(tm.id).length,0));}
/* status bar: which file, whether it's saved, and when auto-save will write */
function updateSb(){if(!benchOn())return;const f=document.getElementById("sbFile"),a=document.getElementById("sbAuto"),c=document.getElementById("sbCount"),r=document.getElementById("sbRight");if(!f)return;
  f.textContent=fileHandle?fileHandle.name:(savedHandle?"file not linked — 🔌 Reconnect in the title bar":"no data file yet — 💾 Save to choose one");f.className=fileHandle?"":"warn";
  let txt,cls="";
  if(diskConflict){txt="⚠ auto-save paused — the file changed on disk";cls="bad";}
  else if(pendingEncrypted){txt="🔒 locked";}
  else if(dirty){cls="warn";const due=autoSaveDue&&fileHandle&&state.settings.autosave&&supportsFS;
    if(due&&Date.now()<autoSaveDue+3000){const s=Math.max(0,Math.ceil((autoSaveDue-Date.now())/1000));txt=s?`● unsaved · autosave in ${s} s`:"● saving…";}else txt="● unsaved";}
  else if(lastWriteAt){const d=new Date(lastWriteAt);txt=`✓ ${lastSaveAuto?"auto-saved":"saved"} ${p2(d.getHours())}:${p2(d.getMinutes())}`;}
  else txt=state.settings.autosave?"autosave on":"autosave off";
  a.textContent=txt;a.className=cls;
  c.textContent=`${state.tickets.length} tickets · ${state.epics.length} epics · ${state.people.length} people · ${state.syncs.length} syncs`;
  r.textContent=(state.settings.encryption?"🔒 encrypted · ":"")+"team desk · data v"+state.version;}

