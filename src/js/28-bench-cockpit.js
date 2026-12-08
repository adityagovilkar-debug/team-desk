/* ---------- Today cockpit ---------- */
const PIPE_ST=["new","progress","review","done"];   /* blocked tickets sit at In progress, drawn red */
const PIPE_LBL={new:"NEW",progress:"IN PROGRESS",review:"REVIEW",done:"DONE 30D"};
function pipeStation(t){return t.myStatus==="blocked"?"progress":t.myStatus;}
function pipelineData(){const cut=addDays(-30);
  return state.settings.teams.map(tm=>({tm,items:state.tickets.filter(t=>t.team===tm.id&&(isOpen(t)||(isClosed(t)&&t.closedDate>=cut)))
    .map(t=>({t,si:PIPE_ST.indexOf(pipeStation(t)),blocked:t.myStatus==="blocked"||(isOpen(t)&&openHurdles(t).length>0),missed:promiseMissed(t)}))}));}
function ticketETA(t){const p=latestPromise(t);return p&&p.eta?p.eta:"";}
function nextSyncAny(){return state.settings.teams.map(tm=>{const nx=nextSyncFor(tm.id);return nx?{tm,nx}:null;}).filter(Boolean).sort((a,b)=>a.nx.inDays-b.nx.inDays)[0]||null;}
function cockpitCounts(){const T=state.tickets,open=T.filter(isOpen);
  return{open,blocked:open.filter(t=>openHurdles(t).length||t.myStatus==="blocked"),missed:open.filter(promiseMissed),
    ns:nextSyncAny(),live:state.syncs.filter(s=>!s.closed),vt:vendorTeams()[0]||null};}
const CK_TILES=[
  {no:"01",pen:"var(--pen-2)",st:"live",nm:"Open tickets",bl:"Both teams — the ring splits by where each ticket stands."},
  {no:"02",pen:"var(--pen-1)",st:"sweeping",nm:"ETAs & due dates",bl:"Radar — distance from the centre is days past the ETA; the inner ring is due within 7 days."},
  {no:"03",pen:"var(--pen-4)",st:"countdown",nm:"Next sync",bl:"Days to the next status call, and the tickets queued to ask about."},
  {no:"04",pen:"var(--pen-6)",st:"this quarter",nm:"Vendor hours",bl:"Approved and pending hours against this quarter's contract."}];
