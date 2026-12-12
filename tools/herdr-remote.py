#!/usr/bin/python3
"""Herdr remote: a small page for your phone that lists your agents, shows the end of each one's
screen, and lets you approve, deny, stop or reply. Also takes the Approve/Deny buttons of the
phone notifications (ccswap-watch/phone-alerts.js).

Safety: answers only Tailscale addresses (100.64.0.0/10) and this Mac, and only with the token
in tools/remote-token.txt (a cookie after the first visit). Run by launchd: com.herdr.remote.
"""
import http.server, ipaddress, json, os, re, secrets, socketserver, subprocess, urllib.parse, html, time

HOME = os.path.expanduser("~")
TOOLS = os.path.join(HOME, ".config/herdr-app/tools")
HC = os.path.join(HOME, ".local/bin/hc")
PORT = 7429
TAILNET = ipaddress.ip_network("100.64.0.0/10")
TOKEN_FILE = os.path.join(TOOLS, "remote-token.txt")

if not os.path.exists(TOKEN_FILE):
    with open(os.open(TOKEN_FILE, os.O_WRONLY | os.O_CREAT, 0o600), "w") as f:
        f.write(secrets.token_urlsafe(24))
TOKEN = open(TOKEN_FILE).read().strip()

# Pairing: this Mac asks for a 6-digit code (GET /api/pair-code from 127.0.0.1 only); a phone on the
# tailnet types it at /pair within 10 minutes and gets the login cookie. One use, 5 tries.
PAIR = {"code": None, "until": 0, "tries": 0}

PAIR_PAGE = """<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Pair with Herdr</title>
<style>body{margin:0;background:#0f0f0f;color:#fafafa;font:16px -apple-system,system-ui,sans-serif;display:flex;
min-height:100vh;align-items:center;justify-content:center}form{display:flex;flex-direction:column;gap:14px;width:260px}
h1{font-size:20px;margin:0}p{color:#a1a1a1;margin:0;font-size:14px}input{font:600 28px ui-monospace,Menlo,monospace;
letter-spacing:8px;text-align:center;padding:12px;border-radius:12px;border:1px solid #ffffff24;background:#121212;color:#fafafa}
button{padding:12px;border:0;border-radius:12px;font:600 16px -apple-system,system-ui;background:#fafafa;color:#0a0a0a}
.err{color:#d63e5e}</style></head><body><form method="post" action="/pair">
<h1>Pair with Herdr</h1><p>Type the code shown on your Mac.</p>%s
<input name="code" inputmode="numeric" maxlength="6" autofocus autocomplete="one-time-code">
<button>Pair</button></form></body></html>"""


def hc(*args, timeout=6):
    try:
        r = subprocess.run([HC, *args], capture_output=True, text=True, timeout=timeout)
        return r.returncode, r.stdout
    except Exception as e:
        return 1, str(e)


def tail(screen, n=8):
    lines = screen.replace("\r", "").split("\n")
    end = len(lines)
    for i in range(len(lines) - 1, max(-1, len(lines) - 15), -1):
        s = lines[i].strip()
        if len(s) >= 12 and all(c in "─━╭╰-" for c in s[:12]):
            end = i
    out = [l.rstrip() for l in lines[:end] if l.strip() and not set(l.strip()) <= set("─━│╭╮╰╯ ")]
    out = [l for l in out if "uncached ·" not in l and "/restart to apply" not in l]
    return out[-n:]


BULLET = re.compile(r"^\s{0,2}[⏺●•✦]\s+")
TOOL = re.compile(r"^[A-Z][\w-]*\(|^(Read|Write|Edit|Update|Bash|Search|Grep|Glob|Task|Fetch|Called|Ran|List)\b")
NOISE = re.compile(r"^(✻|✶|✳|·|\*)\s|tokens\)|esc to interrupt|shift\+tab|/restart to apply|uncached ·|^─{3,}|^[>❯]\s*$")


