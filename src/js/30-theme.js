/* ---------- theme + motion ----------
   A per-viewer preference (localStorage, never the data file), so it also applies on
   the lock screen. Two families: Bench (the default — Paper / Backlit, or follow
   Windows) and the three classic themes. The title-bar button flips light ↔ dark
   inside the chosen family; Settings (⋯) picks any theme and the motion level. */
const THEME_KEY="teamdesk.theme";
const THEME_OPTS={"bench":"Follow Windows","bench-paper":"Paper","bench-backlit":"Backlit"};
try{if(!localStorage.getItem("teamdesk.themeV2")){localStorage.setItem("teamdesk.themeV2","1");localStorage.setItem(THEME_KEY,"bench");}}catch(e){}
function currentTheme(){try{const t=localStorage.getItem(THEME_KEY);return THEME_OPTS[t]?t:"bench";}catch(e){return "bench";}}
const darkMQ=matchMedia("(prefers-color-scheme: dark)");
function applyTheme(t){t=THEME_OPTS[t]?t:currentTheme();const el=document.documentElement;
  if(t.startsWith("bench")){el.setAttribute("data-theme","bench");el.setAttribute("data-mode",t==="bench-backlit"||(t==="bench"&&darkMQ.matches)?"dark":"light");}
  /* Chromium doesn't reliably repaint persistent chrome when :root variables change;
     detaching and reattaching the root forces every element to re-resolve them */
  el.style.display="none";void el.offsetHeight;el.style.display="";
  DK.readColors();applyMotion();
  const b=document.getElementById("btnTheme");
  if(b){const dark=t.startsWith("bench")?el.getAttribute("data-mode")==="dark":t==="dark";
    b.textContent=dark?"☀":"🌙";b.title=(dark?"Switch to light":"Switch to dark")+" · every theme is in ⋯ Settings";}}
function setTheme(t){try{localStorage.setItem(THEME_KEY,t);}catch(e){}applyTheme(t);lastTind=null;renderApp();}
function toggleTheme(){const t=currentTheme();let nx;
  nx=document.documentElement.getAttribute("data-mode")==="dark"?"bench-paper":"bench-backlit";
  setTheme(nx);toast("Theme: "+THEME_OPTS[nx]);}
darkMQ.addEventListener("change",()=>{if(currentTheme()==="bench"){applyTheme("bench");renderApp();}});

