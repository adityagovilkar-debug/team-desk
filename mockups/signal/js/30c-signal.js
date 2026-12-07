/* ===================== SIGNAL — Instrument v3 (mockup) =====================
   Team Desk listens to two teams, so it is drawn as a two-channel receiver: Portal is
   channel A (a filled dot), P&C IT is channel B (a ring). Everything here is drawn from
   the data file — a trace is real activity, a pad is a real ticket in the call, a body in
   orbit is a real ETA. Motion levels: Off = still pictures; Calm = things draw themselves
   once and the cursor lens works; Full = the scope sweeps, orbits turn, the field ripples.
   Nothing here changes data. */
const sgLive=()=>benchOn()&&motionOn();
const sgFull=()=>benchOn()&&motionPref()==="show";
const sgDark=()=>document.documentElement.getAttribute("data-mode")==="dark";
const SG={voice:new Float32Array(160),vi:0,energy:0,seq:new Map(),orbit:{},tip:null};

/* ---------- tooltip shared by every Signal instrument ---------- */
function sgTip(html,x,y){let t=SG.tip;if(!t){t=SG.tip=document.createElement("div");t.className="sg-tip";document.body.appendChild(t);}
  if(!html){t.style.display="none";return;}t.innerHTML=html;t.style.display="block";
  const r=t.getBoundingClientRect(),X=Math.min(innerWidth-r.width-10,x+16),Y=y+r.height+20>innerHeight?y-r.height-12:y+14;t.style.left=X+"px";t.style.top=Y+"px";}
function sgGlow(ctx,col,b){if(sgDark()){ctx.shadowColor=col;ctx.shadowBlur=b;}}
function sgNoGlow(ctx){ctx.shadowBlur=0;ctx.shadowColor="transparent";}
const sgTeams=()=>state.settings.teams.slice(0,2);
const sgChName=i=>i===0?"CH A":"CH B";

/* =============== 1 · THE MARK — "Two channels" =============== */
/* A 1:2 Lissajous figure: two loops, one per team — Portal's loop in dots, P&C's in rings.
   It holds still at rest and rolls (the phase turns) only while something real is working. */
const SG_MARKS={
  lissajous:{name:"Two channels",line:"A figure-of-eight traced in dots — Portal's loop filled, P&C's loop in rings. Rolls while saving."},
  pair:{name:"Pair",line:"A filled dot and a ring, overlapping — the two team shapes the app already uses. Pulses while saving."},
  carrier:{name:"Carrier",line:"Five columns of dots in a sine — a signal on the line. Runs while saving."}};
function sgMarkStyle(){const s=uiPref("mark","lissajous");return SG_MARKS[s]?s:"lissajous";}
function sgDrawMark(ctx,S,style,ph,C){const c=S/2,{dot,ring}=DK,A=C["team-portal"]||"#1B4FA0",B=C["team-pnc"]||"#B07500",ink=C.ink||"#111";
  ctx.clearRect(0,0,S,S);
  if(style==="lissajous"){const n=16,R=S*.42,r=Math.max(.8,S*.052);
    for(let i=0;i<n;i++){const u=i/n*DK.TAU,x=c+Math.sin(u+ph)*R,y=c+Math.sin(2*u)*R*.62,left=Math.cos(u)>0===(Math.sin(ph+Math.PI/2)>=0)?1:0,
        z=(Math.cos(u+ph)+1)/2;   /* depth: the near half of the figure draws a little larger */
      if(Math.sin(u+ph)<0)dot(ctx,x,y,r*(.8+.4*z),A,.55+.45*z);else ring(ctx,x,y,r*(.85+.4*z),B,.55+.45*z,Math.max(.8,S*.045));}
    dot(ctx,c,c,r*.7,ink,.9);}
  else if(style==="pair"){const R=S*.27,pul=(Math.sin(ph*2)+1)/2;
    dot(ctx,c-R*.62,c,R,A,.92);ring(ctx,c+R*.62,c,R,B,1,Math.max(1.2,S*.085));
    dot(ctx,c,c,S*.07*(1+pul*.6),ink,1);}
  else{const cols=5,g=S/(cols+1);
    for(let i=0;i<cols;i++){const hgt=Math.round(1+3*(Math.sin(i*1.1+ph)+1)/2);
      for(let j=0;j<4;j++){const x=g*(i+1),y=S-g*(j+.9);if(j<hgt)dot(ctx,x,y,S*.06,i%2?B:A,1);else dot(ctx,x,y,S*.03,ink,.25);}}}
  ctx.globalAlpha=1;}
const SGM={ph:0,last:0,drawn:""};
function sgMarkTick(t){requestAnimationFrame(sgMarkTick);if(document.hidden)return;const cv=document.querySelector("#mark.sg canvas");if(!cv)return;
  const working=(markWork>0||Date.now()<markUntil)&&sgLive(),style=sgMarkStyle(),dpr=devicePixelRatio||1,S=20;
  if(cv.width!==S*dpr){cv.width=cv.height=S*dpr;SGM.drawn="";}
  if(working){if(t-SGM.last<33)return;SGM.ph+=.09;SGM.drawn="";}
  else{const k=style+"|"+document.documentElement.getAttribute("data-mode");if(k===SGM.drawn)return;SGM.ph=style==="lissajous"?Math.PI/2:0;SGM.drawn=k;}
  SGM.last=t;const ctx=cv.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);sgDrawMark(ctx,S,style,SGM.ph,DK.C);}
requestAnimationFrame(sgMarkTick);
function sgMountMark(){const m=document.getElementById("mark");if(!m)return;SGM.drawn="";if(m.classList.contains("sg")&&m.querySelector("canvas"))return;
  m.innerHTML="";m.classList.add("sg");m.appendChild(document.createElement("canvas"));m.title="Team Desk — two channels";sgFavicon();}
/* the same mark is the tab icon */
function sgFavicon(){const cv=document.createElement("canvas");cv.width=cv.height=64;const ctx=cv.getContext("2d");
  ctx.fillStyle=sgDark()?"#0E0F12":"#FFFFFF";ctx.beginPath();ctx.roundRect?ctx.roundRect(0,0,64,64,12):ctx.rect(0,0,64,64);ctx.fill();
  ctx.translate(6,6);sgDrawMark(ctx,52,sgMarkStyle(),sgMarkStyle()==="lissajous"?Math.PI/2:0,DK.C);
  let l=document.querySelector("link[rel=icon]");if(!l){l=document.createElement("link");l.rel="icon";document.head.appendChild(l);}l.href=cv.toDataURL("image/png");}
function sgSetMark(s){setUiPref("mark",s);SGM.drawn="";sgFavicon();
  document.querySelectorAll("[data-sgpick]").forEach(b=>b.classList.toggle("on",b.dataset.sgpick===s));toast("Mark → "+SG_MARKS[s].name);}
