import { request, menu, loadPlugins, tasks } from "./modules.js";
import {pair} from "./pair.js";
import { openPair, secret, tray, attach, code, command } from "./bridge.js";
import http from "node:http";
import os from "node:os";
import { readFile } from "node:fs";
import { randomBytes } from "node:crypto";
import { WebSocketServer } from "ws";
import qr from "qrcode-terminal";
async function main() {
  if (process.argv[1].endsWith("rail.cjs"))
    process.chdir((await import("node:path")).dirname(process.argv[1]));
  const demo = process.env.DEMO === "1" || process.platform !== "win32";
  const pc = demo
    ? { app: () => "Code", run: console.log }
    : await import("./win.js");

  if (!demo) await loadPlugins();
  const token = randomBytes(18).toString("hex");
  const hosts = [
    "127.0.0.1",
    ...(demo
      ? []
      : Object.values(os.networkInterfaces())
          .flat()
          .filter(
            (i) =>
              i.family === "IPv4" &&
              !i.internal &&
              /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address),
          )
          .map((i) => i.address)),
  ];
  const urls=(demo?hosts:hosts.slice(1)).map(ip=>"http://"+ip+":3000/#"+token)
  const web = http.createServer((req, res) => {
    if(req.url==="/pair")return pair(req,res,urls).catch(e=>{console.error(e);res.writeHead(500).end("QR error")})
    const file = req.url === "/" ? "/index.html" : req.url;
    if (!/^\/(index\.html|assets\/[\w-]+\.(js|css))$/.test(file))
      return res.writeHead(404).end();
    readFile("dist" + file, (err, data) => {
      res.writeHead(err ? 404 : 200, {
        "Content-Type": {
          js: "text/javascript",
          css: "text/css",
          html: "text/html; charset=utf-8",
        }[file.split(".").pop()],
        "Content-Security-Policy":
          "default-src 'self'; img-src 'self' data: blob:; connect-src 'self' ws:; frame-ancestors 'none'",
      });
      res.end(data);
    });
  });
  const ws = new WebSocketServer({ server: web, maxPayload: 65536 });
  const common = {
    prev: [177],
    play: [179],
    next: [176],
    mute: [173],
    down: [174],
    up: [175],
    left: "left",
    right: "right",
  };
  const browser = {
    Back: [18, 37],
    Forward: [18, 39],
    Reload: [116],
    Tab: [17, 84],
    Find: [17, 70],
  };
  function keys(app) {
    switch (app.toLowerCase()) {
      case "code":
        return {
          Palette: [17, 16, 80],
          Files: [17, 80],
          Terminal: [17, 192],
          Format: [16, 18, 70],
          Debug: [116],
        };
      case "chrome":
      case "msedge":
      case "firefox":
        return browser;
      case "spotify":
        return {
          Search: [17, 76],
          Shuffle: [17, 83],
          Repeat: [17, 82],
          Play: [32],
        };
      default:
        return {
          Desktop: [91, 68],
          Explorer: [91, 69],
          Tasks: [91, 9],
          Snip: [91, 16, 83],
          Search: [91, 83],
        };
    }
  }
  function cpu() {
    let total = 0,
      idle = 0;
    for (const { times: t } of os.cpus()) {
      idle += t.idle;
      total += Object.values(t).reduce((a, b) => a + b, 0);
    }
    return { total, idle };
  }
  let last = cpu(),
    usage = 0;
  setInterval(() => {
    const c = cpu();
    usage = Math.round(
      100 * (1 - (c.idle - last.idle) / Math.max(1, c.total - last.total)),
    );
    last = c;
  }, 1000);
  const shortcuts = {
    zoomIn: [17, 187],
    zoomOut: [17, 189],
    switchApp: [18, 9],
    switchBack: [18, 16, 9],
    overview: [91, 9],
    desktop: [91, 68],
    deskLeft: [91, 17, 37],
    deskRight: [91, 17, 39],
    clipboard: [91, 86],
    copy: [17, 67],
    paste: [17, 86],
    undo: [17, 90],
    redo: [17, 89],
    snapLeft: [91, 37],
    snapRight: [91, 39],
    audioDevice: [91, 17, 86],
    capture: [91, 16, 83],
    dictate: [91, 72],
    enter: [13],
    back: [8],
    dot: [110],
    plus: [107],
    minus: [109],
    multiply: [106],
    divide: [111],
    ...Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => ["n" + i, [48 + i]]),
    ),
  };
  const codeCommands = [
    "Continue",
    "Over",
    "Into",
    "Out",
    "Stop",
    "AcceptCurrent",
    "AcceptIncoming",
    "Both",
    "Conflict",
    "Definition",
    "References",
    "Rename",
    "QuickFix",
    "Error",
    "Tests",
    "Refactor",
    "Git",
    "Problems",
    "Copilot",
    "History",
  ];
  function contextKeys(app) {
    const a = app.toLowerCase(),
      title = demo ? "" : pc.info().title;
    if (a === "code") {
      const c = code();
      if (c.debug) return ["Continue", "Over", "Into", "Out", "Stop"];
      if (c.conflict)
        return ["AcceptCurrent", "AcceptIncoming", "Both", "Conflict"];
      if (c.selected)
        return ["Definition", "References", "Rename", "QuickFix", "Refactor"];
    }
    if (
      ["chrome", "msedge", "firefox"].includes(a) &&
      title.includes("YouTube")
    )
      return {
        Prev10: [74],
        Pause: [75],
        Next10: [76],
        Fullscreen: [70],
        Mute: [77],
      };
    if (title.includes("Meet -"))
      return { Mic: [17, 68], Camera: [17, 69], Chat: [17, 18, 67] };
    if (a.includes("teams"))
      return { Mic: [17, 16, 77], Camera: [17, 16, 79], Share: [17, 16, 69] };
    if (["windowsterminal", "cmd", "powershell", "pwsh"].includes(a))
      return {
        Break: [17, 67],
        History: [38],
        Clear: [17, 76],
        Tab: [17, 16, 84],
      };
    if (a === "powerpnt")
      return { Start: [116], Prev: [37], Next: [39], End: [27] };
    return keys(app);
  }
  function current(app) {
    const v = contextKeys(app);
    return Array.isArray(v)
      ? Object.fromEntries(v.map((name) => [name, name]))
      : v;
  }
  let holding;
  function release(s) {
    if (holding === s) {
      pc.drag(false);
      holding = null;
    }
  }
  const focus = Object.create(null);
  setInterval(() => {
    if (demo || pc.info().idle > 60000) return;
    const app = pc.app(),
      name =
        app.toLowerCase() === "code" && code().project ? code().project : app;
    focus[name] = (focus[name] || 0) + 1;
  }, 1000);

  ws.on("connection", (s, r) => {
    if (
      !demo &&
      r.socket.remoteAddress === "127.0.0.1" &&
      !r.headers.origin &&
      r.headers.authorization === "Bearer " + secret
    ) {
      s.on("error", () => s.terminate());
      return attach(s);
    }
    let alive = true;
    const pulse = setInterval(() => {
      if (!alive) return s.terminate();
      alive = false;
      s.ping();
    }, 8000);
    s.on("pong", () => (alive = true));
    s.on("close", () => clearInterval(pulse));
    let pending = 0,
      limit = 0;
    const reset = setInterval(() => (limit = 0), 1000);
    const ai = new AbortController();
    s.on("close", () => {
      clearInterval(reset);
      release(s);
      ai.abort();
    });
    if (!hosts.some((ip) => r.headers.origin === "http://" + ip + ":3000"))
      return s.close(1008);
    let paired = false;
    const timeout = setTimeout(() => s.close(1008), 4000);
    function sync() {
      const app = pc.app();
      s.send(
        JSON.stringify({
          app,
          demo,
          keys: Object.keys(current(app)),
          ...menu(),
          tasks: tasks(),
          focus,
          editor: app.toLowerCase() === "code" ? code() : {},
          memory: Math.round(os.totalmem() / 1073741824),
          cpu: usage,
          ram: Math.round(100 * (1 - os.freemem() / os.totalmem())),
        }),
      );
    }
    const timer = setInterval(() => {
      if (paired && s.readyState === 1) sync();
    }, 400);
    s.on("error", () => s.terminate());
    s.on("close", () => {
      clearInterval(timer);
      clearTimeout(timeout);
    });
    s.on("message", (raw) => {
      if (s.readyState !== 1) return;
      if (!paired) {
        if (raw.toString() !== token) return s.close(1008);
        paired = true;
        clearTimeout(timeout);
        return sync();
      }
      let m;
      try {
        m = JSON.parse(raw);
      } catch {
        return;
      }
      if (++limit > 400) return s.close(1008);
      if (m?.op && Number.isInteger(m.seq)) {
        if (m.op === "cancel") {
          s.controller?.abort();
          return;
        }
        if (pending >= 5)
          return s.send(JSON.stringify({ seq: m.seq, error: "Busy" }));
        pending++;
        if (m.op === "ai") s.controller = new AbortController();
        const reply = (data) => {
          if (s.readyState === 1)
            s.send(JSON.stringify({ seq: m.seq, ...data }));
        };
        request(
          m,
          pc,
          demo,
          m.op === "ai"
            ? AbortSignal.any([
                ai.signal,
                s.controller.signal,
                AbortSignal.timeout(120000),
              ])
            : ai.signal,
        )
          .then((value) => reply({ value }))
          .catch((e) => reply({ error: e.message.slice(0, 500) }))
          .finally(() => pending--);
        return;
      }
      if (typeof m?.type !== "string") return;
      if (m.type === "drag" && !demo && !holding) {
        holding = s;
        return pc.drag(true);
      }
      if (m.type === "drop") return release(s);
      if (Object.hasOwn(shortcuts, m.type)) return pc.run(shortcuts[m.type]);
      if (
        m.type === "editor" &&
        pc.app().toLowerCase() === "code" &&
        codeCommands.includes(m.app)
      )
        return command(m.app);
      if (["move", "scroll"].includes(m.type)) {
        if ([m.x, m.y].every((v) => Number.isInteger(v) && Math.abs(v) <= 1000))
          pc.run(m);
      } else if (Object.hasOwn(common, m.type)) pc.run(common[m.type]);
      else if (m.app === pc.app()) {
        const map = current(m.app);
        if (Object.hasOwn(map, m.type))
          typeof map[m.type] === "string"
            ? command(m.type)
            : pc.run(map[m.type]);
      }
    });
  });
  ws.on("error", (e) => {
    if (!demo)
      import("node:child_process").then(({ execFile }) =>
        execFile("msg.exe", [process.env.USERNAME, "TouchRail: " + e.message]),
      );
    console.error(e);
    process.exitCode = 1;
    setTimeout(() => process.exit(1), 1500);
  });
  web.listen(3000, demo ? "127.0.0.1" : "0.0.0.0", () => {
    if (!demo){
      console.log('TouchRail | Open http://127.0.0.1:3000/pair on this PC. Ctrl+C to exit.')
      openPair()
      tray().catch(console.error)
      return
    }
    for (const ip of hosts) {
      const url = "http://" + ip + ":3000/#" + token;
      console.log(demo ? "DEMO" : "TouchRail", url);
      if (!process.argv[1].endsWith("rail.cjs") && ip !== "127.0.0.1")
        qr.generate(url, { small: true });
    }
  });
}
main().catch(e=>{ console.error(e);process.exitCode=1; if(process.platform==="win32")import("node:child_process").then(({execFile})=>execFile("notepad.exe",[process.env.APPDATA+"/TouchRail/startup.log"])) })