def gist(screen):
    """Same as mods/my-toast/summary.js: the agent's last message, its question if it asks one."""
    lines = screen.replace("\r", "").split("\n")
    def step(i):
        return re.search(r" · \d+(\.\d+)?[smh]\b", lines[i]) or (i + 1 < len(lines) and lines[i + 1].lstrip().startswith("⎿"))
    start = next((i for i in range(len(lines) - 1, -1, -1)
                  if BULLET.match(lines[i]) and not TOOL.match(BULLET.sub("", lines[i])) and not step(i)), -1)
    if start < 0:
        out = []
        for l in reversed(lines):
            l = l.strip()
            if not l or NOISE.search(l) or l[:1] in "─━╭╰│" or re.search(r"new task\?|auto mode|⏵", l):
                if out:
                    break
                continue
            out.insert(0, l)
        text = re.sub(r"\s+", " ", " ".join(out)).replace("**", "").replace("`", "").strip()
        return (text if len(text) <= 160 else text[:157].rstrip() + "…") if len(text) >= 8 else None
    paras = [[BULLET.sub("", lines[start]).strip()]]
    for l in lines[start + 1:]:
        if BULLET.match(l) or NOISE.search(l.strip()) or l.lstrip().startswith("⎿"):
            break
        if l.strip():
            paras[-1].append(l.strip())
        elif paras[-1]:
            paras.append([])
    texts = [re.sub(r"\s+", " ", " ".join(p)).replace("**", "").replace("`", "").strip() for p in paras]
    texts = [t for t in texts if t]
    if not texts:
        return None
    asked = [t for t in texts if t.endswith("?")]
    text = asked[-1] if asked else texts[0]
    if not asked:
        for m in re.finditer(r"[.!?:](\s|$)", text):
            if m.start() >= 15:
                text = text[:m.start() + 1]
                break
    return text if len(text) <= 160 else text[:157].rstrip() + "…"


def choices(screen):
    """Same as summary.js choices(): the options an agent is asking you to pick, when it shows a prompt."""
    found, cursor = [], False
    for l in screen.replace("\r", "").split("\n")[-25:]:
        m = re.match(r"^\s*[│|]?\s*([❯›>]\s*)?(\d)[.)]\s+(.+?)\s*[│|]?\s*$", l)
        if m:
            if found and int(m.group(2)) != int(found[-1]["key"]) + 1:
                found, cursor = [], False
            found.append({"key": m.group(2), "label": re.sub(r"\s*\(esc\)\s*$", "", m.group(3)).strip()})
            cursor = cursor or bool(m.group(1))
        elif found and l.strip() and not re.match(r"^\s*[│|]?\s*$", l):
            if len(found) >= 2 and cursor:
                break
            found, cursor = [], False
    return found if len(found) >= 2 and found[0]["key"] == "1" and cursor else []


def agents():
    code, out = hc("ls", "--json")
    try:
        terms = json.loads(out)["terminals"] if code == 0 else []
    except Exception:
        terms = []
    rank = {"blocked": 0, "done": 1, "working": 2, "idle": 3}
    items = []
    for t in terms:
        if t.get("state") != "live" or "status" not in t:
            continue
        _, screen = hc("read", t["address"], "--lines", "150", timeout=4)
        items.append({
            "address": t["address"], "agent": t.get("agent", ""), "status": t["status"],
            "where": t.get("where", ""), "lines": tail(screen), "gist": gist(screen),
            "choices": choices(screen) if t["status"] == "blocked" else [],
        })
    items.sort(key=lambda a: rank.get(a["status"], 9))
    awake = None
    try:
        awake = json.load(open(os.path.join(TOOLS, "keep-awake.state")))
    except Exception:
        pass
    return {"agents": items, "awake": awake, "at": int(time.time())}


def act(address, what, text=""):
    if not address or not address.replace("/", "").isalnum():
        return False, "bad agent"
    if what.isdigit() and len(what) == 1:
        code, _ = hc("keys", address, what)
    elif what == "approve":
        code, _ = hc("keys", address, "enter")
    elif what == "deny":
        code, _ = hc("keys", address, "esc")
    elif what == "stop":
        code, _ = hc("interrupt", address, timeout=10)
    elif what == "send" and text.strip():
        code, _ = hc("send", address, text.strip()[:4000])
    else:
        return False, "bad action"
    return code == 0, "ok" if code == 0 else "failed"