/* the three options, drawn live in the notes panel */
setInterval(()=>{document.querySelectorAll("canvas[data-sgmark]").forEach(cv=>{const dpr=devicePixelRatio||1,S=44;if(cv.width!==S*dpr){cv.width=cv.height=S*dpr;}
  const ctx=cv.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);const st=cv.dataset.sgmark,k=(cv._ph=(cv._ph||0)+.05);
  sgDrawMark(ctx,S,st,st==="lissajous"?Math.PI/2+(cv.matches(":hover")?k:0):(cv.matches(":hover")?k:0),DK.C);});},40);

/* =============== 2 · THE FIELD — the dot grid becomes a lens =============== */
/* The page's dot grid is drawn live: dots near the cursor swell and part like a lens; in
   Full motion every click sends a ring through the grid. At rest it is exactly the old grid. */
const SGF={cv:null,mx:-999,my:-999,rip:[],need:true,dot:"#DEDDD6",lastMove:0};
function sgFieldOn(){return sgLive();}
function sgMountField(){if(SGF.cv)return;const cv=SGF.cv=document.createElement("canvas");cv.id="sgField";const app=document.getElementById("app");app.insertBefore(cv,app.firstChild);
  addEventListener("pointermove",e=>{SGF.mx=e.clientX;SGF.my=e.clientY;SGF.lastMove=performance.now();SGF.need=true;},{passive:true});
  document.addEventListener("pointerleave",()=>{SGF.mx=SGF.my=-999;SGF.need=true;});
  addEventListener("pointerdown",e=>{if(sgFull()){SGF.rip.push({x:e.clientX,y:e.clientY,t0:performance.now()});SGF.need=true;}},{passive:true,capture:true});
  addEventListener("resize",()=>SGF.need=true);
  let last=0;const P=22;
  const frame=t=>{requestAnimationFrame(frame);const on=sgFieldOn();document.documentElement.classList.toggle("sg-field",on);
    if(!on||document.hidden)return;if(!SGF.need&&!SGF.rip.length&&t-SGF.lastMove>600)return;if(t-last<30)return;last=t;SGF.need=false;
    const dpr=devicePixelRatio||1,W=innerWidth,H=innerHeight;if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
    const c=cv.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
    SGF.dot=getComputedStyle(document.documentElement).getPropertyValue("--grid-dot").trim()||SGF.dot;
    const lensR=150,mx=SGF.mx,my=SGF.my,rips=SGF.rip=SGF.rip.filter(r=>t-r.t0<1100),pen=DK.C["pen-2"]||"#1B4FA0",inkc=DK.C["ink-3"]||"#999";
    for(let x=1;x<W;x+=P)for(let y=1;y<H;y+=P){
      const er=Math.hypot((x-W/2)/(1.3*W),y/H),fade=Math.max(0,Math.min(1,(.92-er)/.62));if(fade<=0)continue;
      let dx=x,dy=y,r=1,a=.45*fade,col=SGF.dot;
      const d=Math.hypot(x-mx,y-my);if(d<lensR){const k=Math.pow(1-d/lensR,2);dx+=(x-mx)/(d||1)*k*7;dy+=(y-my)/(d||1)*k*7;r=1+k*1.7;a=Math.max(a,.25+k*.6);if(k>.15)col=inkc;}
      for(const rp of rips){const p=(t-rp.t0)/1100,R=p*420,dd=Math.hypot(x-rp.x,y-rp.y)-R;if(Math.abs(dd)<30){const k=(1-Math.abs(dd)/30)*(1-p);r+=k*1.6;a=Math.max(a,k*.9);col=pen;}}
      c.globalAlpha=a;c.fillStyle=col;c.beginPath();c.arc(dx,dy,r,0,6.2832);c.fill();}
    c.globalAlpha=1;};
  requestAnimationFrame(frame);}

/* =============== 3 · TODAY — interference hero, activity scope, channel strips =============== */
/* per day, per team: what was captured (updates, ETAs, hurdles raised and cleared, closures)
   plus every ticket covered in a call that day. The tooltip lists what it was. */
function sgActivity(days){const teams=sgTeams().map(t=>t.id),idx=new Map(),D=[];
  for(let i=0;i<days;i++){const d=addDays(-(days-1-i));idx.set(d,i);D.push({d,v:teams.map(()=>0),ev:[],sync:teams.map(()=>"")});}
  const add=(d,team,n,tx)=>{const i=idx.get(d),k=teams.indexOf(team);if(i==null||k<0||!n)return;D[i].v[k]+=n;if(tx)D[i].ev.push({k,tx});};
  state.tickets.forEach(t=>{const id=t.ticketId||clip(t.title,24);
    t.updates.forEach(u=>add(dstr(new Date(u.ts)),t.team,1,id+" · update"));
    promisesInOrder(t).forEach((p,i,a)=>{if(p.eta)add(p.givenOn,t.team,1,id+(i&&a[i-1].eta&&p.eta>a[i-1].eta?" · slipped to "+fmtDate(p.eta):" · ETA "+fmtDate(p.eta)));});
    t.hurdles.forEach(h=>{add(h.raisedOn,t.team,1,id+" · hurdle raised");if(h.resolvedOn)add(h.resolvedOn,t.team,1,id+" · hurdle cleared");});
    if(isClosed(t))add(t.closedDate,t.team,1,id+" · closed");});
  state.syncs.forEach(s=>{const i=idx.get(s.date),k=teams.indexOf(s.team);if(i==null||k<0)return;D[i].sync[k]=s.title||"Sync";
    const n=s.covered.filter(c=>c.done).length;add(s.date,s.team,n,(s.title||"Sync")+" · "+n+" covered");});
  return {teams,D};}
/* the hero: two emitters (one per team) and the interference between them; each wave is as
   strong as that team's last seven days */
function sgHero(cv){const A=sgActivity(7),amp=A.teams.map((_,k)=>A.D.reduce((n,d)=>n+d.v[k],0)),mx=Math.max(1,...amp),a=amp.map(v=>.5+.5*v/mx);
  const t0=performance.now();
  DK.scope(cv,(ctx,w,h,t)=>{const {C}=DK,live=sgLive(),full=sgFull(),tt=live?(t-t0)*(full?1:.35):900,P=12,kx=.06,om=.0024;
    const S=[{x:w*.34,y:h*1.25,a:a[0],col:C["team-portal"]},{x:w*.86,y:-h*.35,a:a[1]||0,col:C["team-pnc"]}];
    for(let x=P/2;x<w;x+=P)for(let y=P/2;y<h;y+=P){let v=0,dom=0,best=-1;
      S.forEach((s,i)=>{const d=Math.hypot(x-s.x,y-s.y),wv=s.a*Math.sin(d*kx-tt*om)*(1-Math.min(.6,d/w*.5));v+=wv;if(Math.abs(wv)>best){best=Math.abs(wv);dom=i;}});
      const q=Math.max(0,v)/(S[0].a+S[1].a),fadeL=Math.min(1,Math.max(.12,(x/w-.18)/.42));
      if(q<.08){ctx.globalAlpha=.25*fadeL;ctx.fillStyle=C["ink-4"];ctx.fillRect(x-.5,y-.5,1,1);continue;}
      ctx.globalAlpha=Math.min(1,.18+q*.95)*fadeL;ctx.fillStyle=S[dom].col;ctx.beginPath();ctx.arc(x,y,.5+q*2.3,0,6.2832);ctx.fill();}
    /* emitter labels sit at the edges where each wave starts */
    ctx.globalAlpha=1;},{still:sgLive()?null:600});}
