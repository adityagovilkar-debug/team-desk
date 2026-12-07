"""Builds a mockup from src/ plus an overlay folder, and the current app for comparison.

    python mockups/build-mockup.py look-v2

reads   src/ (the app) and mockups/look-v2/ (css/ and js/ files that are new or replace
        a file of the same name in src/)
writes  mockups/look-v2.html     the proposal
        mockups/look-current.html the app as it is, on the same invented data

Both boot into invented data (mockdata.js), keep their browser storage under their own
names (tdmockup.*), and never write to a file — opening them can't touch real data.
Approving the mockup = copying the overlay's files into src/ and running build.py.

An overlay can stack on another: a file named BASE in the overlay folder names the overlay
underneath (e.g. mockups/signal/BASE says look-v2). Files are layered src -> base -> overlay,
and the page links to the base mockup and the app as it is instead of writing a new copy.
"""
import glob, io, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
name = sys.argv[1] if len(sys.argv) > 1 else "look-v2"
OV = os.path.join(HERE, name)

def read(p):
    with open(p, "rb") as f:
        return f.read().decode("utf-8")

def chain(name):
    """the overlay folders, bottom first: [base, ..., name]"""
    out = []
    while name:
        out.insert(0, os.path.join(HERE, name))
        b = os.path.join(HERE, name, "BASE")
        name = read(b).strip() if os.path.exists(b) else None
    return out

def assemble(overlays):
    shell = read(os.path.join(ROOT, "src", "shell.html"))
    for ov in overlays:
        if os.path.exists(os.path.join(ov, "shell.html")):
            shell = read(os.path.join(ov, "shell.html"))
    out = {}
    for kind in ("css", "js"):
        files = {os.path.basename(p): p for p in glob.glob(os.path.join(ROOT, "src", kind, "*." + kind))}
        for ov in overlays:
            for p in glob.glob(os.path.join(ov, kind, "*." + kind)):
                files[os.path.basename(p)] = p
        out[kind] = "".join(read(files[k]) for k in sorted(files))
    return shell.replace("/*@@CSS@@*/\n", out["css"]).replace("/*@@JS@@*/\n", out["js"])

PANEL_CSS = """<style>
  .mockpanel{position:fixed;right:14px;bottom:34px;z-index:300;width:350px;max-height:64vh;overflow:auto;background:var(--paper);
    border:1px solid var(--rule-strong);border-radius:4px;box-shadow:0 6px 24px rgba(0,0,0,.18);font-size:12px;line-height:1.5;color:var(--ink-2)}
  .mockpanel h4{margin:0;padding:9px 12px;display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--rule);font-size:11px;
    letter-spacing:.14em;text-transform:uppercase;color:var(--ink);position:sticky;top:0;background:var(--paper)}
  .mockpanel h4 span{font-weight:400;letter-spacing:0;text-transform:none;color:var(--ink-3)}
  .mockpanel h4 button{margin-left:auto;padding:1px 8px}
  .mockpanel h5{margin:10px 12px 2px;font-size:9.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--ink-3)}
  .mockpanel ol{margin:4px 0 6px;padding:0 14px 0 30px}.mockpanel li{margin-bottom:5px}
  .mockpanel p{margin:6px 12px 10px}.mockpanel b{color:var(--ink)}
  .mockpanel.min>:not(h4){display:none}
</style>"""

BOOT = """async function mockBoot(){await initStore();state=migrate(window.MOCK());dirty=false;renderApp();}
window.MOCKUP=true;mockBoot();
"""

def rep(s, old, new):
    assert s.count(old) == 1, (old[:60], s.count(old))
    return s.replace(old, new)

def sandbox(html, notes, title):
    assert html.count('"teamdesk') >= 10
    html = html.replace('"teamdesk', '"tdmockup')
    html = rep(html, 'function writeFile(opts){',
               'function writeFile(opts){if(window.MOCKUP){toast("Mockup — nothing is written to a file");return Promise.resolve(false);}')
    html = rep(html, 'window.addEventListener("beforeunload",e=>{', 'window.addEventListener("beforeunload",e=>{if(window.MOCKUP)return;')
    html = rep(html, '\nboot();\n', '\n' + BOOT)
    v = int(os.path.getmtime(os.path.join(HERE, "mockdata.js")))   # so a browser never runs a stale copy
    html = rep(html, '<div id="modalRoot"></div>', f'<div id="modalRoot"></div>\n<script src="mockdata.js?v={v}"></script>')
    a = html.index("<title>"); b = html.index("</title>", a)
    html = html[:a] + "<title>" + title + html[b:]
    return rep(html, "</body>", PANEL_CSS + notes + "\n</body>")

def panel(head, body):
    return f"""<div class="mockpanel" id="mockpanel"><h4>{head}<button id="mpx">–</button></h4>{body}</div>
<script>(function(){{var p=document.getElementById("mockpanel");document.getElementById("mpx").onclick=function(){{p.classList.toggle("min");this.textContent=p.classList.contains("min")?"+":"–";}};}})();</script>"""

notes_file = os.path.join(OV, "NOTES.html")
notes = read(notes_file) if os.path.exists(notes_file) else "<p>(no notes)</p>"
OVS = chain(name)
base = os.path.basename(OVS[-2]) if len(OVS) > 1 else None
cur = os.path.basename(OVS[0]).split("-")[0] + "-current.html"
cmp = (f'Built on <a href="{base}.html">{base}</a> (not applied yet either); compare with <a href="{cur}">the app as it is</a>.'
       if base else f'Compare with <a href="{cur}">the app as it is</a>.')
with open(os.path.join(HERE, name + ".html"), "wb") as f:
    f.write(sandbox(assemble(OVS), panel(f"Mockup · {name} <span>invented data · nothing saved</span>",
        notes + f'<p>{cmp} Reload to start over.</p>'), f"Team Desk · {name} (mockup)").encode("utf-8"))
if base:
    print("built", name + ".html", "on", base); sys.exit(0)
with open(os.path.join(HERE, cur), "wb") as f:
    f.write(sandbox(assemble([]), panel("The app as it is <span>for comparison</span>",
        f'<p>Team Desk today, on the same invented data. The proposal is <a href="{name}.html">{name}</a>.</p>'), "Team Desk · current (mockup)").encode("utf-8"))
print("built", name + ".html", "and", cur)
