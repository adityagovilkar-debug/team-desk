/* ===================== INSIGHTS ===================== */
function weeksBack(n){
  const out=[],now=new Date(todayStr()+"T00:00:00");
  const dow=(now.getDay()+6)%7;                       /* Monday-start weeks */
  const thisMon=new Date(now.getTime()-dow*86400000);
  for(let i=n-1;i>=0;i--){
    const st=new Date(thisMon.getTime()-i*7*86400000);
    out.push({start:dstr(st),end:dstr(new Date(st.getTime()+6*86400000)),
      label:st.getDate()+" "+MONTH_ABBR[st.getMonth()]});
  }
  return out;
}
function medianOf(a){if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;
  return s.length%2?s[m]:Math.round((s[m-1]+s[m])/2);}
function cycleDays(t){
  if(!isClosed(t)||!t.raisedDate)return null;
  const d=Math.round((new Date(t.closedDate+"T00:00:00")-new Date(t.raisedDate+"T00:00:00"))/86400000);
  return d>=0?d:null;
}
function insightsData(weeks){
  const teams=state.settings.teams;
  const S=teams.map(tm=>({key:tm.id,label:tm.name,color:teamChartColor(tm.id)}));
  /* 1 — throughput */
  const wk=weeksBack(weeks);
  const throughput=wk.map(w=>{const row={label:w.label};
    teams.forEach(tm=>{row[tm.id]=state.tickets.filter(t=>t.team===tm.id&&isClosed(t)&&t.closedDate>=w.start&&t.closedDate<=w.end).length;});
    return row;});
  /* 2 — ageing of open work */
  const buckets=[["≤ 7 days",0,7],["8–14 days",8,14],["15–30 days",15,30],["over 30 days",31,1e9]];
  const ageing=buckets.map(([label,lo,hi])=>{const row={label};
    teams.forEach(tm=>{row[tm.id]=state.tickets.filter(t=>t.team===tm.id&&isOpen(t)&&t.raisedDate&&(()=>{
      const a=Math.max(0,-daysUntil(t.raisedDate));return a>=lo&&a<=hi;})()).length;});
    return row;});
  /* 3 — where delays come from (total days blocked per hurdle kind) */
  const delay={};
  state.tickets.forEach(t=>t.hurdles.forEach(h=>{
    const end=h.resolvedOn||todayStr();
    const d=Math.max(0,Math.round((new Date(end+"T00:00:00")-new Date(h.raisedOn+"T00:00:00"))/86400000));
    const k=HURDLE_KINDS[h.kind].label;
    delay[k]=delay[k]||{days:0,n:0};delay[k].days+=d;delay[k].n++;}));
  const delays=Object.entries(delay).map(([label,v])=>({label,v:v.days,n:v.n}))
    .sort((a,b)=>b.v-a.v);
  /* 4 — cycle time by tag (median days raised→closed) */
  const byTag={};
  state.tickets.forEach(t=>{const c=cycleDays(t);if(c===null)return;
    t.tags.forEach(g=>{(byTag[g]=byTag[g]||[]).push(c);});});
  const cycle=Object.entries(byTag).map(([label,arr])=>({label,v:medianOf(arr),n:arr.length}))
    .sort((a,b)=>b.v-a.v).slice(0,8);
  /* 5 — current load */
  const load=state.people.map(p=>({label:p.name,v:openLoad(p.id),team:p.team}))
    .filter(x=>x.v>0).sort((a,b)=>b.v-a.v);
  /* 6 — commitment reliability: slip bands per team */
  const rel=teams.map(tm=>{
    const ts=state.tickets.filter(t=>t.team===tm.id&&t.promises.length);
    return {label:tm.name,b0:ts.filter(t=>brokenETAs(t)===0).length,
      b1:ts.filter(t=>brokenETAs(t)===1).length,b2:ts.filter(t=>brokenETAs(t)>=2).length};
  }).filter(r=>r.b0+r.b1+r.b2>0);
  /* 7 — conduct: which KIND of failure each team has.
     Deliberately the cross-team cut. The Performance tab's Patterns view goes deep
     on one team; what Insights adds is the comparison and the trend. */
  const AREA_ORDER=["Communication","Commitment","Quality","Analysis","Effort","Process","Impact"];
  const areas=AREA_ORDER.map(g=>{const row={label:g};
    teams.forEach(tm=>{row[tm.id]=state.incidents.filter(x=>x.team===tm.id
      &&x.kinds.some(k=>FAIL_KINDS[k]&&FAIL_KINDS[k].group===g)).length;});
    return row;}).filter(r=>teams.some(tm=>r[tm.id]>0));
  /* 8 — conduct over time: is it getting better or worse? */
  const im={};
  state.incidents.forEach(x=>{const m=(x.date||"").slice(0,7);if(!m)return;
    (im[m]=im[m]||{})[x.team]=(im[m][x.team]||0)+1;});
  const incMonths=Object.keys(im).sort().map(m=>{const row={label:monthLabel(m).slice(0,3)};
    teams.forEach(tm=>{row[tm.id]=im[m][tm.id]||0;});return row;});
  /* 9 — the roll-call: level, flow, and the arithmetic that doesn't add up.
     One block per team, because the vocabulary is per team and the series are only
     comparable within one. Everything here is what they CLAIM — see the caveat the
     card carries; it is not measured, and the tool never pretends otherwise. */
  const roll=teams.map(tm=>{
    const rs=rollRecorded(tm.id).slice(-12);
    if(rs.length<2)return null;
    const names=[...new Set(rs.flatMap(r=>r.demands.counts.map(c=>c.status)))];
    const rows=rs.map(r=>{const row={label:fmtDate(r.date).slice(0,5),date:r.date,
      s_total:rollTotal(r.demands),s_inc:rollTotal(r.incidents)};
      names.forEach(nm=>{row["s_"+nm]=laneCount(r.demands,nm)||0;});return row;});
    const cur=rs[rs.length-1],prev=rs[rs.length-2];
    const bal=[];
    for(let i=1;i<rs.length;i++){const b=rollBalance(rs[i],rs[i-1],"demands");
      if(b&&b.gap!==0)bal.push({date:rs[i].date,expected:b.expected,actual:b.actual,gap:b.gap,closed:b.closed,added:b.added,prevTotal:b.prevTotal});}
    const floors=names.map(nm=>({nm,fl:rollFloor(tm.id,"demands",nm)})).filter(x=>x.fl&&x.fl.flag);
    return {team:tm,rs,rows,names,cur,prev,bal,floors,
      deltas:rollDeltas(cur,prev,"demands").sort((a,b)=>Math.abs(b.d)-Math.abs(a.d))};
  }).filter(Boolean);
  /* 10 — what the incident notes have taught, and what they never explained */
  const mn=state.mentions;
  const mnStats={total:mn.length,open:mn.filter(mentionNeedsAnswer).length,
    unexplained:mn.filter(x=>x.status==="unexplained").length,
    recurring:mn.filter(x=>x.recurring).length,
    answered:mn.filter(x=>String(x.what||"").trim()).length};
  const mnAreas=Object.entries(mn.reduce((a,x)=>{const k=(x.area||"").trim()||"(no area)";
    a[k]=a[k]||{n:0,ans:0};a[k].n++;if(String(x.what||"").trim())a[k].ans++;return a;},{}))
    .map(([label,v])=>({label,v:v.n,n:v.ans})).sort((a,b)=>b.v-a.v).slice(0,8);
  /* headline stat tiles */
  const open=state.tickets.filter(isOpen);
  const closed=state.tickets.filter(t=>cycleDays(t)!==null);
  const withP=state.tickets.filter(t=>t.promises.length);
  return {S,throughput,ageing,delays,cycle,load,rel,wk,areas,incMonths,roll,mnStats,mnAreas,
    hasIncidents:state.incidents.length>0,
    kpi:{open:open.length,blocked:open.filter(t=>openHurdles(t).length).length,
      median:closed.length?medianOf(closed.map(cycleDays)):null,
      onTime:withP.length?Math.round(withP.filter(t=>brokenETAs(t)===0).length/withP.length*100):null,
      failDays:state.incidents.reduce((a,x)=>a+num(x.costDays),0),
      incidents:state.incidents.length}};
}
function renderInsights(){
  const side=document.getElementById("side");
  const f=renderInsights;
  const weeks=f._weeks||12;
  side.innerHTML=`
    <div class="side-tools">
      <button class="primary" id="inBrief" style="width:100%">👔 Generate boss brief</button>
      <div class="field" style="margin:0"><label>Throughput window</label>
        <select id="inWeeks">${[8,12,26].map(n=>`<option value="${n}" ${n===weeks?"selected":""}>Last ${n} weeks</option>`).join("")}</select></div>
      <label style="display:flex;align-items:center;gap:7px;text-transform:none;font-size:12px;letter-spacing:0;color:var(--muted);margin:0">
        <input type="checkbox" id="inTable" style="width:auto" ${f._table?"checked":""}> Show data as tables</label>
    </div>
    <div class="listwrap"><p class="faint" style="font-size:12px;padding:10px;line-height:1.6">
      Questions worth asking of the data you've been keeping. Each chart answers exactly one.
      <br><br>Every chart has a table view — tick the box above if you'd rather read the numbers,
      or need to paste them somewhere.</p></div>`;
  side.querySelector("#inBrief").onclick=openBossBrief;
  side.querySelector("#inWeeks").onchange=e=>{f._weeks=+e.target.value;renderApp();};
  side.querySelector("#inTable").onchange=e=>{f._table=e.target.checked;renderApp();};

  const det=document.getElementById("detail");
  if(!state.tickets.length){det.innerHTML=nopick("Nothing to chart yet — add some tickets.");return;}
  /* the page takes the full width; its few controls sit in its header (the side column was mostly empty) */
  document.getElementById("main").classList.add("wide");
  const d=insightsData(weeks);
  const T=f._table;
  const card=(title,q,body,empty)=>`<div class="dashcard chcard">
    <h3>${esc(title)}</h3><p class="chq">${esc(q)}</p>
    ${body||`<div class="dash-empty">${esc(empty||"Not enough data yet.")}</div>`}</div>`;
  det.innerHTML=`<div class="dash">
    <div class="dash-head in-head"><h1>Insights</h1><span class="faint">${state.tickets.length} tickets · ${state.people.length} people</span>
      <span style="flex:1"></span>
      <select id="inWeeks2" title="Throughput window">${[8,12,26].map(n=>`<option value="${n}" ${n===weeks?"selected":""}>Last ${n} weeks</option>`).join("")}</select>
      <label class="in-tbl"><input type="checkbox" id="inTable2" ${f._table?"checked":""}> Tables</label>
      <button class="sm" id="inReplay" title="These ${weeks} weeks played back">Replay</button>
      <button class="sm primary" id="inBrief2">👔 Boss brief</button></div>
    <p class="chq" style="margin:-4px 0 12px">Questions worth asking of the data you've been keeping — each chart answers exactly one. Tick Tables to read the numbers instead.</p>
    <div class="bro in-bro">${roHTML("Open now",d.kpi.open)}${roHTML("Blocked",d.kpi.blocked,"",d.kpi.blocked?"bad":"")}
      ${roHTML("Median to close",d.kpi.median===null?"—":d.kpi.median,d.kpi.median===null?"":"d")}
      ${roHTML("First ETA met",d.kpi.onTime===null?"—":d.kpi.onTime+"%","",d.kpi.onTime!==null&&d.kpi.onTime<60?"warn":"")}
      ${d.hasIncidents?roHTML("Days lost to failures",d.kpi.failDays,"",d.kpi.failDays?"bad":""):""}</div>

    <div class="chgrid">
      ${card("Throughput","How much is each team actually closing per week?",
        d.throughput.some(r=>d.S.some(s=>r[s.key]))
          ? chLegend(d.S)+(T?chTable(["Week",...d.S.map(s=>s.label)],d.throughput.map(r=>[r.label,...d.S.map(s=>r[s.key])]))
            :chCols(d.throughput,d.S,{unit:" closed"}))
          : null,"No tickets closed in this window.")}

      ${card("Ageing of open work","What's rotting?",
        d.ageing.some(r=>d.S.some(s=>r[s.key]))
          ? chLegend(d.S)+(T?chTable(["Age",...d.S.map(s=>s.label)],d.ageing.map(r=>[r.label,...d.S.map(s=>r[s.key])]))
            :chBarsH(d.ageing,{series:d.S,unit:""}))
          : null,"Nothing open.")}

      ${card("Where delays come from","What should I escalate?",
        d.delays.length
          ? (T?chTable(["Hurdle kind","Days lost","Count"],d.delays.map(r=>[r.label,r.v,r.n]))
            :chBarsH(d.delays,{unit:"d"}))
          : null,"No hurdles logged yet.")}

      ${card("Cycle time by tag","Is their estimate realistic?",
        d.cycle.length
          ? (T?chTable(["Tag","Median days","Closed"],d.cycle.map(r=>[r.label,r.v,r.n]))
            :chBarsH(d.cycle,{unit:"d"}))
          : null,"Needs a few closed tickets with tags.")}

      ${card("Current load","Who's drowning?",
        d.load.length
          ? (T?chTable(["Person","Open tickets","Team"],d.load.map(r=>[r.label,r.v,teamOf(r.team).name]))
            :chLegend(d.S)+chBarsH(d.load.map(r=>({label:r.label,v:r.v,_c:teamChartColor(r.team)})),
              {series:[{key:"v",label:"",color:"var(--chart-bar)"}],unit:"",perRowColor:true}))
          : null,"Nobody has open tickets.")}

      ${card("Commitment reliability","How often does the first ETA hold?",
        d.rel.length
          ? chLegend([{label:"Held",color:"var(--ord-1)"},{label:"Slipped once",color:"var(--ord-2)"},{label:"Slipped 2+",color:"var(--ord-3)"}])
            +(T?chTable(["Team","Held","Slipped once","Slipped 2+"],d.rel.map(r=>[r.label,r.b0,r.b1,r.b2]))
              :chStacked(d.rel,[{key:"b0",label:"Held",color:"var(--ord-1)"},
                {key:"b1",label:"Slipped once",color:"var(--ord-2)"},
                {key:"b2",label:"Slipped 2+",color:"var(--ord-3)"}]))
          : null,"No ETAs logged yet — log them during syncs and this fills in.")}

      ${d.hasIncidents?card("Where the failures are","Which kind of failure does each team have?",
        d.areas.length
          ? chLegend(d.S)+(T?chTable(["Area",...d.S.map(s=>s.label)],d.areas.map(r=>[r.label,...d.S.map(s=>r[s.key])]))
            :chBarsH(d.areas,{series:d.S,unit:""}))
          : null,"No failure modes tagged yet."):""}

      ${d.hasIncidents?card("Failure trend","Is their conduct improving?",
        d.incMonths.length>1
          ? chLegend(d.S)+(T?chTable(["Month",...d.S.map(s=>s.label)],d.incMonths.map(r=>[r.label,...d.S.map(s=>r[s.key])]))
            :chCols(d.incMonths,d.S,{unit:" failures"}))
          : null,"Needs failures logged across at least two months."):""}
    </div>

    ${d.roll.length?`<div class="sec-title" style="margin-top:24px"><h3>📊 The roll-call they read out</h3><div class="ln"></div>
        <span class="faint" style="font-size:11px">their claim, not your count</span></div>
      <p class="muted" style="font-size:12px;max-width:680px;line-height:1.65;margin:0 0 12px">
        These figures are self-reported by the team being measured, so read them as a claim.
        The value is in the three readings below the lines — where work is piling up, whether the arithmetic between calls holds,
        and which status never empties.</p>
      ${d.roll.map(rc=>rollInsightCardHtml(rc,T)).join("")}`:""}

    ${d.mnStats.total?`<div class="sec-title" style="margin-top:24px"><h3>🔔 Incidents raised in calls</h3><div class="ln"></div>
        <span class="faint" style="font-size:11px">never ticketed</span></div>
      <div class="kpirow" style="margin-top:10px">
        <div class="kpi"><b>${d.mnStats.total}</b><span>logged</span></div>
        <div class="kpi"><b>${d.mnStats.answered}</b><span>you know the cause</span></div>
        <div class="kpi ${d.mnStats.open?"warn":""}"><b>${d.mnStats.open}</b><span>awaiting a close-out</span></div>
        <div class="kpi ${d.mnStats.unexplained?"bad":""}"><b>${d.mnStats.unexplained}</b><span>closed, never explained</span></div>
        <div class="kpi"><b>${d.mnStats.recurring}</b><span>recurring</span></div>
      </div>
      <div class="chgrid" style="margin-top:14px">
        ${card("Where they happen","Which area keeps producing incidents — and do you ever learn why?",
          d.mnAreas.length
            ? (T?chTable(["Area","Raised","With a cause"],d.mnAreas.map(r=>[r.label,r.v,r.n]))
              :chBarsH(d.mnAreas,{unit:""}))
            : null,"No incident notes yet.")}
      </div>
      <p class="faint" style="font-size:11.5px;margin-top:10px">The bar is how many were raised; the table's second column is how many you got an answer for.
        A tall bar with few answers is the gap worth raising — not the incidents themselves, but that they close without explaining them.</p>`:""}

    <p class="faint" style="font-size:11.5px;margin-top:16px">
      Skill coverage lives in <b>People → ⊞ Skill matrix</b>, and the evidence behind the failure
      charts lives in <b>Performance → Patterns</b> — both answer different questions and have their own screens.</p>
  </div>`;
  det.querySelector("#inBrief2").onclick=openBossBrief;
  det.querySelector("#inWeeks2").onchange=e=>{f._weeks=+e.target.value;renderApp();};
  det.querySelector("#inTable2").onchange=e=>{f._table=e.target.checked;renderApp();};
  det.querySelector("#inReplay").onclick=()=>openReplay(addDays(-weeks*7+1),todayStr(),"The last "+weeks+" weeks");
  wireChartTips(det);
  /* per-row colour for the load chart — each bar takes its owner's team hue */
  det.querySelectorAll(".chcard").forEach(c=>{
    if(!/Current load/.test(c.querySelector("h3").textContent))return;
    const bars=c.querySelectorAll("svg .chbar rect");
    bars.forEach((r,i)=>{if(d.load[i])r.setAttribute("fill",teamChartColor(d.load[i].team));});
  });
}
/* One team's roll-call block: the lines, then the three readings that are worth
   more than the lines. Flow leads, because "validation is filling while done isn't
   moving" is the diagnosis; the raw level is the least interesting number here. */