/* the activity scope: 12 weeks, two traces, a beam that draws them */
function sgScopeHTML(){const A=sgActivity(84),T=sgTeams(),tot=T.map((_,k)=>A.D.reduce((n,d)=>n+d.v[k],0));
  return `<div class="ck-unit sg-scope-u" style="--pen:var(--pen-2)"><div class="ck-head"><h2>Activity scope</h2><span class="ck-meta">12 weeks · what you captured each day, per team</span></div>
    <div class="sg-legend">${T.map((tm,i)=>`<span><i class="${i?"ring":"dot"}" style="--c:var(--team-${i?"pnc":"portal"})"></i>${sgChName(i)} · ${esc(tm.name)} <b>${tot[i]}</b></span>`).join("")}
      <span class="faint">${T[1]?"dashed trace = "+esc(T[1].name):""} · marks = a call that day</span></div>
    <canvas class="sg-scope" id="sgScope"></canvas></div>`;}
function sgMountScope(cv){if(!cv)return;const A=sgActivity(84),D=A.D,n=D.length,K=A.teams.length;
  const sm=A.teams.map((_,k)=>D.map((x,i)=>{let s=0,w=0;for(let j=-1;j<=1;j++){const y=D[i+j];if(!y)continue;const ww=j?1:2;s+=y.v[k]*ww;w+=ww;}return s/w;}));
  const top=Math.max(4,Math.ceil(Math.max(...sm.flat())*1.2)),st={hover:-1,t0:null};
  const peak=D.reduce((b,d,i)=>{const v=d.v.reduce((a,c)=>a+c,0);return v>b.v?{v,i}:b;},{v:0,i:-1});
  const PAD={l:30,r:72,t:24,b:24};
  const s=DK.scope(cv,(ctx,w,h,t,dt)=>{const {C,label,dot,ring}=DK;if(st.t0==null)st.t0=t;
    const x0=PAD.l,x1=w-PAD.r,y0=PAD.t,y1=h-PAD.b,X=i=>x0+(x1-x0)*i/(n-1),Y=v=>y1-(y1-y0)*Math.min(v,top)/top;
    /* graticule: one division a week, four rows, minor ticks on the centre lines like a scope */
    for(let wk=0;wk<=12;wk++){const x=x0+(x1-x0)*wk/12;for(let y=y0;y<=y1;y+=4)dot(ctx,x,y,.55,C["ink-4"],wk%4?.7:1);}
    for(let r=0;r<=4;r++){const y=y0+(y1-y0)*r/4;for(let x=x0;x<=x1;x+=4)dot(ctx,x,y,.55,C["ink-4"],r===4?1:.7);}
    for(let x=x0;x<=x1;x+=(x1-x0)/60){ctx.globalAlpha=.8;ctx.fillStyle=C["ink-4"];ctx.fillRect(x-.5,(y0+y1)/2-2,1,4);}
    label(ctx,String(top),x0-6,y0,{font:DK.MONO,size:8.5,weight:400,align:"right"});label(ctx,"0",x0-6,y1,{font:DK.MONO,size:8.5,weight:400,align:"right"});
    label(ctx,"/DAY",x0-6,y0+11,{size:7,align:"right",spacing:1});
    for(let wk=0;wk<12;wk+=2){const i=wk*7;label(ctx,fmtDate(D[i].d).slice(0,5),X(i),y1+12,{font:DK.MONO,size:8.5,weight:400,align:"left"});}
    label(ctx,"TODAY",x1,y1+12,{size:7.5,spacing:1.5,align:"right",color:C["ink-2"]});
    /* the beam: Calm draws the traces once; Full keeps a bright beam sweeping over them */
    const live=sgLive(),full=sgFull(),age=t-st.t0,rev=live?Math.min(1,age/1500):1,reveal=rev*(n-1);
    const bx=full&&rev>=1?((age-1500)%5200)/5200*(n-1):reveal;
    const pens=[C["team-portal"],C["team-pnc"]];
    for(let k=0;k<K;k++){const ys=sm[k],col=pens[k];ctx.save();ctx.lineJoin="round";ctx.lineCap="round";ctx.strokeStyle=col;ctx.lineWidth=2;if(k)ctx.setLineDash([6,4]);
      sgGlow(ctx,col,full?7:4);ctx.globalAlpha=full?.5:.95;ctx.beginPath();
      for(let i=0;i<=Math.min(n-1,Math.ceil(reveal));i++){const f=Math.min(1,reveal-i+1),x=X(i-1+f),yv=i?ys[i-1]+(ys[i]-ys[i-1])*f:ys[0];if(!i)ctx.moveTo(X(0),Y(ys[0]));else ctx.lineTo(x,Y(yv));}
      ctx.stroke();
      if(full){/* afterglow trailing the beam */for(let i=Math.max(1,Math.floor(bx-16));i<=Math.min(n-1,Math.ceil(bx));i++){const g=1-(bx-i)/16;if(g<=0)continue;
        ctx.globalAlpha=Math.min(1,g*1.1);ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(X(i-1),Y(ys[i-1]));const f=Math.min(1,bx-i+1);ctx.lineTo(X(i-1+f),Y(ys[i-1]+(ys[i]-ys[i-1])*f));ctx.stroke();}}
      ctx.restore();sgNoGlow(ctx);
      /* a call that day: Portal's in dots, P&C's in rings */
      D.forEach((d,i)=>{if(!d.sync[k]||i>reveal)return;const x=X(i),y=Y(ys[i]);if(k)ring(ctx,x,y,3,col,1,1.3);else dot(ctx,x,y,2.8,col);});
      /* beam head */
      if(live&&(full||rev<1)){const i=Math.floor(bx),f=bx-i,yv=ys[i]+((ys[i+1]??ys[i])-ys[i])*f;sgGlow(ctx,col,14);dot(ctx,X(bx),Y(yv),3.2,col,1);sgNoGlow(ctx);}
      /* direct label at the end of the trace (kept apart from the other) */
      if(rev>=1){const ly=Y(ys[n-1])+(k?9:-9)*(Math.abs(Y(sm[0][n-1])-Y((sm[1]||sm[0])[n-1]))<16?1:0);
        if(k)ring(ctx,x1+9,ly,3,col,1,1.3);else dot(ctx,x1+9,ly,3,col);
        label(ctx,String(sgTeams()[k].name).toUpperCase().slice(0,9),x1+16,ly,{size:7.5,spacing:1.2,align:"left",color:C["ink-2"]});}}
    if(full&&rev>=1){ctx.globalAlpha=.18;ctx.fillStyle=C.ink;ctx.fillRect(X(bx)-.5,y0,1,y1-y0);}
    /* measurements, as a scope prints them */
    label(ctx,`${n} D · 1 DIV = 1 WK${peak.i>=0?" · PEAK "+fmtDate(D[peak.i].d).slice(0,5)+" ("+peak.v+")":""}`,x1,y0-12,{font:DK.MONO,size:8.5,weight:400,align:"right",color:C["ink-3"]});
    /* crosshair */
    if(st.hover>=0){const i=st.hover,x=X(i);ctx.globalAlpha=.55;ctx.strokeStyle=C["ink-2"];ctx.lineWidth=1;ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x,y1);ctx.stroke();ctx.setLineDash([]);
      for(let k=0;k<K;k++){if(k)ring(ctx,x,Y(sm[k][i]),4.5,pens[k],1,1.6);else dot(ctx,x,Y(sm[k][i]),4,pens[k]);}}
    ctx.globalAlpha=1;},{still:sgFull()?null:1800});
  const pick=e=>{const r=cv.getBoundingClientRect(),x=e.clientX-r.left,x0=PAD.l,x1=r.width-PAD.r;return Math.max(0,Math.min(n-1,Math.round((x-x0)/(x1-x0)*(n-1))));};
  cv.onmousemove=e=>{const i=pick(e);if(i!==st.hover){st.hover=i;DK.wake(cv);}const d=D[i],T=sgTeams();
    const dd=new Date(d.d+"T00:00:00");
    sgTip(`<b>${dd.toLocaleDateString("en-GB",{weekday:"short"})} ${fmtDate(d.d)}</b>
      ${T.map((tm,k)=>`<div class="r"><i class="${k?"ring":"dot"}" style="--c:var(--team-${k?"pnc":"portal"})"></i>${esc(tm.name)}<span>${d.v[k]}</span></div>`).join("")}
      ${d.ev.length?`<ul>${d.ev.slice(0,5).map(x=>`<li>${esc(x.tx)}</li>`).join("")}${d.ev.length>5?`<li class="faint">+ ${d.ev.length-5} more</li>`:""}</ul>`:`<div class="faint">nothing captured</div>`}`,e.clientX,e.clientY);};
  cv.onmouseleave=()=>{st.hover=-1;DK.wake(cv);sgTip(null);};}
