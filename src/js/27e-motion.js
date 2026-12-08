/* ===================== MOTION =====================
   Ported from Demand Desk. The "Full" motion level (⋯ → Motion). Everything here moves because
   something happened or a value changed: the page powers on, a workspace sweeps in, readouts
   roll to their new value, a covered ticket flies into the call's covered dots, a ticked agenda
   item flies to the agenda's count, a save ripples across the dot grid. Calm and Off leave all
   of it out. Replay — a period played back as a short film — is a button, so it works at any
   level. Nothing here changes data. */
const motionShow=()=>motionPref()==="show";
const MO={boot:false,view:null,vals:new Map(),origin:null,cov:null,raf:0};

/* ---------- power-on: the Today page draws itself, once per session ---------- */
function moPowerOn(){const root=document.querySelector(".ck-in");if(!root)return;
  const els=[...root.querySelectorAll(":scope>.ck-unit,:scope>.ck-sech,.ck-tiles>.ck-unit,.ck-grid>.ck-unit,.dash-grid>.dashcard")];
  els.forEach((el,i)=>el.animate([{clipPath:"inset(0 100% 0 0)",opacity:.25},{clipPath:"inset(0 0 0 0)",opacity:1}],{duration:560,delay:Math.min(1500,85*i),easing:"cubic-bezier(.2,.8,.2,1)",fill:"backwards"}));
  const m=document.getElementById("main");if(!m)return;const r=m.getBoundingClientRect(),l=document.createElement("i");l.className="mo-scanh";l.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px`;document.body.appendChild(l);
  l.animate([{transform:"translateY(0)",opacity:.9},{transform:`translateY(${r.height}px)`,opacity:.15}],{duration:1300,easing:"cubic-bezier(.3,0,.3,1)"}).onfinish=()=>l.remove();}
/* ---------- a workspace sweeps in behind a scan line ---------- */
function moScan(){const m=document.getElementById("main");if(!m)return;const r=m.getBoundingClientRect(),l=document.createElement("i");l.className="mo-scanv";l.style.cssText=`left:${r.left}px;top:${r.top}px;height:${r.height}px`;document.body.appendChild(l);
  l.animate([{transform:"translateX(0)",opacity:.9},{transform:`translateX(${r.width}px)`,opacity:.2}],{duration:440,easing:"cubic-bezier(.4,0,.2,1)"}).onfinish=()=>l.remove();
  m.animate([{clipPath:"inset(0 100% 0 0)"},{clipPath:"inset(0 0 0 0)"}],{duration:440,easing:"cubic-bezier(.4,0,.2,1)"});}
/* ---------- readouts roll to their new value ---------- */
const MO_ROLL="#main .bro-i .v,#main .ck-tile .ft>span:first-child,#main .ck-sub b,#main .sh-cov .v,#main .ck-sech .ck-lbl";
function moRoll(boot){const ctx=[view,view==="tickets"?activeId:view==="epics"?activeEpicId:view==="sync"?activeSyncId:view==="people"?activePersonId:""].join("|");
  document.querySelectorAll(MO_ROLL).forEach((el,i)=>{const tn=el.firstChild;if(!tn||tn.nodeType!==3||el._roll)return;const m=/^(\D*?)(\d+(?:\.\d+)?)(\s*\D*)$/.exec(tn.nodeValue);if(!m)return;
    const lab=((el.parentElement.querySelector(".k")||{}).textContent||"")+(m[1]||""),key=ctx+"|"+lab+"|"+(lab?"":i),val=+m[2],prev=MO.vals.get(key);MO.vals.set(key,val);
    const from=boot?0:prev;if(from==null||from===val)return;const dec=(m[2].split(".")[1]||"").length,t0=performance.now(),dur=boot?1100:560;el._roll=1;
    const step=now=>{const p=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-p,3);tn.nodeValue=m[1]+(from+(val-from)*e).toFixed(dec)+m[3];if(p<1)requestAnimationFrame(step);else el._roll=0;};requestAnimationFrame(step);});}
/* ---------- a dot that flies from where something happened to where it counts ---------- */
function moFly(x0,y0,to,col,done){if(!to)return;const r=to.getBoundingClientRect(),x1=r.left+r.width/2,y1=r.top+r.height/2,mx=(x0+x1)/2,my=Math.min(y0,y1)-70;
  for(let i=0;i<6;i++){const d=document.createElement("i");d.className="mo-dot";d.style.cssText=`background:${col};width:${9-i}px;height:${9-i}px;opacity:${1-i*.15}`;document.body.appendChild(d);
    d.animate([{transform:`translate(${x0}px,${y0}px)`},{transform:`translate(${mx}px,${my}px)`,offset:.5},{transform:`translate(${x1}px,${y1}px) scale(.6)`}],{duration:760,delay:i*42,easing:"cubic-bezier(.3,.1,.2,1)",fill:"both"})
      .onfinish=()=>{d.remove();if(!i){to.classList.remove("mo-ping");void to.offsetWidth;to.classList.add("mo-ping");if(done)done();}};}}
/* remember where a cover or a tick happened; fly once the page shows the result */
function moMark(el,kind){if(!motionShow()||!el)return;const r=el.getBoundingClientRect(),dot=el.closest(".ag-row")&&el.closest(".ag-row").querySelector(":scope>i");
  MO.origin={kind,x:r.left+Math.min(r.width/2,120),y:r.top+r.height/2,col:dot?getComputedStyle(dot).backgroundColor:"var(--good)",t:Date.now(),
    cov:document.querySelectorAll(".sh-dots i.on").length,ag:document.querySelectorAll(".ag-row").length};}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#cap-save,[data-gecov],#ge-saveall,[data-agb]");if(!b||(b.id==="cap-save"&&b.dataset.covered==="1"))return;
  moMark(b,b.dataset.agb!=null?"agenda":"cover");},true);
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.ctrlKey&&e.target&&e.target.id==="cap-said"){const b=document.getElementById("cap-save");if(b&&b.dataset.covered!=="1")moMark(b,"cover");}},true);
function moLand(){const o=MO.origin;if(!o)return;if(Date.now()-o.t>8000){MO.origin=null;return;}if(document.querySelector("#modalRoot .modal-bg,.ask-bg"))return;
  if(o.kind==="cover"){const on=[...document.querySelectorAll(".sh-dots i.on")];if(on.length<=o.cov)return;MO.origin=null;moFly(o.x,o.y,on[on.length-1],"var(--good)");}
  else{if(document.querySelectorAll(".ag-row").length>=o.ag)return;MO.origin=null;const lb=[...document.querySelectorAll(".ck-sech .ck-lbl")].find(x=>/Agenda/.test(x.textContent));moFly(o.x,o.y,lb,o.col);}}
/* ---------- a save sends one ring across the dot grid ---------- */
function moRipple(el){if(!el||document.hidden)return;const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,cv=document.createElement("canvas"),W=innerWidth,H=innerHeight,dpr=window.devicePixelRatio||1;
  cv.className="mo-rip";cv.width=W*dpr;cv.height=H*dpr;document.body.appendChild(cv);const c=cv.getContext("2d");c.scale(dpr,dpr);
  const max=Math.hypot(Math.max(cx,W-cx),Math.max(cy,H-cy)),t0=performance.now(),P=20,band=38,col=DK.C["pen-2"]||"#1B4FA0";
  const step=now=>{const p=(now-t0)/1200;if(p>=1){cv.remove();return;}const R=p*max;c.clearRect(0,0,W,H);c.fillStyle=col;
    for(let x=Math.max(0,Math.floor((cx-R-band)/P)*P);x<=Math.min(W,cx+R+band);x+=P)for(let y=Math.max(0,Math.floor((cy-R-band)/P)*P);y<=Math.min(H,cy+R+band);y+=P){
      const d=Math.hypot(x-cx,y-cy)-R;if(d>-band&&d<band){const k=1-Math.abs(d)/band;c.globalAlpha=k*(1-p)*.8;c.beginPath();c.arc(x,y,.8+k*2,0,6.2832);c.fill();}}
    requestAnimationFrame(step);};requestAnimationFrame(step);}
{const saved=markSaved;markSaved=function(){saved();if(motionShow())moRipple(document.getElementById("btnSave"));};}

/* ---------- after anything is drawn ---------- */
function motionAfterRender(){document.documentElement.classList.toggle("mo-show",motionShow());
  if(!motionShow()){MO.view=view;MO.boot=true;return;}
  const first=!MO.boot;if(first){MO.boot=true;if(view==="today"&&contentCount()>0&&document.querySelector(".ck-in"))moPowerOn();}else if(MO.view!==view)moScan();
  MO.view=view;moRoll(first);moLand();}
{const d=document.getElementById("main");if(d)new MutationObserver(()=>{if(!MO.raf)MO.raf=requestAnimationFrame(()=>{MO.raf=0;try{motionAfterRender();}catch(e){console.error(e);}});}).observe(d,{childList:true,subtree:true});}

/* ===================== REPLAY — a period played back as a short film =====================
   A dot per day, sized by what was captured that day (updates, ETAs, hurdles), coloured by the
   team it was mostly about; the counters climb as the days pass; the last few events scroll by. */
function replayData(from,to){if(to>todayStr())to=todayStr();const days=[];for(let d=from;d<=to&&days.length<800;d=addDays(1,d))days.push(d);
  const act=new Map(),tm=new Map(),inP=d=>d&&d>=from&&d<=to,bump=(d,team,n)=>{act.set(d,(act.get(d)||0)+n);const m=tm.get(d)||{};m[team]=(m[team]||0)+n;tm.set(d,m);};
  const ev=[];
  state.tickets.forEach(t=>{const lbl=t.ticketId||clip(t.title,30);
    t.updates.forEach(u=>{const d=dstr(new Date(u.ts));if(inP(d))bump(d,t.team,1);});
    if(inP(t.raisedDate))ev.push({d:t.raisedDate,k:"new",tx:"Raised "+lbl+" — "+clip(t.title,50)});
    if(isClosed(t)&&inP(t.closedDate))ev.push({d:t.closedDate,k:"done",tx:"Closed "+lbl});
    promisesInOrder(t).forEach((p,i,arr)=>{if(!inP(p.givenOn))return;bump(p.givenOn,t.team,1);
      if(i&&p.eta&&arr[i-1].eta&&p.eta>arr[i-1].eta)ev.push({d:p.givenOn,k:"slip",tx:lbl+" slipped to "+fmtDate(p.eta)});});
    t.hurdles.forEach(h=>{if(inP(h.raisedOn)){bump(h.raisedOn,t.team,1);ev.push({d:h.raisedOn,k:"hurdle",tx:"Hurdle on "+lbl+" — "+clip(h.text||HURDLE_KINDS[h.kind].label,50)});}});});
  /* a call counts: each ticket covered in it is something captured that day */
  state.syncs.forEach(s=>{if(!inP(s.date))return;const n=s.covered.filter(c=>c.done).length;if(n)bump(s.date,s.team,n);
    if(s.closed)ev.push({d:s.date,k:"sync",tx:(s.title||teamOf(s.team).name+" sync")+" — "+n+" covered"});});
  state.mentions.forEach(m=>{if(inP(m.mentionedOn))ev.push({d:m.mentionedOn,k:"note",tx:"Incident — "+clip(m.title||"(unnamed)",60)});});
  state.incidents.forEach(x=>{if(inP(x.date))ev.push({d:x.date,k:"fail",tx:"Failure logged — "+clip(x.title||"(untitled)",60)});});
  const pen=new Map();tm.forEach((m,d)=>{const top=Object.entries(m).sort((a,b)=>b[1]-a[1])[0][0];pen.set(d,teamCk(top));});
  ev.sort((a,b)=>a.d.localeCompare(b.d));return {days,act,pen,ev};}
const RP_KIND={new:["pen-2","Raised"],done:["pen-3","Closed"],slip:["pen-1","ETAs slipped"],hurdle:["pen-4","Hurdles"],sync:["pen-5","Syncs held"],note:["pen-6","Incidents noted"]};
function openReplay(from,to,title){const D=replayData(from,to),N=D.days.length;if(!N){toast("Nothing in that period yet",true);return;}
  const ov=document.createElement("div");ov.className="rp-bg";
  ov.innerHTML=`<canvas></canvas><div class="rp-bar"><span class="rp-t">Replay · ${esc(title)}</span><button class="sm" id="rpAgain">↻ Again</button><button class="sm primary" id="rpClose">Close</button></div>`;
  document.body.appendChild(ov);const cv=ov.querySelector("canvas"),c=cv.getContext("2d"),C=DK.C,dur=Math.max(6500,Math.min(16000,N*48));let t0=performance.now(),raf=0,dead=false;
  const max=Math.max(1,...D.act.values()),cum=[];{let a=0,i=0;const k={new:0,done:0,slip:0,hurdle:0,sync:0,note:0,fail:0};D.days.forEach(d=>{a+=D.act.get(d)||0;while(i<D.ev.length&&D.ev[i].d<=d){k[D.ev[i].k]++;i++;}cum.push({a,ei:i,...k});});}
  const mono=DK.MONO,L=(tx,x,y,o)=>DK.label(c,tx,x,y,o),mon=d=>{const x=new Date(d+"T00:00:00");x.setDate(x.getDate()-((x.getDay()+6)%7));return dstr(x);};
  const first=mon(D.days[0]),wkOf=d=>Math.floor(Math.round((new Date(d+"T00:00:00")-new Date(first+"T00:00:00"))/864e5)/7),weeks=wkOf(D.days[N-1])+1;
  const draw=now=>{if(dead)return;const dpr=window.devicePixelRatio||1,W=ov.clientWidth,H=ov.clientHeight;if(cv.width!==W*dpr||cv.height!==H*dpr){cv.width=W*dpr;cv.height=H*dpr;}
    c.setTransform(dpr,0,0,dpr,0,0);c.globalAlpha=1;c.fillStyle=C.paper;c.fillRect(0,0,W,H);
    const p=Math.min(1,(now-t0)/dur),fp=p*N,di=Math.min(N-1,Math.floor(fp)),S=cum[di],pad=Math.max(36,W*.06),side=Math.min(300,W*.24),gx=pad,gw=W-pad*2-side-30,top=150;
    L(String(title).toUpperCase(),pad,62,{size:10,spacing:2.4,align:"left",color:C["ink-3"]});
    L(new Date(D.days[di]+"T00:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"long",year:"numeric"}),pad,100,{font:mono,size:30,weight:500,align:"left",color:C.ink});
    const cell=Math.max(9,Math.min(gw/weeks,(H-top-230)/7,64)),ox=gx+(gw-cell*weeks)/2;
    ["M","T","W","T","F","S","S"].forEach((d,r)=>L(d,ox-14,top+r*cell+cell/2,{size:8,color:C["ink-3"]}));
    D.days.forEach((d,j)=>{const wk=wkOf(d),r=(new Date(d+"T00:00:00").getDay()+6)%7,x=ox+wk*cell+cell/2,y=top+r*cell+cell/2,age=fp-j,a=D.act.get(d)||0;
      if(d.slice(8)==="01"||(j===0&&+d.slice(8)<=20))L(new Date(d+"T00:00:00").toLocaleDateString("en-GB",{month:"short"}).toUpperCase(),x,top-14,{size:8,spacing:1.4,color:C["ink-3"]});
      if(age<0||!a){DK.dot(c,x,y,age<0?1:1.3,C["ink-4"],age<0?.7:1);return;}
      const k=Math.min(1,age/1.6),e=1-Math.pow(1-k,3),R=Math.min(cell*.34,cell*.07+Math.sqrt(a/max)*cell*.27),col=C[D.pen.get(d)]||C["pen-2"];
      DK.dot(c,x,y,R*(k<1?e*1.25-(e*.25*k):1),col,.92);if(k<1)DK.ring(c,x,y,R+10*k,col,(1-k)*.6);});
    {const d=D.days[di],r=(new Date(d+"T00:00:00").getDay()+6)%7;DK.ring(c,ox+wkOf(d)*cell+cell/2,top+r*cell+cell/2,Math.min(cell*.5,14),C.ink,.9,1.2);}
    const sx=W-pad-side;let sy=top+6;c.globalAlpha=1;
    L("THINGS CAPTURED",sx,sy,{size:9,spacing:2,align:"left",color:C["ink-3"]});
    {const prev=di?cum[di-1].a:0,v=prev+(S.a-prev)*(fp-di),str=String(Math.round(v)),cellM=Math.min(7,side/(V2.matrixLayout(str).cols+1));V2.matrixText(c,C,str,sx,sy+14,cellM,C.ink);sy+=14+cellM*8+22;}
    Object.entries(RP_KIND).forEach(([k,[pn,lb]])=>{DK.dot(c,sx+4,sy,3.2,C[pn]);L(lb.toUpperCase(),sx+16,sy,{size:9,spacing:1.6,align:"left",color:C["ink-3"]});L(String(S[k]),sx+side-4,sy,{font:mono,size:20,weight:500,align:"right",color:C.ink});sy+=34;});
    const ty=H-150;L("AS IT HAPPENED",pad,ty-22,{size:9,spacing:2,align:"left",color:C["ink-3"]});
    for(let n=0;n<4;n++){const e=D.ev[S.ei-1-n];if(!e)break;const a=1-n*.24,kk=RP_KIND[e.k]||["pen-1"];DK.dot(c,pad+4,ty+n*24,3,C[kk[0]],a);
      L(fmtDate(e.d).slice(0,5),pad+16,ty+n*24,{font:mono,size:10.5,weight:400,align:"left",color:C["ink-3"]});c.globalAlpha=a;L(e.tx,pad+68,ty+n*24,{size:13,weight:n?400:600,align:"left",color:C.ink});c.globalAlpha=1;}
    for(let x=pad;x<W-pad;x+=8)DK.dot(c,x,H-36,x<pad+(W-pad*2)*p?1.6:.9,x<pad+(W-pad*2)*p?C.ink:C["ink-4"]);
    if(p<1)raf=requestAnimationFrame(draw);else L(`${N} days · ${S.a} things captured · ${S.done} closed · ${S.slip} slips · ${S.sync} syncs`,W-pad,100,{font:mono,size:12,weight:400,align:"right",color:C["ink-2"]});};
  const close=()=>{dead=true;cancelAnimationFrame(raf);document.removeEventListener("keydown",key,true);ov.remove();};
  const key=e=>{if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();close();}};document.addEventListener("keydown",key,true);
  ov.querySelector("#rpClose").onclick=close;ov.querySelector("#rpAgain").onclick=()=>{cancelAnimationFrame(raf);t0=performance.now();raf=requestAnimationFrame(draw);};
  raf=requestAnimationFrame(draw);}