function rollInsightCardHtml(rc,asTable){
  const series=rc.names.map(nm=>({key:"s_"+nm,label:nm}));
  const all=[{key:"s_total",label:"Total open"}].concat(series,[{key:"s_inc",label:"Incidents"}]);
  const rising=rc.deltas.filter(x=>x.d>0),falling=rc.deltas.filter(x=>x.d<0);
  return `<div class="dashcard chcard">
    <h3>${esc(rc.team.name)}</h3>
    <p class="chq">${rc.rs.length} call${rc.rs.length===1?"":"s"} recorded · latest ${fmtDate(rc.cur.date)}</p>
    ${asTable
      ? chTable(["Call",...all.map(s=>s.label)],rc.rows.map(r=>[fmtDate(r.date),...all.map(s=>r[s.key]||0)]))
      : chTrend(rc.rows,all,{solo:["s_total","s_inc"]})
        +`<p class="chnote">The status rows share one scale so they can be compared. The total and the incident count are different quantities and carry their own.</p>`}
    <div class="rollread">
      <div class="rr">
        <div class="rr-h">Flow since ${fmtDate(rc.prev.date)}</div>
        ${rc.deltas.some(x=>x.d)
          ? `<div class="rr-b">${rising.map(x=>`<span class="rr-up">+${x.d} ${esc(x.status.toLowerCase())}</span>`).join("")}
              ${falling.map(x=>`<span class="rr-dn">${x.d} ${esc(x.status.toLowerCase())}</span>`).join("")}</div>
            <div class="rr-n">${rising.length&&falling.length
              ? "<b>"+esc(rising[0].status)+"</b> grew while others drained. If the same status keeps rising call after call while the ones after it don’t, that stage is the bottleneck."
              : rising.length?"Nothing drained — everything that moved, moved in.":"The queue only shrank this week."}</div>`
          : `<div class="rr-n">Every status is exactly where it was. Worth asking what actually happened in a week.</div>`}
      </div>
      <div class="rr">
        <div class="rr-h">Does the arithmetic hold?</div>
        ${rc.bal.length
          ? `<div class="rr-b"><span class="rr-bad">${rc.bal.length} call${rc.bal.length===1?"":"s"} didn't balance</span></div>
             ${rc.bal.slice(-3).map(b=>`<div class="rr-n"><b>${fmtDate(b.date)}</b> — ${b.prevTotal} − ${b.closed} closed + ${b.added} new = ${b.expected}, but they read out ${b.actual} (${b.gap>0?"+":""}${b.gap}).</div>`).join("")}`
          : `<div class="rr-n">${rc.rs.some(r=>r.demands.closed!==""&&r.demands.added!=="")
              ? "Every call where both numbers were given adds up."
              : "Not checkable yet — it needs both “closed since” and “new since”. Ask for them; it's the one check that catches a queue that isn't really moving."}</div>`}
      </div>
      <div class="rr">
        <div class="rr-h">What never empties</div>
        ${rc.floors.length
          ? rc.floors.map(x=>`<div class="rr-n"><b>${esc(x.nm)}</b> has not dropped below ${x.fl.min} in ${x.fl.n} calls (now ${x.fl.now}).</div>`).join("")
            +`<div class="rr-n faint">A count can only tell you the pile never empties. Whether it is the <i>same</i> items is exactly what it can't know — for the demands you track, the ticket's own history answers that.</div>`
          : `<div class="rr-n">Nothing has sat at a floor long enough to call it stuck.</div>`}
      </div>
    </div>
  </div>`;
}
/* hover/focus tooltip — an SVG chart should be interactive, not a static picture */
function wireChartTips(root){
  let tip=document.getElementById("chtip");
  if(!tip){tip=document.createElement("div");tip.id="chtip";tip.className="chtip";document.body.appendChild(tip);}
  const show=(el,e)=>{
    tip.textContent=el.dataset.tip;tip.classList.add("on");
    const r=el.getBoundingClientRect();
    const x=(e&&e.clientX!=null?e.clientX:r.left+r.width/2),y=r.top;
    tip.style.left=Math.min(window.innerWidth-tip.offsetWidth-8,Math.max(8,x-tip.offsetWidth/2))+"px";
    tip.style.top=Math.max(6,y-tip.offsetHeight-9)+"px";
  };
  const hide=()=>tip.classList.remove("on");
  root.querySelectorAll("[data-tip]").forEach(el=>{
    el.onmouseenter=e=>show(el,e);el.onmousemove=e=>show(el,e);
    el.onmouseleave=hide;el.onfocus=()=>show(el);el.onblur=hide;});
}