/* channel strips: a mixing-desk strip per team — LED ladders for what needs attention, and a
   fader for the vendor's hours (or, for an in-house team, the calls held in four weeks) */
function sgChannel(tm,i){const ts=state.tickets.filter(t=>t.team===tm.id),open=ts.filter(isOpen),sc=Math.max(6,open.length);
  const m=[{k:"OPEN",v:open.length,max:Math.max(12,open.length),pen:"team"},
    {k:"BLOCK",v:open.filter(t=>t.myStatus==="blocked"||openHurdles(t).length).length,max:sc,pen:"pen-1"},
    {k:"LATE",v:open.filter(promiseMissed).length,max:sc,pen:"pen-1"},
    {k:"STILL",v:open.filter(isStalled).length,max:sc,pen:"pen-4"},
    {k:"SLIP×2",v:open.filter(t=>slipCount(t)>=2).length,max:sc,pen:"pen-4"}];
  let fd;if(tm.outsourced){const r=quarterRollup(tm.id,curQuarter()),cap=r.contracted;fd={k:"HRS",frac:cap?r.total/cap:0,txt:cap?Math.round(r.total/cap*100)+"%":"—",sub:cap?Math.round(r.total)+" of "+cap+" h":"no contract"};}
  else{const n=state.syncs.filter(s=>s.team===tm.id&&s.date>=addDays(-28)).length;fd={k:"CALLS",frac:n/8,txt:String(n),sub:"of ~8"};}
  const live=state.syncs.some(s=>s.team===tm.id&&!s.closed);
  return {tm,i,m,fd,live};}
function sgStripsHTML(){return `<div class="ck-unit sg-strips-u" style="--pen:var(--pen-4)"><div class="ck-head"><h2>Channel strips</h2><span class="ck-meta">now · click a strip for its open tickets</span></div>
  <div class="sg-strips">${sgTeams().map((tm,i)=>{const ch=sgChannel(tm,i);return `<div class="sg-ch" data-sgch="${esc(tm.id)}" title="${esc(tm.name)} — open tickets">
    <div class="sg-chh"><i class="${i?"ring":"dot"}" style="--c:var(--team-${i?"pnc":"portal"})"></i><span>${sgChName(i)}</span><b>${esc(tm.name)}</b>${ch.live?`<em class="sg-onair">on air</em>`:""}</div>
    <canvas data-sgstrip="${i}"></canvas><div class="sg-chf">${tm.outsourced?esc(tm.vendorName||"vendor"):"in-house"}</div></div>`;}).join("")}</div></div>`;}
