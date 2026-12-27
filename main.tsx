/// <reference types="vite/client" />
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  MousePointer2,
  SkipBack,
  SkipForward,
  Play,
  VolumeX,
  Volume1,
  Volume2,
  Command,
  Folder,
  Terminal,
  Code,
  Bug,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Plus,
  Search,
  Monitor,
  Layers,
  Scissors,
  Shuffle,
  Repeat,
  AudioLines,
} from "lucide-react";
import "./style.css";
const icons: Record<string, typeof Code> = {
  Palette: Command,
  Files: Folder,
  Terminal,
  Format: Code,
  Debug: Bug,
  Back: ArrowLeft,
  Forward: ArrowRight,
  Reload: RotateCw,
  Tab: Plus,
  Find: Search,
  Desktop: Monitor,
  Explorer: Folder,
  Tasks: Layers,
  Snip: Scissors,
  Search,
  Shuffle,
  Repeat,
  Play,
  prev: SkipBack,
  play: Play,
  next: SkipForward,
  mute: VolumeX,
  down: Volume1,
  up: Volume2,
};
import QR from "qrcode";
import jsQR from "jsqr";
import {
  Grid2X2,
  SlidersHorizontal,
  ChevronLeft,
  SquareTerminal,
  Timer,
  Clipboard,
  MonitorCog,
  AudioWaveform,
  Keyboard,
  Workflow,
  Blocks,
  Settings2,
  Sparkles,
} from "lucide-react";
type State = {
  app: string;
  keys: string[];
  cpu: number;
  ram: number;
  memory: number;
  demo: boolean;
  editor: Record<string, any>;
  projects: { name: string; actions: string[] }[];
  tasks: string[];
  focus: Record<string, number>;
  plugins: string[];
};
let ws: WebSocket,
  seq = 0,
  record = false,
  playing = false,
  last = 0;