function cockpitHTML(agHtml){const c=cockpitCounts(),worst=c.missed.reduce((m,t)=>Math.max(m,-daysUntil(ticketETA(t))),0);
  const tiles=CK_TILES.map(x=>({...x}));
  if(!c.vt){const lr=liveRisks();tiles[3]={no:"04",pen:"var(--pen-6)",st:"live",nm:"Risks",bl:"Live risks by severity — high ones pulse until they're reviewed."};}
  const q=curQuarter(),vr=c.vt?quarterRollup(c.vt.id,q):null;
  const foot=[`${c.open.length}<small>of ${state.tickets.length}</small>`,
    `${c.missed.length}<small>past ETA${c.missed.length?" · worst "+worst+" d":""}</small>`,
    c.ns?`${c.ns.nx.inDays===0?"today":c.ns.nx.inDays===1?"tomorrow":c.ns.nx.inDays+"<small>d</small>"}<small>${esc(c.ns.tm.name)} · ${queueFor(c.ns.tm.id).length} to ask</small>`:`—<small>no sync days set</small>`,
    c.vt?`${Math.round(vr.approved)}<small>of ${vr.contracted!=null?vr.contracted+" h":"— h (no contract)"}${vr.pending?" · "+Math.round(vr.pending)+" pending":""}</small>`
      :`${liveRisks().length}<small>live · ${liveRisks().filter(r=>r.severity==="high").length} high</small>`];
  const eps=state.epics.filter(e=>!e.closed).sort((a,b)=>HEALTH_ORDER.indexOf(b.health)-HEALTH_ORDER.indexOf(a.health)||(a.targetDate||"9999").localeCompare(b.targetDate||"9999")).slice(0,6);
  const lanesN=Math.max(1,state.settings.teams.length);
  const ns=c.ns,live=c.live;
  return `<div class="ck-unit ck-hero"><canvas class="flow" id="ckFlow"></canvas>
      <div class="ck-hero-in"><div class="ck-lbl">${esc(new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"}))}</div>
        <h1 id="ckGreet">${esc(greetText())}</h1>
        <div class="ck-sub"><b>${c.open.length}</b> open &nbsp;·&nbsp; <b class="${c.blocked.length?"bad":""}">${c.blocked.length}</b> blocked &nbsp;·&nbsp; <b class="${c.missed.length?"bad":""}">${c.missed.length}</b> past ETA &nbsp;·&nbsp; ${ns?`next sync <b>${ns.nx.inDays===0?"today":ns.nx.inDays===1?"tomorrow":"in "+ns.nx.inDays+" d"}</b> (${esc(ns.tm.name)})`:"no sync days set"}</div>
        <button class="ck-search" id="ckSearch"><span class="caret"></span>Find a ticket, a person, an update, a hurdle…<kbd>Ctrl K</kbd></button>
        <div class="ck-acts"><button class="primary" id="ckNew">＋ New ticket</button><button id="ckSync">🎙 ${live.length?"Resume sync":"Start a sync"}</button><button id="ckAgenda">Point to raise</button><button id="ckBrief">Boss brief</button><button id="ckScore">Scorecard</button></div></div>
      <div class="ck-clock"><div class="ck-lbl" style="text-align:right">local · offline · ${state.settings.autosave?"autosave on":"autosave off"}</div><div class="big"><canvas id="ckClockM" title="The time — the minutes wipe in as they change"></canvas><small id="ckClock"></small></div></div></div>
    <div class="ck-banners">${state.settings.encryption?"":`<div class="banner" id="encBanner">
      <span>🔓 <b>Not encrypted.</b> This file holds named colleagues, skill ratings and commitment history — worth protecting on a work laptop.</span>
      <button class="primary sm" id="bnEnc">Set master password</button></div>`}
    ${live.length?`<div class="banner blue">
      <span>🎙 <b>Sync in progress</b> — ${esc(live[0].title||teamOf(live[0].team).name)} (${fmtDate(live[0].date)})</span>
      <button class="primary sm" id="bnResume">Resume</button></div>`:""}</div>
    ${agHtml||""}
    <div class="ck-sech"><span class="ck-lbl">Pulse · read from your data file</span></div>
    <div class="ck-tiles">${tiles.map((x,i)=>`<div class="ck-unit ck-tile" data-i="${i}" style="--pen:${x.pen}"><div class="top"><span class="no">${x.no}</span><span class="st"><i></i><span>${x.st}</span></span></div>
      <canvas></canvas><div class="nm">${x.nm}</div><div class="bl">${x.bl}</div><div class="ft"><span>${foot[i]}</span><span class="go">Open ›</span></div></div>`).join("")}</div>
    <div class="ck-grid">
      <div class="ck-unit go" id="ckPipeU" style="--pen:var(--pen-2)" title="Open the ticket list"><div class="ck-head"><h2>Delivery pipeline</h2><span class="ck-meta">${c.open.length} open · ${c.blocked.length} blocked · ${state.tickets.filter(t=>isClosed(t)&&t.closedDate>=addDays(-30)).length} done in 30 d</span></div>
        <canvas id="ckPipe" style="width:100%;height:${lanesN*96+8}px;display:block"></canvas>
        <div class="ck-note"><span class="ring"></span><span>Each dot is a ticket, parked at the stage you have it at, one lane per team. A <b>red ring</b> is blocked (status or an open hurdle), a <b>red pulse</b> is past its latest ETA. Streams run as far as each team's work has travelled.</span></div></div>
      <div class="ck-unit"><div class="ck-head"><h2>Epics</h2><span class="ck-meta">${state.epics.filter(e=>!e.closed).length} open</span></div>
        ${eps.length?eps.map(e=>{const s=epicSignals(e),dis=healthDisagrees(e);return `<div class="ck-ep" data-e="${e.id}" style="--pen:${EPIC_HEALTH[e.health].color}"><canvas></canvas><div style="min-width:0"><div class="ec">◆ ${esc(e.code||"EPIC")} · ${esc(EPIC_HEALTH[e.health].label.toLowerCase())}</div><div class="en">${esc(e.name||"(unnamed epic)")}</div>
          <div class="es">${s.done}/${s.ts.length} tickets done${e.targetDate?" · target "+fmtDate(e.targetDate):""}${s.blocked.length?` · <b>${s.blocked.length} blocked</b>`:""}${dis?` · <b>tickets read ${esc(EPIC_HEALTH[dis].label.toLowerCase())}</b>`:""}</div></div></div>`;}).join(""):`<div class="ck-empty">No open epics.</div>`}</div>
      <div class="ck-unit"><div class="ck-head"><h2>Next 10 weeks</h2><span class="ck-meta">syncs · ETAs & due · actions · risk reviews</span></div><canvas id="ckCal" data-still="1700" style="width:100%;height:158px;display:block"></canvas></div>
    </div>`;}