function sgMountStrip(cv,ch){const n=m=>m.length,SEG=16,st={lv:ch.m.map(()=>0),pk:ch.m.map(()=>0),hold:ch.m.map(()=>0),fd:0,t0:null};
  DK.scope(cv,(ctx,w,h,t,dt)=>{const {C,label,dot}=DK;if(st.t0==null)st.t0=t;const live=sgLive(),full=sgFull(),cols=n(ch.m)+1,gw=w/cols,y0=8,y1=h-34,sh=(y1-y0)/SEG;
    const teamCol=C[i2k(ch.i)];
    ch.m.forEach((m,j)=>{const tgt=m.v/m.max*SEG;
      if(live){const age=t-st.t0;const over=age<500?tgt*1.35+1:tgt;st.lv[j]+=(over-st.lv[j])*DK.ease(dt,.14);
        if(st.lv[j]>st.pk[j]){st.pk[j]=st.lv[j];st.hold[j]=t;}else if(t-st.hold[j]>700)st.pk[j]=Math.max(tgt,st.pk[j]-dt*.012);}
      else{st.lv[j]=tgt;st.pk[j]=tgt;}
      const cx=gw*j+gw/2,lw=Math.min(16,gw*.55),col=m.pen==="team"?teamCol:C[m.pen];
      for(let s=0;s<SEG;s++){const y=y1-sh*(s+1)+1,lit=s<Math.round(st.lv[j])&&m.v>0;
        ctx.globalAlpha=lit?(full?.82+.18*Math.sin(t*.004+s*.5+j):1):.55;ctx.fillStyle=lit?col:C["rule-strong"];
        if(lit)sgGlow(ctx,col,6);ctx.fillRect(cx-lw/2,y,lw,Math.max(2,sh-2.2));sgNoGlow(ctx);}
      const pk=Math.round(st.pk[j]);if(m.v>0&&pk>0){ctx.globalAlpha=1;ctx.fillStyle=col;ctx.fillRect(cx-lw/2,y1-sh*pk-1.5,lw,1.5);}
      label(ctx,String(m.v),cx,y1+11,{font:DK.MONO,size:13,weight:600,color:m.v&&m.pen!=="team"?col:C.ink});
      label(ctx,m.k,cx,y1+25,{size:6.5,spacing:.8,color:C["ink-3"]});});
    /* the fader */
    {const j=ch.m.length,cx=gw*j+gw/2,f=Math.min(1.2,ch.fd.frac);st.fd=live?st.fd+(f-st.fd)*DK.ease(dt,.06):f;
      const Yf=v=>y1-(y1-y0)*v/1.2;ctx.globalAlpha=1;ctx.fillStyle=C["rule-strong"];ctx.fillRect(cx-1,y0,2,y1-y0);
      ctx.globalAlpha=.16;ctx.fillStyle=C["pen-1"];ctx.fillRect(cx-7,y0,14,Yf(1)-y0);
      [0,.25,.5,.75,1].forEach(v=>{ctx.globalAlpha=1;ctx.fillStyle=C["ink-3"];ctx.fillRect(cx+6,Yf(v)-.5,v===1?6:3,1);});
      label(ctx,"100",cx+14,Yf(1),{font:DK.MONO,size:7,weight:400,align:"left"});
      const y=Yf(st.fd),over=ch.fd.frac>1;ctx.globalAlpha=1;ctx.fillStyle=C.paper;ctx.strokeStyle=over?C["pen-1"]:C.ink;ctx.lineWidth=1.2;
      ctx.beginPath();ctx.rect(cx-9,y-5,18,10);ctx.fill();ctx.stroke();ctx.fillStyle=over?C["pen-1"]:C.ink;ctx.fillRect(cx-6,y-.5,12,1);
      label(ctx,ch.fd.txt,cx,y1+11,{font:DK.MONO,size:13,weight:600,color:over?C["pen-1"]:C.ink});label(ctx,ch.fd.k,cx,y1+25,{size:6.5,spacing:.8});}
    ctx.globalAlpha=1;},{still:sgFull()?null:2200});
  cv.title=ch.m.map(m=>m.k.toLowerCase()+" "+m.v).join(" · ")+" · "+ch.fd.k.toLowerCase()+" "+ch.fd.txt+" ("+ch.fd.sub+")";}
const i2k=i=>i?"team-pnc":"team-portal";
{const orig=mountCockpit;mountCockpit=function(host){orig(host);if(!benchOn())return;
  /* swap the flow field for the interference field */
  const fl=host.querySelector("#ckFlow");if(fl){DK.scopes.forEach(s=>{if(s.cv===fl)s.dead=true;});const nf=document.createElement("canvas");nf.className="flow sg-hero";nf.id="sgHero";fl.replaceWith(nf);sgHero(nf);
    const hero=host.querySelector(".ck-hero");if(hero&&!hero.querySelector(".sg-emit")){const e=document.createElement("span");e.className="sg-emit";
      e.innerHTML=sgTeams().map((tm,i)=>`<i class="${i?"ring":"dot"}" style="--c:var(--team-${i?"pnc":"portal"})"></i>${sgChName(i)} · ${esc(tm.name)}`).join("&nbsp;&nbsp;&nbsp;")+`&nbsp;&nbsp;&nbsp;<span>wave strength = each team's last 7 days</span>`;hero.appendChild(e);}}
  const anchor=host.querySelector(".ck-banners");if(!anchor||host.querySelector(".sg-deck"))return;
  const wrap=document.createElement("div");wrap.innerHTML=`<div class="ck-sech"><span class="ck-lbl">Signal · two channels</span></div><div class="sg-deck">${sgScopeHTML()}${sgStripsHTML()}</div>`;
  anchor.after(...wrap.childNodes);
  sgMountScope(host.querySelector("#sgScope"));
  host.querySelectorAll("canvas[data-sgstrip]").forEach(cv=>{const i=+cv.dataset.sgstrip;sgMountStrip(cv,sgChannel(sgTeams()[i],i));});
  host.querySelectorAll("[data-sgch]").forEach(el=>el.onclick=()=>{const f=renderTicketSidebar;f._team=el.dataset.sgch;f._sts=OPEN_STATUSES.slice();view="tickets";renderApp();});};}

/* =============== 4 · SYNC — on air: the voice trace and the sequencer =============== */
/* the voice trace: a rolling level meter fed by your typing in the call — it shows the call's
   rhythm, nothing is recorded. A cover drops a green spike into it. */
setInterval(()=>{SG.voice[SG.vi=(SG.vi+1)%SG.voice.length]=Math.min(1,SG.energy+(Math.random()*.04));SG.energy*=.82;},60);
document.addEventListener("keydown",e=>{if(e.target&&e.target.closest&&e.target.closest("#syncwrap")&&e.key.length===1)SG.energy=Math.min(1,SG.energy+.22+Math.random()*.18);},true);
function sgMountVoice(cv){DK.scope(cv,(ctx,w,h,t)=>{const {C}=DK,N=SG.voice.length,mid=h/2,full=sgFull(),col=C["pen-4"];
  ctx.globalAlpha=.5;ctx.fillStyle=C["ink-4"];ctx.fillRect(0,mid-.5,w,1);
  for(let i=0;i<N;i++){const v=SG.voice[(SG.vi+1+i)%N],x=i/(N-1)*w,a=Math.max(.04,v)*(mid-1)*(full?1:.85);if(a<1.2)continue;
    ctx.globalAlpha=.35+.65*i/N;ctx.fillStyle=v>.98?C.good:col;ctx.fillRect(x,mid-a,1.4,a*2);}ctx.globalAlpha=1;});}