type Step = { type: string; app: string; delay: number };
let steps: Step[] = JSON.parse(localStorage.macro || "[]");
const waiting = new Map<number, (value: any, error?: string) => void>();
function ask(op: string, params = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    if (ws.readyState !== 1) return reject(Error("Offline"));
    const id = ++seq;
    const timer = setTimeout(() => {
      waiting.delete(id);
      reject(Error("Timeout"));
    }, 125000);
    waiting.set(id, (v, e) => {
      clearTimeout(timer);
      e ? reject(Error(e)) : resolve(v);
    });
    ws.send(JSON.stringify({ ...params, op, seq: id }));
  });
}
function send(type: string, app = "", x = 0, y = 0) {
  if (ws.readyState !== 1) return;
  if (
    record &&
    !["move", "scroll", "drag", "drop"].includes(type) &&
    steps.length < 100
  ) {
    const now = Date.now();
    steps.push({
      type,
      app,
      delay: steps.length ? Math.min(10000, now - last) : 0,
    });
    last = now;
  }
  ws.send(JSON.stringify({ type, x, y, app }));
}
function track(el: HTMLElement, menu: (v: boolean) => void) {
  let count = 0,
    max = 0,
    start = 0,
    x = 0,
    y = 0,
    sx = 0,
    sy = 0,
    r = 0,
    wheel = 0,
    distance = 0,
    tap = 0,
    hold = 0,
    drag = false,
    radial = false,
    edge = 0;
  const stop = () => {
    clearTimeout(hold);
    if (drag) send("drop");
    drag = false;
    count = 0;
    radial = false;
    menu(false);
  };
  const handler = (e: TouchEvent) => {
    e.preventDefault();
    if (e.type === "touchcancel") return stop();
    const n = e.touches.length;
    const now = Date.now();
    if (!n) {
      const dx = x - sx,
        dy = y - sy;
      if (radial) {
        if (Math.hypot(dx, dy) > 24)
          send(
            Math.abs(dx) > Math.abs(dy)
              ? dx > 0
                ? "paste"
                : "copy"
              : dy > 0
                ? "redo"
                : "undo",
          );
      } else if (max >= 3 && Math.hypot(dx, dy) > 35)
        send(
          Math.abs(dx) > Math.abs(dy)
            ? max >= 4
              ? dx > 0
                ? "deskRight"
                : "deskLeft"
              : dx > 0
                ? "switchApp"
                : "switchBack"
            : dy > 0
              ? "desktop"
              : "overview",
        );
      else if (distance < 7 && now - start < 300 && max <= 2) {
        send(max === 2 ? "right" : "left");
        tap = max === 1 ? now : 0;
      }
      return stop();
    }
    const a = e.touches[0],
      b = e.touches[1] || a;
    const X = (a.clientX + b.clientX) / 2,
      Y = (a.clientY + b.clientY) / 2,
      R = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (!count) {
      start = now;
      max = distance = wheel = 0;
      const box = el.getBoundingClientRect();
      edge = X > box.right - 25 ? 1 : X < box.left + 25 ? -1 : 0;
      hold = window.setTimeout(
        () => {
          if (now - tap < 310) {
            drag = true;
            send("drag");
          } else {
            radial = true;
            menu(true);
          }
        },
        now - tap < 310 ? 165 : 500,
      );
    }
    if (n > max) {
      sx = X;
      sy = Y;
      max = n;
      r = R;
    }
    if (n > 1) clearTimeout(hold);
    if (count === n && max === n) {
      const dx = X - x,
        dy = Y - y;
      distance += Math.hypot(dx, dy);
      if (distance > 6) clearTimeout(hold);
      if (n === 1 && !radial) {
        if (edge && !drag) {
          wheel += dy;
          if (Math.abs(wheel) > 10) {
            if (edge === 1) send(wheel < 0 ? "up" : "down");
            else
              ask("brightness", {
                level: Math.round(
                  Math.min(
                    100,
                    Math.max(
                      0,
                      ((el.getBoundingClientRect().bottom - Y) /
                        el.clientHeight) *
                        100,
                    ),
                  ),
                ),
              }).catch(() => {});
            wheel = 0;
          }
        } else if (distance > 3)
          send(
            "move",
            "",
            Math.round(dx * Number(localStorage.speed || 2)),
            Math.round(dy * Number(localStorage.speed || 2)),
          );
      }
      if (n === 2) {
        if (Math.abs(R - r) > 22) {
          send(R > r ? "zoomIn" : "zoomOut");
          r = R;
        } else {
          wheel += dy;
          const d = Math.trunc(wheel / 14);
          if (d) {
            send("scroll", "", 0, Math.max(-8, Math.min(8, d)) * 120);
            wheel -= d * 14;
          }
        }
      }
    }
    count = n;
    if (n === max) {
      x = X;
      y = Y;
    }
  };
  for (const event of [
    "touchstart",
    "touchmove",
    "touchend",
    "touchcancel",
  ] as const)
    el.addEventListener(event, handler, { passive: false });
  window.addEventListener("blur", stop);
  return () => {
    window.removeEventListener("blur", stop);
    stop();
  };
}
const pages: Record<string, typeof Code> = {
  Mixer: AudioWaveform,
  Dev: SquareTerminal,
  Code,
  Host: MonitorCog,
  Docker: Blocks,
  AI: Sparkles,
  Clipboard,
  Numpad: Keyboard,
  Macro: Workflow,
  Focus: Timer,
  Widgets: Grid2X2,
  Settings: Settings2,
};
function Pad() {
  const [menu, set] = useState(false);
  useEffect(() => track(document.querySelector("article")!, set), []);
  return (
    <article>
      {menu ? (
        <>
          <b>↑ Undo</b>
          <strong>← Copy　 •　 Paste →</strong>
          <b>↓ Redo</b>
        </>
      ) : (
        <>
          <MousePointer2 size={32} />
          <strong>Trackpad</strong>
          <span>Hai ngón cuộn · Giữ để mở menu</span>
        </>
      )}
    </article>
  );
}
const log: number[] = [];
function Dashboard({ s }: { s: State }) {
  const [notice, N] = useState("");
  const signature = s.tasks.join("  ");
  useEffect(() => {
    if (!signature) return;
    N(signature);
    const t = setTimeout(() => N(""), 4500);
    return () => clearTimeout(t);
  }, [signature]);
  const [profileText, E] = useState("");
  const [text, T] = useState(""),
    [out, O] = useState(""),
    [page, P] = useState(""),
    [project, J] = useState(0),
    [rows, R] = useState<any[]>([]),
    [qr, Q] = useState(""),
    [timer, D] = useState(Number(localStorage.end || 0));
  const [history, H] = useState<string[]>([]),
    [rev, refresh] = useState(0);
  const [order, L] = useState<Record<string, string[]>>(
    JSON.parse(localStorage.order || "{}"),
  );
  const [auto, A] = useState(localStorage.auto !== "off");
  const [port, F] = useState("3000"),
    [id, I] = useState("");
  const [media, M] = useState<any>(),
    [presets, B] = useState<Record<string, any[]>>(
      JSON.parse(localStorage.sound || "{}"),
    );
  const [hosts, U] = useState<string[]>([]);
  async function timeline(position?: number) {
    O("…");
    try {
      M({ ...(await ask("media", { position })), stamp: Date.now() });
      O("");
    } catch (e) {
      O(String(e));
    }
  }
  const [motion, Z] = useState(false);
  useEffect(() => {
    if (!motion) return;
    let faceDown = false,
      throttle = 0;
    const move = (e: DeviceMotionEvent) => {
      const inverted = (e.accelerationIncludingGravity?.z || 0) < -8;
      if (inverted && !faceDown)
        ask("audio", { key: "mic", mute: true }).catch(() => {});
      faceDown = inverted;
      if (!e.rotationRate || inverted || Date.now() - throttle < 16) return;
      throttle = Date.now();
      const x = Math.round(-(e.rotationRate.alpha || 0) * 0.15),
        y = Math.round((e.rotationRate.beta || 0) * 0.15);
      if (x || y) send("move", "", x, y);
    };
    window.addEventListener("devicemotion", move);
    return () => window.removeEventListener("devicemotion", move);
  }, [motion]);
  const current =
    auto && /^(excel|calculatorapp|calculator)$/i.test(s.app) && !page
      ? "Numpad"
      : page;
  const open = (name: string) => {
    if (current === "Clipboard" || current === "AI") T("");
    P(name);
    O("");
    Q("");
    if (!name && /^(excel|calculatorapp|calculator)$/i.test(s.app)) {
      A(false);
      localStorage.auto = "off";
    }
  };
  const action = async (op: string, params = {}, put = false) => {
    O("Đang xử lý…");
    try {
      const value = await ask(op, { project, ...params });
      if (put) T(String(value || ""));
      if (op === "audio") R(value);
      O(
        put || op === "audio"
          ? ""
          : typeof value === "object"
            ? JSON.stringify(value, null, 2)
            : value || "OK",
      );
    } catch (e) {
      O(String(e));
    }
  };
  useEffect(() => {
    if (current !== "Mixer") return;
    action("audio");
    const t = setInterval(() => {
      if (!document.querySelector("input:active"))
        ask("audio")
          .then(R)
          .catch((e) => O(String(e)));
    }, 2000);
    return () => clearInterval(t);
  }, [current]);
  const icon = (name: string, label = false) => {
    const Icon = icons[name] || Command;
    return (
      <button key={name} aria-label={name} onClick={() => send(name, s.app)}>
        <Icon size={20} />
        {label && name}
      </button>
    );
  };
  const profile = s.app + s.keys.join("|");
  const keys = order[profile] || s.keys;
  const commands = (items: string[]) =>
    items.map((k) => (
      <button key={k} onClick={() => send(k)}>
        {k}
      </button>
    ));
  const btn = (label: string, on: () => any) => (
    <button key={label} onClick={on}>
      {label}
    </button>
  );
  const edit = (
    <textarea
      placeholder="Nội dung…"
      value={text}
      onChange={(e) => T(e.target.value)}
    />
  );
  const projectBtn = (a: string) =>
    btn(a, () => action("project", { action: a, text }));
  const transform = (f: () => string) => {
    try {
      T(f());
    } catch (e) {
      O(String(e));
    }
  };
  const left = Math.ceil((timer - Date.now()) / 1000);
  const clock =
    left > 0
      ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
      : timer
        ? "Nghỉ mắt"
        : "";
  const stats = s.editor;
  const header = (
    <header>
      <AudioLines color="#b9ff76" />
      TouchRail<small>● {s.demo ? "DEMO" : "LIVE"}</small>
      {record && <em>REC</em>}
      {clock && <small>{clock}</small>}
      <b>
        {notice || stats.branch || stats.project || s.app}{" "}
        {stats.errors != null && " · " + stats.errors + " lỗi"}
      </b>
      <time>{new Date().toTimeString().slice(0, 5)}</time>
    </header>
  );
  const rec = () => {
    if (!record) steps = [];
    else localStorage.macro = JSON.stringify(steps);
    record = !record;
    refresh(rev + 1);
  };
  const play = async () => {
    if (playing || record) return;
    playing = true;
    for (const step of steps) {
      await new Promise((r) => setTimeout(r, step.delay));
      if (!playing) break;
      send(step.type, step.app);
    }
    playing = false;
  };
  if (!current)
    return (
      <main>
        {header}
        <nav>
          {keys.map((k) => icon(k, true))}
          <button className="accent" onClick={() => open("Menu")}>
            <Grid2X2 size={22} />
            Menu
          </button>
        </nav>
        <section>
          <Pad />
          <aside>
            {(["cpu", "ram"] as const).map((k) => (
              <div key={k} onClick={() => open("Host")}>
                {k.toUpperCase()} <b>{s[k]}%</b>
                <meter min="0" max="100" value={s[k]} />
              </div>
            ))}
            <footer>{["prev", "play", "next"].map((k) => icon(k))}</footer>
            <footer>
              {icon("mute")}
              {icon("down")}
              {icon("up")}
              <button onClick={() => open("Mixer")}>
                <SlidersHorizontal size={18} />
              </button>
            </footer>
          </aside>
        </section>
      </main>
    );
  return (
    <main>
      {header}
      <footer className="back">
        <button onClick={() => open("")}>
          <ChevronLeft size={18} />
          Trackpad
        </button>
        <strong>{current}</strong>
        {current !== "Menu" && btn("Menu", () => open("Menu"))}
      </footer>
      <div className="scroll" key={current}>
        {current === "Menu" && (
          <div className="grid">
            {Object.entries(pages).map(([name, Icon]) => (
              <button key={name} onClick={() => open(name)}>
                <Icon />
                {name}
              </button>
            ))}
          </div>
        )}
        {current === "Mixer" && (
          <>
            {rows.map((r, i) => (
              <div className="row" key={r.key + i}>
                <button
                  onClick={() => action("audio", { key: r.key, mute: !r.mute })}
                >
                  {r.mute ? "Muted" : "On"}
                </button>
                <b>{r.name}</b>
                <input
                  type="range"
                  value={r.level}
                  onChange={(e) => {
                    const level = +e.target.value;
                    R(rows.map((x) => (x === r ? { ...x, level } : x)));
                  }}
                  onPointerUp={(e) =>
                    action("audio", {
                      key: r.key,
                      level: +e.currentTarget.value,
                    })
                  }
                  onKeyUp={(e) =>
                    action("audio", {
                      key: r.key,
                      level: +e.currentTarget.value,
                    })
                  }
                />
                {r.level}%
              </div>
            ))}
            {commands(["audioDevice", "prev", "play", "next"])}
            <p>Preset</p>
            {btn("Save mix", () => {
              const name = prompt("Tên preset");
              if (name && rows.length) {
                const v = { ...presets, [name]: rows };
                B(v);
                localStorage.sound = JSON.stringify(v);
              }
            })}
            {Object.keys(presets).map((k) =>
              btn(k, async () => {
                for (const row of presets[k]) {
                  const target = rows.find((x) => x.name === row.name);
                  if (target && target.key !== "mic")
                    await action("audio", {
                      key: target.key,
                      mute: row.mute,
                      level: row.level,
                    });
                }
              }),
            )}
            <p>Media session</p>
            {btn("Sync timeline", () => timeline())}
            {media && (
              <div>
                <p>
                  {media.title} · {media.artist}
                </p>
                <input
                  type="range"
                  key={media.stamp}
                  max={media.max}
                  defaultValue={media.pos}
                  onPointerUp={(e) => timeline(+e.currentTarget.value)}
                />
                {Math.round(media.pos)} / {Math.round(media.max)}s
              </div>
            )}
            <p>Độ sáng màn hình tích hợp</p>
            <input
              type="range"
              onPointerUp={(e) =>
                action("brightness", { level: +e.currentTarget.value })
              }
            />
          </>
        )}
        {current === "Dev" && (
          <>
            {s.projects.length ? (
              <>
                <select value={project} onChange={(e) => J(+e.target.value)}>
                  {s.projects.map((p, i) => (
                    <option key={i} value={i}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {["workspace", "git", "diff", "ci"].map(projectBtn)}
                {btn("Switch branch", () => {
                  const branch = prompt("Local branch");
                  if (branch)
                    action("project", { action: "switch", text: branch });
                })}
                {s.projects[project].actions.map((name) => (
                  <div key={name}>
                    {btn("▶ " + name, () =>
                      action("project", { action: "run", name }),
                    )}
                    {btn("Log", () =>
                      action("project", { action: "log", name }),
                    )}
                  </div>
                ))}
              </>
            ) : (
              <p>Thêm projects trong Settings trên PC</p>
            )}
            <pre>{s.tasks.join("\n")}</pre>
            {btn("Ports", () => action("ports"))}
            <input
              type="number"
              value={port}
              onChange={(e) => F(e.target.value)}
            />
            {btn("Health", () => action("local", { port: +port }))}
            {btn("Open PC", () => action("local", { port: +port, open: true }))}
          </>
        )}
        {current === "Code" && (
          <>
            {stats.errors == null ? (
              <p>Mở VS Code và bật extension TouchRail</p>
            ) : (
              [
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
              ].map((k) => btn(k, () => send("editor", k)))
            )}
            {commands(["copy", "paste", "undo", "redo", "dictate"])}
          </>
        )}
        {current === "Host" && (
          <>
            <p>
              CPU {s.cpu}%　 RAM {s.ram}% / {s.memory} GB
            </p>
            <svg
              width="100%"
              height="65"
              viewBox="0 0 300 100"
              preserveAspectRatio="none"
            >
              <polyline
                fill="none"
                stroke="#b9ff76"
                strokeWidth="2"
                points={log.map((v, i) => i * 3 + "," + (100 - v)).join(" ")}
              />
            </svg>
            {btn("Sensors + network", () => action("sensors"))}
            {btn("Save window", () => action("layout", { save: true }))}
            {btn("Restore", () => action("layout"))}
            {commands([
              "snapLeft",
              "snapRight",
              "deskLeft",
              "deskRight",
              "capture",
              "overview",
            ])}
          </>
        )}
        {current === "Docker" && (
          <>
            {btn("Containers", () => action("docker"))}
            {btn("Stats", () => action("docker", { action: "stats" }))}
            <input
              placeholder="Container ID"
              value={id}
              onChange={(e) => I(e.target.value)}
            />
            {["logs", "start", "restart", "stop"].map((a) =>
              btn(a, () => {
                if (a === "logs" || confirm(a + " " + id + "?"))
                  action("docker", { id, action: a });
              }),
            )}
          </>
        )}
        {current === "AI" && (
          <>
            <p>Ollama · localhost</p>
            {edit}
            {[
              "Ask",
              "Explain",
              "Review",
              "Fix",
              "Tests",
              "Refactor",
              "Commit message",
            ].map((a) => btn(a, () => action("ai", { text: a + "\n" + text })))}
            {btn("Stop", () =>
              ws.send(JSON.stringify({ op: "cancel", seq: ++seq })),
            )}
          </>
        )}
        {current === "Clipboard" && (
          <>
            {edit}
            {btn("Read PC", () => action("clip", {}, true))}
            {btn("Write PC", () => action("clip", { write: true, text }))}
            {btn("Pin RAM", () => H([text, ...history].slice(0, 10)))}
            {btn("Clear", () => {
              H([]);
              T("");
              Q("");
              O("");
            })}
            {btn("JSON", () =>
              transform(() => JSON.stringify(JSON.parse(text), null, 2)),
            )}
            {btn("Base64", () =>
              transform(() => btoa(unescape(encodeURIComponent(text)))),
            )}
            {btn("Decode", () =>
              transform(() => decodeURIComponent(escape(atob(text)))),
            )}
            {btn("UUID", () =>
              T(
                "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
                  const n = crypto.getRandomValues(new Uint8Array(1))[0] % 16;
                  return (c === "x" ? n : (n & 3) | 8).toString(16);
                }),
              ),
            )}
            {btn("Time", () =>
              transform(() =>
                new Date(
                  !text ? Date.now() : +text * (text.length <= 10 ? 1000 : 1),
                ).toISOString(),
              ),
            )}
            {btn("QR", () =>
              QR.toDataURL(text)
                .then(Q)
                .catch((e) => O(String(e))),
            )}
            <input
              type="color"
              onChange={(e) =>
                T(
                  e.target.value +
                    " rgb(" +
                    e.target.value
                      .slice(1)
                      .match(/../g)
                      ?.map((v) => parseInt(v, 16))
                      .join(",") +
                    ")",
                )
              }
            />
            <label>
              Scan QR
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const img = new Image();
                  img.onload = () => {
                    const canvas = document.createElement("canvas"),
                      scale = Math.min(1, 1400 / img.width);
                    canvas.width = img.width * scale;
                    canvas.height = img.height * scale;
                    const ctx = canvas.getContext("2d")!;
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    T(
                      jsQR(
                        ctx.getImageData(0, 0, canvas.width, canvas.height)
                          .data,
                        canvas.width,
                        canvas.height,
                      )?.data || "Không thấy QR",
                    );
                    URL.revokeObjectURL(img.src);
                  };
                  img.src = URL.createObjectURL(file);
                }}
              />
            </label>
            {qr && <img src={qr} />}
            {history.map((t, i) => (
              <button key={i} onClick={() => T(t)}>
                {t.slice(0, 30)}
              </button>
            ))}
          </>
        )}
        {current === "Numpad" && (
          <div className="grid">
            {"789/456*123-0.+="
              .split("")
              .map((k) =>
                btn(k, () =>
                  send(
                    (
                      {
                        "/": "divide",
                        "*": "multiply",
                        "-": "minus",
                        "+": "plus",
                        ".": "dot",
                        "=": "enter",
                      } as any
                    )[k] || "n" + k,
                  ),
                ),
              )}
            {commands(["back"])}
          </div>
        )}
        {current === "Macro" && (
          <>
            {btn(record ? "Stop & save" : "Record", rec)}
            {btn("Play", play)}
            {btn("Stop", () => (playing = false))}
            <p>Ghi nút TouchRail · delay (ms)</p>
            {steps.map((step, i) => (
              <div key={i}>
                {step.app} {step.type}
                <input
                  type="number"
                  value={step.delay}
                  onChange={(e) => {
                    step.delay = Math.max(0, Math.min(10000, +e.target.value));
                    localStorage.macro = JSON.stringify(steps);
                    refresh(rev + 1);
                  }}
                />
              </div>
            ))}
          </>
        )}
        {current === "Focus" && (
          <>
            {[5, 25, 50, 0].map((n) =>
              btn(n ? n + " min" : "Reset", () => {
                const end = n ? Date.now() + 60000 * n : 0;
                D(end);
                localStorage.end = end;
              }),
            )}
            <p>Thời gian hoạt động trong phiên</p>
            {Object.entries(s.focus).map(([k, v]) => (
              <p key={k}>
                {k} · {Math.floor(v / 60)}m {v % 60}s
              </p>
            ))}
          </>
        )}
        {current === "Widgets" && (
          <>
            {!s.plugins.length && "Thêm plugin .mjs trong Settings trên PC"}
            {s.plugins.map((name) => (
              <div key={name}>
                {btn(name, () => action("plugin", { name }))}
                {btn("Run", () => action("plugin", { name, tap: true }))}
              </div>
            ))}
          </>
        )}
        {current === "Settings" && (
          <>
            <p>Air Mouse · lật úp để tắt mic</p>
            {btn(motion ? "Stop Air Mouse" : "Enable Air Mouse", async () => {
              if (motion) return Z(false);
              try {
                if (!isSecureContext || !window.DeviceMotionEvent)
                  throw Error("Cần HTTPS và cảm biến");
                const permission = (DeviceMotionEvent as any).requestPermission;
                if (
                  permission &&
                  (await permission.call(DeviceMotionEvent)) !== "granted"
                )
                  throw Error("Permission denied");
                Z(true);
              } catch (e) {
                O(String(e));
              }
            })}
            <p>Chuyển máy · URL ghép nối trong phiên</p>
            {btn("Add host", () => {
              try {
                const u = new URL(prompt("TouchRail URL") || "");
                if (
                  !/^http:$/.test(u.protocol) ||
                  u.port !== "3000" ||
                  !/^#([a-f0-9]{36})$/.test(u.hash) ||
                  !/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(
                    u.hostname,
                  ) ||
                  !/^([0-9]+\.){3}[0-9]+$/.test(u.hostname)
                )
                  throw Error();
                U([...hosts, u.href]);
              } catch {
                O("URL không hợp lệ");
              }
            })}
            {hosts.map((h) =>
              btn(new URL(h).hostname, () => location.assign(h)),
            )}
            <p>Tốc độ con trỏ</p>
            <input
              type="range"
              min="0.5"
              max="5"
              step="0.25"
              defaultValue={localStorage.speed || 2}
              onChange={(e) => (localStorage.speed = e.target.value)}
            />
            {btn("Auto numpad " + (auto ? "ON" : "OFF"), () => {
              localStorage.auto = auto ? "off" : "on";
              A(!auto);
            })}
            <p>Chạm phím để chuyển lên đầu thanh</p>
            {keys.map((k) =>
              btn(k, () => {
                const v = {
                  ...order,
                  [profile]: [k, ...keys.filter((x) => x !== k)],
                };
                L(v);
                localStorage.order = JSON.stringify(v);
              }),
            )}
            {btn("Export", () => E(JSON.stringify({ order, steps })))}
            {btn("Import", () => {
              try {
                const v = JSON.parse(profileText);
                if (
                  !Array.isArray(v.steps) ||
                  v.steps.length > 100 ||
                  !v.order ||
                  Object.values(v.order).some(
                    (x) =>
                      !Array.isArray(x) || x.some((y) => typeof y !== "string"),
                  ) ||
                  v.steps.some(
                    (a: any) =>
                      typeof a?.type !== "string" ||
                      typeof a.app !== "string" ||
                      !Number.isFinite(a.delay),
                  )
                )
                  throw Error();
                localStorage.order = JSON.stringify(v.order);
                localStorage.macro = JSON.stringify(v.steps);
                location.reload();
              } catch {
                O("JSON không hợp lệ");
              }
            })}
            <textarea value={profileText} onChange={(e) => E(e.target.value)} />
          </>
        )}
        {out && <pre>{out}</pre>}
      </div>
    </main>
  );
}
function App() {
  const [state, set] = useState<State>(),
    [msg, status] = useState("Đang kết nối…");
  useEffect(() => {
    const token = location.hash.slice(1);
    if (!token) {
      status("Quét QR từ TouchRail trên PC");
      return;
    }
    function connect() {
      ws = new WebSocket("ws://" + location.host);
      ws.onopen = () => ws.send(token);
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data);
        if (m.seq) {
          waiting.get(m.seq)?.(m.value, m.error);
          waiting.delete(m.seq);
          return;
        }
        log.push(m.cpu);
        if (log.length > 100) log.shift();
        set(m);
      };
      ws.onclose = (e) => {
        playing = record = false;
        for (const done of waiting.values()) done(null, "Offline");
        waiting.clear();
        set(undefined);
        if (e.code === 1008) status("Quét lại QR trên PC");
        else {
          status("Đang kết nối lại…");
          setTimeout(connect, 1500);
        }
      };
    }
    connect();
  }, []);
  return state ? <Dashboard s={state} /> : <center>{msg}</center>;
}
createRoot(document.getElementById("root")!).render(<App />);