PAGE = """<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#15141b"><title>Herdr agents</title>
<style>
:root{--bg:#15141b;--card:#1f1d28;--line:#2d2b38;--fg:#edecee;--muted:#a4a1b4;--dim:#6d6a7c;
--accent:#a277ff;--working:#a277ff;--blocked:#ff6767;--done:#61ffca;--idle:#6d6a7c}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px -apple-system,system-ui,sans-serif;
padding:14px 12px 40px}h1{font-size:20px;margin:6px 4px 4px}.sub{color:var(--dim);font-size:13px;margin:0 4px 14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px;margin-bottom:12px}
.top{display:flex;align-items:center;gap:8px}.dot{width:9px;height:9px;border-radius:5px;flex:none}
.name{font-weight:600;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.st{font-size:12px}details{margin-top:8px}summary{color:var(--dim);font-size:12px}.ask{margin:10px 0 6px;color:var(--muted);font-size:13px}.gist{margin-top:8px;font-size:14px;line-height:1.35;color:var(--fg)}.screen{margin:10px 0;padding:9px;border-radius:9px;background:#0f0e14;color:var(--muted);
font:11.5px ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-word;max-height:190px;overflow:auto}
.row{display:flex;gap:8px;flex-wrap:wrap}button{border:0;border-radius:10px;padding:9px 14px;font:600 14px -apple-system,system-ui;
background:#2a2836;color:var(--fg)}button.yes{background:var(--fg);color:#15141b}button.stop{color:var(--blocked)}
.reply{display:flex;gap:8px;margin-top:8px}.reply input{flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;
background:#0f0e14;color:var(--fg);padding:9px 11px;font:14px -apple-system,system-ui}
#toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:var(--accent);color:#15141b;
padding:9px 16px;border-radius:20px;font-weight:600;opacity:0;transition:opacity .25s}
</style></head><body>
<h1>Agents</h1><div class="sub" id="sub">Loading…</div><div id="list"></div><div id="toast"></div>
<script>
const C={working:"var(--working)",blocked:"var(--blocked)",done:"var(--done)",idle:"var(--idle)"};
const L={working:"Working",blocked:"Needs you",done:"Done",idle:"Idle"};
const esc=s=>s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let typing=false;
function toast(t){const e=document.getElementById("toast");e.textContent=t;e.style.opacity=1;setTimeout(()=>e.style.opacity=0,1600)}
async function act(a,what,text){const r=await fetch("/api/act",{method:"POST",headers:{"content-type":"application/json"},
body:JSON.stringify({agent:a,do:what,text})});toast(r.ok?"Sent":"Failed");setTimeout(load,800)}
async function load(){if(typing)return;const r=await fetch("/api/agents");if(!r.ok){document.getElementById("sub").textContent="Not allowed";return}
const d=await r.json();const aw=d.awake;
document.getElementById("sub").textContent=`${d.agents.length} agents · `+(aw?(aw.awake?"Mac kept awake":"Mac may sleep"):"")+` · ${new Date().toLocaleTimeString().slice(0,5)}`;
document.getElementById("list").innerHTML=d.agents.map(a=>`<div class="card"><div class="top"><span class="dot" style="background:${C[a.status]}"></span>
<span class="name">${esc(a.where)}</span><span class="st" style="color:${C[a.status]}">${L[a.status]||a.status}</span></div>
${a.gist?`<div class="gist">${esc(a.gist)}</div>`:""}
<details><summary>End of its screen</summary><div class="screen">${esc(a.lines.join("\\n"))}</div></details>
${a.choices.length?`<div class="ask">It's asking you to choose:</div><div class="row">${a.choices.map((c,i)=>`<button class="${i?"":"yes"}" onclick="act('${a.address}','${c.key}')">${esc(c.label)}</button>`).join("")}</div>`
 : a.status==="working"?`<div class="row"><button class="stop" onclick="act('${a.address}','stop')">Stop</button></div>`:""}
<form class="reply" onsubmit="event.preventDefault();const i=this.querySelector('input');act('${a.address}','send',i.value);i.value='';typing=false">
<input placeholder="Write to it…" onfocus="typing=true" onblur="setTimeout(()=>typing=false,300)"><button>Send</button></form></div>`).join("")
||'<div class="sub">No agents running.</div>'}
load();setInterval(load,5000);
</script></body></html>"""


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "herdr-remote"

    def log_message(self, *a):
        pass

    def allowed_peer(self):
        ip = ipaddress.ip_address(self.client_address[0].replace("::ffff:", ""))
        return ip.is_loopback or ip in TAILNET

    def token_ok(self, query):
        cookie = self.headers.get("Cookie", "")
        given = query.get("t", [""])[0] or dict(
            p.strip().split("=", 1) for p in cookie.split(";") if "=" in p).get("herdr", "")
        return secrets.compare_digest(given, TOKEN)

    def send(self, code, body, ctype="application/json", extra=None):
        data = body.encode() if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def gate(self):
        url = urllib.parse.urlparse(self.path)
        query = urllib.parse.parse_qs(url.query)
        if not self.allowed_peer() or not self.token_ok(query):
            self.send(403, "not allowed", "text/plain")
            return None, None
        return url, query

    def do_GET(self):
        raw = urllib.parse.urlparse(self.path)
        if raw.path == "/api/pair-code":
            ip = ipaddress.ip_address(self.client_address[0].replace("::ffff:", ""))
            if not ip.is_loopback:
                return self.send(403, "not allowed", "text/plain")
            PAIR.update(code=f"{secrets.randbelow(10**6):06d}", until=time.time() + 600, tries=0)
            return self.send(200, json.dumps({"code": PAIR["code"], "minutes": 10}))
        if raw.path == "/pair":
            if not self.allowed_peer():
                return self.send(403, "not allowed", "text/plain")
            return self.send(200, PAIR_PAGE % "", "text/html; charset=utf-8")
        url, query = self.gate()
        if not url:
            return
        if url.path == "/":
            cookie = {"Set-Cookie": f"herdr={TOKEN}; Max-Age=31536000; HttpOnly; SameSite=Lax; Path=/"}
            if "t" in query:  # drop the token from the address bar
                self.send(302, "", "text/plain", {**cookie, "Location": "/"})
            else:
                self.send(200, PAGE, "text/html; charset=utf-8", cookie)
        elif url.path == "/api/agents":
            self.send(200, json.dumps(agents()))
        elif url.path == "/act":  # notification buttons: /act?t=..&agent=t3&do=approve
            ok, msg = act(query.get("agent", [""])[0], query.get("do", [""])[0])
            self.send(200 if ok else 400, msg, "text/plain")
        else:
            self.send(404, "not found", "text/plain")

    def do_POST(self):
        if urllib.parse.urlparse(self.path).path == "/pair":
            if not self.allowed_peer():
                return self.send(403, "not allowed", "text/plain")
            length = min(int(self.headers.get("Content-Length") or 0), 256)
            code = urllib.parse.parse_qs(self.rfile.read(length).decode(errors="replace")).get("code", [""])[0].strip()
            live = PAIR["code"] and time.time() < PAIR["until"] and PAIR["tries"] < 5
            if live and secrets.compare_digest(code, PAIR["code"]):
                PAIR.update(code=None, until=0)
                cookie = f"herdr={TOKEN}; Max-Age=31536000; HttpOnly; SameSite=Lax; Path=/"
                return self.send(302, "", "text/plain", {"Set-Cookie": cookie, "Location": "/"})
            PAIR["tries"] += 1
            msg = '<p class="err">Wrong or expired code. Ask your Mac for a new one.</p>'
            return self.send(200, PAIR_PAGE % msg, "text/html; charset=utf-8")
        url, query = self.gate()
        if not url:
            return
        length = min(int(self.headers.get("Content-Length") or 0), 16384)
        body = self.rfile.read(length).decode(errors="replace")
        if url.path in ("/api/act", "/act"):
            try:
                d = json.loads(body) if body.strip().startswith("{") else {}
            except Exception:
                d = {}
            ok, msg = act(d.get("agent") or query.get("agent", [""])[0], d.get("do") or query.get("do", [""])[0], d.get("text", ""))
            self.send(200 if ok else 400, json.dumps({"ok": ok, "msg": msg}))
        else:
            self.send(404, "not found", "text/plain")


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    Server(("0.0.0.0", PORT), Handler).serve_forever()