function sgSeqSteps(s){const O=queueOrder(s);return [...O.done.map(x=>({t:x.t,on:true})),...O.ids.map(id=>({t:ticketByRef(id),on:false})).filter(x=>x.t)];}
function sgMountSeq(cv,s){const steps=sgSeqSteps(s),N=steps.length,cov=steps.filter(x=>x.on).length,prev=SG.seq.get(s.id),cur=steps.findIndex(x=>x.t.id===syncFocusId);
  const st={ph:prev?prev.ph:0,flash:prev&&cov>prev.cov?{i:cov-1,t0:null}:null,hover:-1};SG.seq.set(s.id,{cov,ph:st.ph});
  if(st.flash)SG.energy=1.2;  /* the green spike in the voice trace */
  /* a sequencer row of 16 steps (or 32, 48…): the queue fills it from the left, unused steps stay dark */
  const slots=Math.max(16,Math.ceil(N/16)*16),geo=w=>{const pad=14,gap=slots>16?3:6,sw=(w-pad*2-90)/slots,pw=Math.max(6,sw-gap);return {pad,gap,sz:pw,ph:20,sw,X:i=>pad+i*sw};};
  DK.scope(cv,(ctx,w,h,t,dt)=>{const {C,label,dot,ring}=DK,live=sgLive(),full=sgFull(),g=geo(w),y=18;if(st.flash&&st.flash.t0==null)st.flash.t0=t;
    if(!N){label(ctx,"Nothing queued for this team.",w/2,h/2,{size:11,weight:400});return;}
    /* bar ruler: a tick every step, a longer one and a number every four; unused steps dark */
    for(let i=0;i<slots;i++){const x=g.X(i)+g.sz/2;ctx.globalAlpha=1;ctx.fillStyle=C[i%4?"ink-4":"ink-3"];ctx.fillRect(x-.5,8,1,i%4?3:6);
      if(!(i%4))label(ctx,String(i/4+1),g.X(i),5,{font:DK.MONO,size:7,weight:400,align:"left",color:C["ink-3"]});
      if(i>=N){ctx.globalAlpha=.5;ctx.fillStyle=C["rule"];ctx.fillRect(g.X(i),y,g.sz,g.ph);}}
    /* the playhead glides to the ticket on screen */
    const tgt=cur>=0?cur:cov;st.ph=live?st.ph+(tgt-st.ph)*DK.ease(dt,.12):tgt;SG.seq.get(s.id).ph=st.ph;
    steps.forEach((x,i)=>{const X=g.X(i),col=C[teamCk(x.t.team)],on=x.on,isCur=i===cur;
      ctx.globalAlpha=1;
      if(on){sgGlow(ctx,col,8);ctx.fillStyle=col;ctx.fillRect(X,y,g.sz,g.ph);sgNoGlow(ctx);
        if(full){/* the covered run plays back, one pad at a time */const beat=Math.floor(t/300)%Math.max(1,cov);if(beat===i){ctx.globalAlpha=.5;ctx.fillStyle=C.paper;ctx.fillRect(X+2,y+2,g.sz-4,g.ph-4);}}}
      else{ctx.strokeStyle=isCur?C.ink:C["rule-strong"];ctx.lineWidth=isCur?1.6:1;ctx.strokeRect(X+.5,y+.5,g.sz-1,g.ph-1);
        if(isCur&&live){ctx.globalAlpha=.12+.1*Math.sin(t*.006);ctx.fillStyle=C.ink;ctx.fillRect(X,y,g.sz,g.ph);ctx.globalAlpha=1;}
        if(promiseMissed(x.t))dot(ctx,X+g.sz/2,y+g.ph/2,2.2,C["pen-1"]);else if(openHurdles(x.t).length)ring(ctx,X+g.sz/2,y+g.ph/2,2.6,C["pen-1"],1,1.2);}
      /* team tick under the pad — a dot for Portal, a ring for P&C */
      teamMark(ctx,X+4,y+g.ph+7,x.t.team,2);
      if(st.hover===i){ctx.globalAlpha=1;ctx.strokeStyle=C["ink-2"];ctx.lineWidth=1;ctx.strokeRect(X-2.5,y-2.5,g.sz+5,g.ph+5);}
      if(g.sz>=34)label(ctx,(x.t.ticketId||"").slice(-7),X+10,y+g.ph+7,{font:DK.MONO,size:8,weight:400,align:"left",color:on?C["ink-3"]:C["ink-2"]});});
    if(st.flash){const p=(t-st.flash.t0)/700;if(p<1){const X=g.X(st.flash.i)+g.sz/2;ring(ctx,X,y+g.ph/2,g.ph/2+p*30,C.good,(1-p)*.8,2);}else st.flash=null;}
    const px=g.X(0)+st.ph*g.sw+g.sz/2;ctx.globalAlpha=.9;ctx.fillStyle=C.ink;ctx.beginPath();ctx.moveTo(px-4,1);ctx.lineTo(px+4,1);ctx.lineTo(px,6);ctx.fill();
    ctx.globalAlpha=.25;ctx.fillRect(px-.5,6,1,y-6);
    label(ctx,`${cov}/${N}`,w-14,y+8,{font:DK.MONO,size:15,weight:600,align:"right",color:C.ink});label(ctx,"COVERED",w-14,y+24,{size:7,spacing:1.5,align:"right"});ctx.globalAlpha=1;},{still:sgFull()?null:1200});
  const hit=e=>{const r=cv.getBoundingClientRect(),g=geo(r.width),x=e.clientX-r.left,i=Math.floor((x-g.pad)/g.sw);return i>=0&&i<N?i:-1;};
  cv.onmousemove=e=>{const i=hit(e);if(i!==st.hover){st.hover=i;DK.wake(cv);}if(i<0){sgTip(null);cv.style.cursor="";return;}cv.style.cursor="pointer";const x=steps[i].t;
    sgTip(`<b>${esc(x.ticketId||"—")}</b> <span class="faint">${steps[i].on?"covered":"to cover"}</span><div>${esc(clip(x.title||"",70))}</div>`,e.clientX,e.clientY);};
  cv.onmouseleave=()=>{st.hover=-1;DK.wake(cv);sgTip(null);};
  cv.onclick=e=>{const i=hit(e);if(i>=0){sgTip(null);syncSelect("ticket",steps[i].t.id);}};}
{const orig=renderSync;renderSync=function(){orig();if(!benchOn())return;const wrap=document.getElementById("syncwrap"),s=activeSync();
  if(!wrap||!s||activeMeetingId)return;const head=wrap.querySelector(".shead");if(!head)return;
  const live=head.querySelector(".sh-live");if(live){live.classList.add("sg-air");live.innerHTML=`<i></i>on air`;}
  const tm=head.querySelector(".sh-time");if(tm&&!tm.querySelector(".sg-voice")){const v=document.createElement("canvas");v.className="sg-voice";v.title="The call's rhythm — fed by your typing; a green spike is a ticket covered. Nothing is recorded.";tm.appendChild(v);sgMountVoice(v);}
  const sq=document.createElement("div");sq.className="sg-seq";sq.innerHTML=`<canvas title="The call as a sequencer — one pad per ticket in the queue; filled = covered"></canvas>`;head.after(sq);sgMountSeq(sq.firstChild,s);};}

/* =============== 5 · EPICS — the orbit =============== */
/* every ticket of the epic is a body: the distance from the centre is the days to its ETA,
   inside the red ring means past it, landed tickets sit in the core. Portal's tickets orbit on
   the left, P&C's on the right; a dashed line is "waits on". Orbits turn in Full motion,
   nearer ones faster, as orbits do. */
function sgOrbitBodies(e){const s=epicSignals(e),T=sgTeams().map(t=>t.id),by={};s.ts.forEach(t=>{(by[t.team]=by[t.team]||[]).push(t);});
  const out=[];Object.entries(by).forEach(([team,list])=>{const side=T.indexOf(team)===1?0:Math.PI;list.forEach((t,k)=>{const eta=ticketETA(t)||t.dueDate,dd=eta?daysUntil(eta):null;
    out.push({t,team,done:!isOpen(t),dd,a0:side-Math.PI/2+.35+(Math.PI-.7)*(list.length>1?k/(list.length-1):.5)});});});return {s,out};}