function mountCockpit(host){const {dot,ring,dotArc,dotRing,label,C,scope,rng,TAU}=DK;
  const q=s=>host.querySelector(s);
  const goTickets=sts=>{renderTicketSidebar._sts=sts||[];view="tickets";renderApp();};
  const c=cockpitCounts();
  q("#ckSearch").onclick=()=>document.getElementById("globalSearch").focus();
  q("#ckNew").onclick=()=>openQuickAdd();
  q("#ckSync").onclick=()=>{if(c.live.length)openCall("sync",c.live[0].id);else{view="sync";renderApp();}};
  q("#ckAgenda").onclick=()=>openAgendaModal();
  q("#ckBrief").onclick=()=>openBossBrief();
  q("#ckScore").onclick=()=>openScorecard();
  const be=q("#bnEnc");if(be)be.onclick=setMasterPassword;
  const br=q("#bnResume");if(br)br.onclick=()=>openCall("sync",c.live[0].id);
  q("#ckPipeU").onclick=()=>goTickets(OPEN_STATUSES.slice());
  host.querySelectorAll(".ck-ep").forEach(el=>el.onclick=()=>{activeEpicId=el.dataset.e;view="epics";renderApp();});
  const bc=q("#ckClock");if(bc){const d=new Date();bc.textContent=":"+p2(d.getSeconds());}
  const mv=motionOn(),today=todayStr();
  /* the clock: HH:MM in the dot-matrix font; the colon blinks; a new minute wipes in */
  {const cv=q("#ckClockM");if(cv)scope(cv,(ctx,w,h,t,dt,s)=>{const d=new Date(),hm=p2(d.getHours())+":"+p2(d.getMinutes()),str=mv&&d.getSeconds()%2?hm.replace(":",";"):hm;
    if(s.cur!==hm){s.from=s.cur||hm;s.cur=hm;s.t0=t;}const cell=h/7,x=w-V2.matrixLayout(hm).cols*cell;
    if(s.from!==hm&&t-s.t0<900)V2.matrixWipe(ctx,C,s.from,hm,x,0,cell,t-s.t0,C.ink,C["pen-2"]);else V2.matrixText(ctx,C,str,x,0,cell,C.ink);});}
  /* hero: a flow field, one stream colour per status, denser where more tickets sit */
  {const N=mv?520:0,P=[],r=rng(7);
    const ws=(()=>{const k={new:0,progress:0,blocked:0,review:0,done:0};state.tickets.forEach(t=>{if(k[t.myStatus]!=null)k[t.myStatus]++;});
      const a=Object.entries(k).map(([s,n])=>[MY_CK[s],1+n*2]),sum=a.reduce((x,y)=>x+y[1],0);return a.map(([p,n])=>[p,n/sum]);})();
    const spawn=(p,w,h)=>{p.x=r()*w;p.y=r()*h;p.life=60+r()*160;let u=r(),acc=0;p.pen=ws[0][0];for(const [pen,wt] of ws){acc+=wt;if(u<=acc){p.pen=pen;break;}}};
    for(let i=0;i<N;i++)P.push({});
    scope(q("#ckFlow"),(ctx,w,h,t,dt,s)=>{
      if(s.fresh){ctx.fillStyle=C.paper;ctx.globalAlpha=1;ctx.fillRect(0,0,w,h);P.forEach(p=>spawn(p,w,h));}
      ctx.globalAlpha=.07;ctx.fillStyle=C.paper;ctx.fillRect(0,0,w,h);ctx.lineWidth=1;const tt=t*.00006;
      for(const p of P){const a=Math.sin(p.x*.0036+tt*3)*1.6+Math.cos(p.y*.006-tt*2)*1.2+.25,sp=.55+.35*Math.sin(tt*5+p.y*.01);
        const nx=p.x+Math.cos(a)*sp*dt*.108,ny=p.y+Math.sin(a)*sp*dt*.06;ctx.globalAlpha=.3;ctx.strokeStyle=C[p.pen]||C["ink-3"];
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(nx,ny);ctx.stroke();p.x=nx;p.y=ny;
        if(--p.life<0||p.x<-5||p.x>w+5||p.y<-5||p.y>h+5)spawn(p,w,h);}
      ctx.globalAlpha=.35;ctx.fillStyle=C.paper;ctx.fillRect(0,0,Math.min(w*.46,620),h);},{keep:true});}
  /* tiles */
  const tiles=host.querySelectorAll(".ck-tile");
  tiles[0].onclick=()=>goTickets(OPEN_STATUSES.slice());
  tiles[1].onclick=()=>goTickets(OPEN_STATUSES.slice());
  tiles[2].onclick=()=>{if(c.ns)startSync(c.ns.tm.id);else{view="sync";renderApp();}};
  tiles[3].onclick=()=>{if(c.vt){effortTeam=c.vt.id;effortTab="capacity";view="effort";}else{activeRiskId=null;view="risks";}renderApp();};
  {const st={v:mv?0:1};scope(tiles[0].querySelector("canvas"),(ctx,w,h,t,dt)=>{
    const segs=["blocked","progress","review","new"].map(s=>[s,state.tickets.filter(x=>x.myStatus===s).length]),tot=Math.max(1,segs.reduce((n,x)=>n+x[1],0));
    st.v+=(1-st.v)*DK.ease(dt,.05);const n=72,R=Math.min(w,h)/2-8,cx=w/2+22,cy=h/2,spin=mv?t*.00004:0;
    for(let i=0;i<n;i++){const f=i/n,a=-Math.PI/2+f*TAU+spin;let pen=null,run=0;for(const [s,k] of segs){run+=k/tot;if(f<run){pen=MY_CK[s];break;}}
      const x=cx+Math.cos(a)*R,y=cy+Math.sin(a)*R;if(pen&&f<st.v&&c.open.length)dot(ctx,x,y,2,C[pen],.9);else dot(ctx,x,y,1.05,C["ink-4"]);}
    label(ctx,String(c.open.length),cx,cy-5,{font:DK.MONO,size:24,weight:600,color:C.ink});
    label(ctx,"OPEN",cx,cy+15,{size:8,spacing:2});
    const SH={blocked:"blocked",progress:"in progress",review:"review",new:"new"};
    segs.forEach(([s,k],i)=>{dot(ctx,8,12+i*14,2.5,C[MY_CK[s]]);label(ctx,`${k} ${SH[s]}`,16,12+i*14,{font:DK.MONO,size:9,weight:400,align:"left",color:C["ink-2"]});});});}
  scope(tiles[1].querySelector("canvas"),(ctx,w,h,t)=>{
    const cx=w/2,cy=h/2+2,R=Math.min(w,h)/2-6;[1,.66,.33].forEach(k=>ring(ctx,cx,cy,R*k,C["rule-strong"],.9));
    for(let i=0;i<48;i++){const a=i/48*TAU;dot(ctx,cx+Math.cos(a)*R,cy+Math.sin(a)*R,.8,C["ink-4"]);}
    const sw=mv?(t*.0012)%TAU:-Math.PI/2;
    if(mv)for(let k=0;k<26;k++){const a=sw-k*.03;ctx.globalAlpha=.16*(1-k/26);ctx.strokeStyle=C["pen-1"];ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);ctx.stroke();}
    c.open.forEach(tk=>{const eta=ticketETA(tk),d=eta||tk.dueDate;if(!d)return;const n=daysUntil(d);if(n>7)return;const late=n<0,a=hashAngle(tk.id);
      const r=late?R*(.36+Math.min(.6,-n/120)):R*(.1+n/7*.2),x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;
      const since=((sw-a)%TAU+TAU)%TAU,glow=mv?Math.max(.3,1-since/TAU*1.3):1,pen=late?C["pen-1"]:C["pen-4"];
      dot(ctx,x,y,late?2.8:2.2,pen,glow);if(glow>.8)ring(ctx,x,y,6+(1-glow)*20,pen,.35);
      label(ctx,(tk.ticketId||tk.title||"").slice(-6),x+6,y-6,{font:DK.MONO,size:8,weight:400,align:"left",color:C["ink-3"]});});
    dot(ctx,cx,cy,1.6,C.ink);});
  {const st={f:0},ns=c.ns,qn=ns?queueFor(ns.tm.id).length:0;scope(tiles[2].querySelector("canvas"),(ctx,w,h,t,dt)=>{
    const tgt=ns?1-Math.min(7,ns.nx.inDays)/7:0;st.f=mv?st.f+(tgt-st.f)*DK.ease(dt,.05):tgt;
    const cx=w/2,cy=h/2+10,R=Math.min(w/2,h/1.55)-6;dotArc(ctx,cx,cy,R,st.f,40,ns&&ns.nx.inDays===0?C["pen-1"]:C["pen-4"]);
    label(ctx,ns?(ns.nx.inDays===0?"TODAY":ns.nx.inDays+" d"):"—",cx,cy+18,{font:DK.MONO,size:15,weight:600,color:C.ink});
    label(ctx,ns?ns.nx.dow.toUpperCase()+" · "+qn+" QUEUED":"NO SYNC DAYS",cx,cy+33,{size:7.5,spacing:2});
    if(ns)teamMark(ctx,10,12,ns.tm.id,3.2);});}
  if(c.vt){const vr=quarterRollup(c.vt.id,curQuarter()),cap=vr.contracted||Math.max(vr.total,1),cells=60;
    scope(tiles[3].querySelector("canvas"),(ctx,w,h,t,dt,s)=>{const cols=15,rows=4,gx=(w-24)/cols,gy=Math.min(18,(h-26)/rows),x0=12+gx/2,y0=10;
      const ap=Math.round(Math.min(cells,vr.approved/cap*cells)),pe=Math.round(Math.min(cells-ap,vr.pending/cap*cells)),over=vr.total>cap&&vr.contracted!=null;
      const grow=mv?Math.min(1,(performance.now()-s.born)/900):1;
      for(let i=0;i<cells;i++){const x=x0+(i%cols)*gx,y=y0+Math.floor(i/cols)*gy,lit=i<cells*grow;
        if(i<ap&&lit)dot(ctx,x,y,2.6,C["pen-6"]);else if(i<ap+pe&&lit)ring(ctx,x,y,2.4,C["pen-6"],.9,1.2);else dot(ctx,x,y,1.05,C["ink-4"]);}
      if(over&&mv){const pulse=(Math.sin(t*.005)+1)/2;ring(ctx,x0+(cols-1)*gx,y0+(rows-1)*gy,4+pulse*5,C.bad,.5*(1-pulse));}
      label(ctx,quarterLabel(curQuarter()).toUpperCase()+" · "+(vr.contracted!=null?Math.round(vr.total/cap*100)+"% USED":"NO CONTRACT SET"),w/2,h-6,{size:7.5,spacing:2});});}
  else{const rk=liveRisks().slice(0,24);
    scope(tiles[3].querySelector("canvas"),(ctx,w,h,t)=>{const sev=["high","medium","low"],xs=[w*.2,w*.5,w*.8];
      sev.forEach((sv,i)=>{const list=rk.filter(r=>r.severity===sv),pen=sv==="high"?C["pen-1"]:sv==="medium"?C["pen-4"]:C["ink-3"];
        for(let k=0;k<8;k++){const x=xs[i]+((k%4)-1.5)*11,y=h*.32+Math.floor(k/4)*12;
          if(k<list.length){dot(ctx,x,y,3,pen);if(sv==="high"&&mv&&riskNeedsReview(list[k])){const p=(Math.sin(t*.005+k)+1)/2;ring(ctx,x,y,4+p*5,pen,.45*(1-p));}}
          else dot(ctx,x,y,1.05,C["ink-4"]);}
        label(ctx,String(list.length),xs[i],h*.72,{font:DK.MONO,size:14,weight:600,color:C.ink});
        label(ctx,sv.toUpperCase(),xs[i],h-5,{size:7.5,spacing:2});});});}
  /* delivery pipeline: one lane per team, stations New → In progress → Review → Done (30 d) */
  scope(q("#ckPipe"),(ctx,w,h,t,dt,s)=>{const lanes=s.data,n=lanes.length;
    if(!lanes.some(l=>l.items.length)){label(ctx,"No open tickets yet — they appear here as they move from New to Done.",w/2,h/2,{size:11,weight:400,color:C["ink-3"]});return;}
    if(!s.P){s.P=[];const r=rng(21);for(let i=0;i<70*n;i++)s.P.push({u:r(),s:.35+r()*.8,j:r()-.5,lane:i%n});}
    const laneH=(h-8)/n,x0=w*.1,x1=w*.9,last=PIPE_ST.length-1,xs=PIPE_ST.map((_,i)=>x0+(x1-x0)*(i/last)),pens=PIPE_ST.map(k=>C[MY_CK[k]]);
    lanes.forEach((ln,li)=>{const y=laneH*li+laneH*.52;
      teamMark(ctx,8,laneH*li+10,ln.tm.id,3);
      label(ctx,String(ln.tm.name||"").toUpperCase()+(ln.tm.outsourced?" · VENDOR":""),16,laneH*li+10,{size:8,spacing:2,align:"left"});
      for(let x=xs[0];x<=xs[last];x+=7)dot(ctx,x,y,.85,C["ink-4"]);
      const far=Math.max(0,...ln.items.map(x=>x.si));
      if(far>0)s.P.forEach(p=>{if(p.lane!==li)return;if(mv)p.u+=p.s*dt*.00007;if(p.u>1)p.u-=1;
        const u=p.u*far/last,x=xs[0]+(xs[last]-xs[0])*u,k=Math.min(last,Math.round(u*last));
        dot(ctx,x,y+p.j*7*Math.sin(p.u*Math.PI*4),1.1,pens[k],.18+.35*Math.sin(p.u*Math.PI));});
      PIPE_ST.forEach((st,si)=>{const sx=xs[si],pen=pens[si];
        ring(ctx,sx,y,11,pen,.9);ring(ctx,sx,y,15,pen,.18);
        const parked=ln.items.filter(x=>x.si===si),show=parked.slice(0,7);
        label(ctx,String(parked.length),sx,y+26,{font:DK.MONO,size:10,weight:600,color:C.ink});label(ctx,PIPE_LBL[st],sx,y+38,{size:7.5,spacing:2});
        show.forEach((it,k)=>{const px=sx+(k-(show.length-1)/2)*11,pulse=mv?(Math.sin(t*.004+k+li*2)+1)/2:0;
          if(it.blocked&&si<last)ring(ctx,px,y,3.4,C["pen-1"],.95,1.4);else dot(ctx,px,y,3.2,pen);
          if(it.missed)ring(ctx,px,y,4+pulse*5,C["pen-1"],.45*(1-pulse));
          if(show.length<=4)label(ctx,String(it.t.ticketId||"").slice(-5),px,y-15-(k%2)*10,{font:DK.MONO,size:8,weight:400,color:C["ink-3"]});});
        if(parked.length>show.length)label(ctx,"+"+(parked.length-show.length),sx+show.length*5.5+8,y,{font:DK.MONO,size:9,weight:600,color:C["ink-2"],align:"left"});});});
  },{data:pipelineData()});
  /* epic rings — share of the epic's tickets done, in the epic's health pen */
  host.querySelectorAll(".ck-ep").forEach(el=>{const e=state.epics.find(x=>x.id===el.dataset.e);if(!e)return;const s=epicSignals(e),f=s.ts.length?s.done/s.ts.length:0,st={v:mv?0:f};
    scope(el.querySelector("canvas"),(ctx,w,h,t,dt)=>{st.v+=(f-st.v)*DK.ease(dt,.04);dotRing(ctx,w/2,h/2,w/2-5,st.v,32,C[HEALTH_CK[e.health]]||C["pen-5"],mv?t*.00008:0);
      label(ctx,Math.round(st.v*100)+"%",w/2,h/2,{font:DK.MONO,size:10,color:C.ink});});});
  /* 10-week calendar: sync days, ETAs & due dates, action points, risk reviews */
  scope(q("#ckCal"),(ctx,w,h,t,dt,s)=>{const W=10,cw=(w-40)/W,ch=(h-30)/7,start=new Date(today+"T00:00:00");start.setDate(start.getDate()-((start.getDay()+6)%7));
    const age=(performance.now()-s.born)/900;["M","T","W","T","F","S","S"].forEach((d,i)=>label(ctx,d,10,20+i*ch+ch/2,{size:7.5}));
    const syncDow=new Set();state.settings.teams.forEach(tm=>((state.settings.syncDays||{})[tm.id]||[]).forEach(d=>syncDow.add(d)));
    const eta=new Set(),due=new Set();c.open.forEach(x=>{const e=ticketETA(x);if(e)eta.add(e);if(x.dueDate)due.add(x.dueDate);});
    const act=new Set(openActionsAll().filter(x=>x.action.due).map(x=>x.action.due)),rv=new Set(liveRisks().filter(r=>r.reviewOn).map(r=>r.reviewOn));
    let lastM=-1;
    for(let cc=0;cc<W;cc++)for(let r=0;r<7;r++){const d=new Date(start);d.setDate(d.getDate()+cc*7+r);const di=dstr(d),x=34+cc*cw+cw/2,y=20+r*ch+ch/2;
      if(d.getMonth()!==lastM&&r===0){lastM=d.getMonth();label(ctx,d.toLocaleDateString("en-GB",{month:"short"}).toUpperCase(),x,6,{size:7.5,spacing:1.5,color:C["ink-2"]});}
      const vis=mv?Math.max(0,Math.min(1,age*1.4-cc*.12)):1;if(!vis)continue;
      if(di===today){ring(ctx,x,y,6,C.ink,vis);dot(ctx,x,y,2.4,C.ink,vis);continue;}
      if(rv.has(di)&&di>=today){ring(ctx,x,y,3.2,C["pen-1"],vis,1.3);continue;}
      if(eta.has(di)||due.has(di)){dot(ctx,x,y,2.8,C["pen-2"],vis);if(eta.has(di))ring(ctx,x,y,6,C["pen-2"],.3*vis);continue;}
      if(act.has(di)){ring(ctx,x,y,3,C["pen-5"],vis,1.2);continue;}
      if(syncDow.has(d.getDay())&&di>today){dot(ctx,x,y,2.2,C["pen-4"],.85*vis);continue;}
      dot(ctx,x,y,r>4?.8:1.1,C["ink-4"],(di<today?.5:1)*vis);}
    [["pen-4","sync"],["pen-2","ETA/due"],["pen-5","action"],["pen-1","risk"]].forEach(([p,l],i)=>{const lx=w-214+i*54;
      if(p==="pen-5"||p==="pen-1")ring(ctx,lx,h-5,2.4,C[p],1,1.2);else dot(ctx,lx,h-5,2.2,C[p]);label(ctx,l,lx+6,h-5,{size:8,weight:400,align:"left",color:C["ink-3"]});});});
}

