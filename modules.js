import { mediaScript } from "./media.js";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";
const exec = promisify(execFile);
export const home = path.join(process.env.APPDATA || os.tmpdir(), "TouchRail");
fs.mkdirSync(home, { recursive: true });
const file = path.join(home, "settings.json");
if (!fs.existsSync(file))
  fs.writeFileSync(
    file,
    JSON.stringify(
      {
        projects: [],
        plugins: [],
        model: "llama3.2",
        docker: false,
        clipboard: false,
      },
      null,
      2,
    ),
  );
const config = JSON.parse(fs.readFileSync(file, "utf8"));
const projects = config.projects;
const ps = (script, input = "") =>
  new Promise((resolve, reject) => {
    const proc = execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ErrorActionPreference='Stop'; " +
          script,
      ],
      { windowsHide: true, timeout: 15000 },
      (e, out, err) =>
        e ? reject(Error(err || e.message)) : resolve(out.trimEnd()),
    );
    proc.stdin.on("error", () => {});
    proc.stdin.end(input);
  });
const run = async (cmd, args, cwd) =>
  (
    await exec(cmd, args, {
      cwd,
      windowsHide: true,
      timeout: 15000,
      maxBuffer: 512000,
    })
  ).stdout.trimEnd();
const launch = (cmd, args, cwd) =>
  new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "ignore", detached: true });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve("Đã mở");
    });
  });
const plugins = new Map();
export async function loadPlugins() {
  for (const name of config.plugins) {
    if (!/^[\w-]+\.mjs$/.test(name)) continue;
    const url = pathToFileURL(path.join(home, name)).href;
    const reload = async () => {
      try {
        plugins.set(name, (await import(url + "?v=" + Date.now())).default);
      } catch (e) {
        console.error(e.message);
      }
    };
    await reload();
    fs.watchFile(path.join(home, name), { interval: 1500 }, reload);
  }
}
export const menu = () => ({
  projects: projects.map((p) => ({
    name: p.name,
    actions: Object.keys(p.actions || {}),
  })),
  plugins: [...plugins.keys()],
});

const jobs = new Map();
function start(key, cmd, cwd) {
  if (jobs.get(key)?.child) throw Error("Đang chạy");
  const [bin, ...args] = cmd;
  const child = spawn(bin, args, {
    cwd,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const job = { child, log: "", state: "Running" };
  jobs.set(key, job);
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (b) => (job.log = (job.log + b).slice(-6000)));
  child.on("error", (e) => (job.log += e.message));
  child.on("close", (code) => {
    job.state = "Exit " + code;
    job.child = null;
  });
  return job.state;
}
export function tasks() {
  return [...jobs].map(([k, j]) => k + " · " + j.state);
}
export async function request(m, pc, demo, signal) {
  const p = Number.isInteger(m.project) ? projects[m.project] : null;
  const text = typeof m.text === "string" ? m.text.slice(0, 16000) : "";
  const git = (...args) => run("git", ["--no-pager", ...args], p.dir);
  switch (m.op) {
    case "plugin": {
      const plugin = plugins.get(m.name);
      if (!plugin) throw Error("Plugin?");
      return await plugin[m.tap ? "onTap" : "getState"]({ app: pc.app(), os });
    }
    case "media":
      if (!demo) return JSON.parse(await ps(mediaScript(m.position)));
      break;
    case "audio":
      if (!demo) return (await import("./audio.js")).mixer(m);
      break;
    case "layout":
      if (!demo) return pc.layout(m.save);
      break;
    case "brightness":
      if (!demo && Number.isInteger(m.level) && m.level >= 0 && m.level <= 100)
        return ps(
          "(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1," +
            m.level +
            ")",
        );
      break;
    case "clip":
      if (!config.clipboard || demo)
        throw Error("Bật clipboard trong settings.json trên PC");
      return m.write
        ? ps(
            "Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())))",
            Buffer.from(text).toString("base64"),
          )
        : ps("Get-Clipboard -Raw");
    case "ports":
      if (!demo)
        return ps(
          'Get-NetTCPConnection -State Listen | Sort-Object LocalPort -Unique | ForEach-Object { "$($_.LocalPort)  $((Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName)" }',
        );
      break;
    case "local":
      if (!demo && Number.isInteger(m.port) && m.port > 0 && m.port < 65536) {
        const url = "http://127.0.0.1:" + m.port;
        if (m.open)
          return launch("rundll32.exe", ["url.dll,FileProtocolHandler", url]);
        return (
          "HTTP " +
          (
            await fetch(url, {
              method: "HEAD",
              redirect: "manual",
              signal: AbortSignal.timeout(2500),
            })
          ).status
        );
      }
      break;
    case "sensors":
      if (!demo)
        return ps(
          "Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 6 Name,@{n='MB';e={[int]($_.WorkingSet64/1MB)}} | Format-Table | Out-String; Get-NetAdapterStatistics | Format-Table Name,ReceivedBytes,SentBytes | Out-String; Get-PSDrive -PSProvider FileSystem | Format-Table Name,Free,Used | Out-String; if(Get-CimInstance -Namespace root -ClassName __Namespace | Where-Object Name -eq LibreHardwareMonitor){Get-CimInstance -Namespace root/LibreHardwareMonitor -ClassName Sensor | Format-Table Name,SensorType,Value | Out-String}",
        );
      break;
    case "docker": {
      if (!config.docker || demo)
        throw Error("Bật docker trong settings.json trên PC");
      if (!m.action)
        return run("docker", [
          "ps",
          "-a",
          "--format",
          "{{.ID}}  {{.Names}}  {{.Status}}",
        ]);
      if (m.action === "stats") return run("docker", ["stats", "--no-stream"]);
      if (
        !/^[a-f0-9]{12}$/.test(String(m.id)) ||
        !["logs", "start", "stop", "restart"].includes(m.action)
      )
        break;
      return run(
        "docker",
        m.action === "logs"
          ? ["logs", "--tail", "60", String(m.id)]
          : [m.action, String(m.id)],
      );
    }
    case "ai": {
      if (!text || demo) break;
      const r = await fetch("http://127.0.0.1:11434/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: config.model,
          prompt: text,
          stream: false,
        }),
        signal,
      });
      const a = await r.json();
      if (!r.ok) throw Error(a.error);
      return (
        a.response + "\n\nTokens " + a.prompt_eval_count + " → " + a.eval_count
      );
    }
    case "project":
      if (!p || demo) break;
      switch (m.action) {
        case "git":
          return (
            (await git("status", "-sb")) +
            "\n" +
            (await git("diff", "--stat")) +
            "\n" +
            (await git("branch", "--list"))
          );
        case "diff":
          return git("diff", "--no-ext-diff", "--no-textconv");
        case "switch":
          if (!/^[\w][\w./-]*$/.test(text)) break;
          await git("switch", "--no-guess", text);
          return git("status", "-sb");
        case "ci":
          return run("gh", ["run", "list", "--limit", "5"], p.dir);
        case "workspace":
          for (const [bin, ...args] of p.open || [])
            await launch(bin, args, p.dir);
          return p.name;
        case "run":
        case "log": {
          if (!Object.hasOwn(p.actions || {}, m.name)) break;
          const key = p.name + " / " + m.name;
          if (m.action === "run") return start(key, p.actions[m.name], p.dir);
          return jobs.get(key)?.log || "—";
        }
      }
  }
  throw Error(demo ? "Demo · cần Windows 11" : "Yêu cầu không hợp lệ");
}