function sgMountOrbit(cv,e){const {s,out}=sgOrbitBodies(e),st={hover:-1,pos:[],t0:null};
  DK.scope(cv,(ctx,w,h,t,dt)=>{const {C,label,dot,ring,dotRing}=DK,live=sgLive(),full=sgFull();if(st.t0==null)st.t0=t;
    const cx=w/2,cy=h/2,Rmax=Math.min(h/2-26,w/2-60),Rnow=Rmax*.3,Rc=Rmax*.12,grow=live?Math.min(1,(t-st.t0)/1100):1,e1=1-Math.pow(1-grow,3);
    const rOf=b=>b.done?Rc:b.dd==null?Rmax+14:b.dd<0?Rnow*(1-Math.min(.62,-b.dd/60)):Rnow+(Rmax-Rnow)*Math.sqrt(Math.min(b.dd,120)/120);
    /* rings: today, 7, 30, 90 days, the no-ETA belt */
    [[0,"TODAY"],[7,"7 D"],[30,"30 D"],[90,"90 D"]].forEach(([d,l])=>{const r=Rnow+(Rmax-Rnow)*Math.sqrt(d/120);
      for(let i=0;i<120;i++){const a=i/120*DK.TAU;dot(ctx,cx+Math.cos(a)*r,cy+Math.sin(a)*r,d?.6:.9,d?C["ink-4"]:C["pen-1"],d?1:.8);}
      label(ctx,l,cx,cy-r-6,{size:7,spacing:1.2,color:d?C["ink-3"]:C["pen-1"]});});
    {const r=Rmax+14;for(let i=0;i<90;i+=2){const a=i/90*DK.TAU;dot(ctx,cx+Math.cos(a)*r,cy+Math.sin(a)*r,.5,C["ink-4"]);}label(ctx,"NO ETA",cx,cy+r+9,{size:7,spacing:1.2});}
    ctx.globalAlpha=.06;ctx.fillStyle=C["pen-1"];ctx.beginPath();ctx.arc(cx,cy,Rnow,0,DK.TAU);ctx.fill();
    /* team halves */
    label(ctx,"◄ "+String(sgTeams()[0]?sgTeams()[0].name:"").toUpperCase(),14,14,{size:7.5,spacing:1.5,align:"left"});
    if(sgTeams()[1])label(ctx,String(sgTeams()[1].name).toUpperCase()+" ►",w-14,14,{size:7.5,spacing:1.5,align:"right"});
    /* positions */
    st.pos=out.map((b,i)=>{const r=rOf(b)*e1,sp=full?.00022*Math.pow(Rnow/Math.max(r,Rc),1.5):0,a=b.a0+(t-st.t0)*sp;return {x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r,b};});
    /* waits-on lines */
    st.pos.forEach(p=>{(p.b.t.blockedBy||[]).forEach(id=>{const q=st.pos.find(z=>z.b.t.id===id);if(!q)return;const open=isOpen(q.b.t);
      ctx.globalAlpha=open?.7:.3;ctx.strokeStyle=open?C["pen-1"]:C["ink-3"];ctx.lineWidth=1.1;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.quadraticCurveTo(cx+(p.x+q.x-2*cx)*.15,cy+(p.y+q.y-2*cy)*.15,q.x,q.y);ctx.stroke();ctx.setLineDash([]);});});
    /* core: the epic, its share done */
    dotRing(ctx,cx,cy,Rc+7,s.ts.length?s.done/s.ts.length:0,36,C["pen-3"]);
    label(ctx,"◆",cx,cy-4,{size:13,color:C["pen-5"]});label(ctx,`${s.done}/${s.ts.length}`,cx,cy+9,{font:DK.MONO,size:9,weight:600,color:C.ink});
    /* bodies */
    st.pos.forEach((p,i)=>{const b=p.b,col=C[teamCk(b.team)],late=!b.done&&b.dd!=null&&b.dd<0,blk=!b.done&&(b.t.myStatus==="blocked"||openHurdles(b.t).length);
      if(b.done){dot(ctx,p.x,p.y,2.2,C["pen-3"],.85);return;}
      if(full&&(late||blk)){const q=((t*.0011)+i*.3)%1;ring(ctx,p.x,p.y,5+q*12,C["pen-1"],(1-q)*.6,1.2);}
      sgGlow(ctx,col,late?10:5);if(teamCk(b.team)==="team-pnc")ring(ctx,p.x,p.y,4.4,col,1,1.8);else dot(ctx,p.x,p.y,4.4,col);sgNoGlow(ctx);
      if(blk)ring(ctx,p.x,p.y,7.5,C["pen-1"],.9,1.2);
      if(st.hover===i)ring(ctx,p.x,p.y,10,C.ink,.8,1);
      label(ctx,(b.t.ticketId||clip(b.t.title,10)).slice(-8),p.x+(p.x<cx?-9:9),p.y-8,{font:DK.MONO,size:8,weight:400,align:p.x<cx?"right":"left",color:late?C["pen-1"]:C["ink-2"]});});
    ctx.globalAlpha=1;},{still:sgFull()?null:1400});
  cv.onmousemove=ev=>{const r=cv.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;let bi=-1,bd=14;st.pos.forEach((p,i)=>{const d=Math.hypot(p.x-x,p.y-y);if(d<bd){bd=d;bi=i;}});
    if(bi!==st.hover){st.hover=bi;DK.wake(cv);}cv.style.cursor=bi>=0?"pointer":"";if(bi<0){sgTip(null);return;}const b=st.pos[bi].b,t=b.t;
    sgTip(`<b>${esc(t.ticketId||"—")}</b> <span class="faint">${esc(teamOf(t.team).name)} · ${esc(MY_STATUS[t.myStatus].label)}</span><div>${esc(clip(t.title||"",80))}</div>
      <div class="faint">${b.done?"landed":b.dd==null?"no ETA given":b.dd<0?(-b.dd)+" d past its ETA":"ETA in "+b.dd+" d"}${slipCount(t)?" · slipped "+slipCount(t)+"×":""}${openHurdles(t).length?" · "+openHurdles(t).length+" open hurdle":""}</div>`,ev.clientX,ev.clientY);};
  cv.onmouseleave=()=>{st.hover=-1;DK.wake(cv);sgTip(null);};
  cv.onclick=()=>{if(st.hover<0)return;const t=st.pos[st.hover].b.t;sgTip(null);activeId=t.id;view="tickets";renderApp();};}
{const orig=renderEpicDetail;renderEpicDetail=function(){orig();if(!benchOn())return;const e=activeEpic(),main=document.querySelector("#detail .ep-main");if(!e||!main)return;
  const sec=document.createElement("div");sec.className="sg-orbit-w";
  sec.innerHTML=`<div class="sec-title"><h3>Orbit</h3><div class="ln"></div><span class="faint" style="font-size:11px">distance = days to ETA · red ring = today</span></div><canvas class="sg-orbit"></canvas>`;
  main.prepend(sec);sgMountOrbit(sec.querySelector("canvas"),e);};}

/* =============== 6 · TICKETS — the slip seismograph =============== */
/* each new ETA is a tremor: up = pushed later, down = pulled in, the height is the days moved
   (labelled). The pen writes it across a strip of chart paper the first time you look. */
{const orig=mountEtaRail;mountEtaRail=function(host,t,id){orig(host,t,id);if(id!=="w-rail"||!benchOn())return;
  const ps=promisesInOrder(t).filter(p=>p.eta);if(ps.length<2)return;const cv=host.querySelector("#"+id);if(!cv||host.querySelector(".sg-seis"))return;
  const w=document.createElement("div");w.className="sg-seis-w";w.innerHTML=`<div class="sg-seis-k"><span>Slip seismograph</span><span class="faint">each new ETA as a tremor — up = later, height = days moved</span></div><canvas class="sg-seis"></canvas>`;
  cv.after(w);sgMountSeis(w.querySelector("canvas"),ps);};}
function sgMountSeis(cv,ps){const d0=ps[0].givenOn,d1=todayStr(),span=Math.max(7,(new Date(d1)-new Date(d0))/864e5),st={t0:null};
  const ev=ps.slice(1).map((p,i)=>({d:p.givenOn,delta:Math.round((new Date(p.eta)-new Date(ps[i].eta))/864e5),eta:p.eta}));
  const maxD=Math.max(5,...ev.map(e=>Math.abs(e.delta)));
  DK.scope(cv,(ctx,w,h,t)=>{const {C,label,dot}=DK;if(st.t0==null)st.t0=t;const live=sgLive(),x0=10,x1=w-10,mid=h/2+4,A=h/2-16,X=d=>x0+(x1-x0)*((new Date(d)-new Date(d0))/864e5)/span;
    /* chart paper: a line a week, finer every day */
    for(let k=0;k<=span;k++){const x=x0+(x1-x0)*k/span;ctx.globalAlpha=k%7?.25:.7;ctx.fillStyle=C["ink-4"];ctx.fillRect(x,8,1,h-14);}
    ctx.globalAlpha=.8;ctx.fillStyle=C["ink-4"];ctx.fillRect(x0,mid,x1-x0,1);
    const prog=live?Math.min(1,(t-st.t0)/1800):1,px=x0+(x1-x0)*prog;
    /* the trace: quiet hum, then a damped ring-down after every new ETA */
    ctx.globalAlpha=1;ctx.strokeStyle=C.ink;ctx.lineWidth=1.3;ctx.beginPath();
    for(let x=x0;x<=px;x+=1){let y=0;ev.forEach(e=>{const ex=X(e.d),dx=x-ex;if(dx<0||dx>90)return;const amp=e.delta/maxD*A;y+=-amp*Math.exp(-dx/22)*Math.cos(dx*.42);});
      y+=Math.sin(x*1.7)*.6;if(x===x0)ctx.moveTo(x,mid+y);else ctx.lineTo(x,mid+y);}ctx.stroke();
    ev.forEach(e=>{const ex=X(e.d);if(ex>px)return;const col=e.delta>0?C["pen-1"]:e.delta<0?C["pen-3"]:C["ink-3"],yy=mid-e.delta/maxD*A;
      dot(ctx,ex,yy,2.4,col);label(ctx,(e.delta>0?"+":"")+e.delta+" d",ex+5,yy+(e.delta>=0?-6:8),{font:DK.MONO,size:9,weight:600,align:"left",color:col});
      label(ctx,fmtDate(e.d).slice(0,5),ex,h-3,{font:DK.MONO,size:7.5,weight:400,base:"bottom"});});
    label(ctx,fmtDate(d0).slice(0,5),x0,h-3,{font:DK.MONO,size:7.5,weight:400,align:"left",base:"bottom"});
    if(prog<1){dot(ctx,px,mid,2.5,C["pen-1"]);ctx.globalAlpha=.3;ctx.fillStyle=C["pen-1"];ctx.fillRect(px,6,1,h-10);}
    ctx.globalAlpha=1;},{still:2000});}

/* =============== 7 · MOTION — power-on, channel change =============== */
/* the first open: the screen comes on like a tube — a line of light that opens to the page */
{const orig=moPowerOn;moPowerOn=function(){const o=document.createElement("div");o.className="sg-crt";o.innerHTML="<i></i>";document.body.appendChild(o);
  o.firstChild.animate([{transform:"scaleX(0)",opacity:1},{transform:"scaleX(1)",opacity:1,offset:.4},{transform:"scaleX(1) scaleY(60)",opacity:0}],{duration:700,easing:"cubic-bezier(.5,0,.2,1)"});
  o.animate([{opacity:1},{opacity:1,offset:.45},{opacity:0}],{duration:760,easing:"ease-out"}).onfinish=()=>o.remove();setTimeout(orig,280);};}
/* changing workspace is changing channel: a burst of static, then the page tunes in and its
   heading decodes */
moScan=function(){const m=document.getElementById("main");if(!m)return;const r=m.getBoundingClientRect(),o=document.createElement("div");o.className="sg-static";
  o.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
  for(let i=0;i<9;i++){const b=document.createElement("i");b.style.top=(Math.random()*100)+"%";b.style.height=(1+Math.random()*5)+"px";b.style.left=(Math.random()*30)+"%";b.style.width=(30+Math.random()*70)+"%";o.appendChild(b);
    b.animate([{transform:"translateX(-12%)",opacity:.9},{transform:"translateX(14%)",opacity:0}],{duration:200+Math.random()*180,easing:"steps(4)"});}
  document.body.appendChild(o);setTimeout(()=>o.remove(),420);
  m.animate([{clipPath:"inset(49.5% 0 49.5% 0)",filter:"brightness(1.6) contrast(1.2)"},{clipPath:"inset(0 0 0 0)",filter:"none"}],{duration:380,easing:"cubic-bezier(.2,.9,.2,1)"});
  const hd=m.querySelector("h1");if(hd&&typeof V2!=="undefined"&&hd.childElementCount===0&&hd.textContent.length<70)V2.decode(hd,hd.textContent,22);};

/* =============== start =============== */
{const go=()=>{if(!benchOn())return;sgMountMark();sgMountField();};
  const d=document.getElementById("main");if(d)new MutationObserver(()=>{if(!SGF.cv||!document.querySelector("#mark.sg"))go();}).observe(d,{childList:true});setTimeout(go,0);
  /* a theme change redraws the mark and the tab icon in the new ink */
  new MutationObserver(()=>{setTimeout(()=>{SGM.drawn="";if(benchOn())sgFavicon();go();SGF.need=true;},30);}).observe(document.documentElement,{attributes:true,attributeFilter:["data-mode","data-theme"]});}
