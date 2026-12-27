import koffi from "koffi";
import { win32 } from "node:path";
const u = koffi.load("user32.dll"),
  k = koffi.load("kernel32.dll");
const foreground = u.func("void *GetForegroundWindow()");
const pidOf = u.func(
  "uint32_t GetWindowThreadProcessId(void *, _Out_ uint32_t *)",
);
const open = k.func("void *OpenProcess(uint32_t, int, uint32_t)");
const query = k.func(
  "int QueryFullProcessImageNameW(void *, uint32_t, void *, _Inout_ uint32_t *)",
);
const close = k.func("int CloseHandle(void *)");
export function app() {
  const pid = [0];
  pidOf(foreground(), pid);
  const h = open(4096, 0, pid[0]);
  if (!h) return "Windows";
  try {
    const b = Buffer.alloc(4096),
      n = [2048];
    return query(h, 0, b, n)
      ? win32.basename(b.toString("utf16le", 0, n[0] * 2), ".exe")
      : "Windows";
  } finally {
    close(h);
  }
}
const key = u.func("void keybd_event(uint8_t, uint8_t, uint32_t, uintptr_t)");
const mouse = u.func(
  "void mouse_event(uint32_t, int32_t, int32_t, int32_t, uintptr_t)",
);
export function run(action) {
  if (Array.isArray(action)) {
    const flag = (code) =>
      code === 91 ||
      code === 111 ||
      (code >= 37 && code <= 40) ||
      (code >= 173 && code <= 179)
        ? 1
        : 0;
    for (const code of action) key(code, 0, flag(code), 0);
    for (const code of [...action].reverse()) key(code, 0, 2 | flag(code), 0);
  } else if (action === "left" || action === "right") {
    const flag = action === "left" ? 2 : 8;
    mouse(flag, 0, 0, 0, 0);
    mouse(flag * 2, 0, 0, 0, 0);
  } else if (action.type === "move") mouse(1, action.x, action.y, 0, 0);
  else mouse(2048, 0, 0, action.y, 0);
}
const title = u.func("int GetWindowTextW(void *, void *, int)");
const rect = u.func("int GetWindowRect(void *, void *)");
const move = u.func("int MoveWindow(void *, int, int, int, int, int)");
const idle = u.func("int GetLastInputInfo(void *)");
const ticks = k.func("uint32_t GetTickCount()");
const saved = new Map();
export function info() {
  const b = Buffer.alloc(1024),
    a = new Uint32Array([8, 0]);
  idle(a);
  return {
    title: b.toString("utf16le", 0, 2 * title(foreground(), b, 512)),
    idle: (ticks() - a[1]) >>> 0,
  };
}
export function layout(save) {
  const h = foreground(),
    id = app() + String(koffi.address(h));
  if (save) {
    const a = new Int32Array(4);
    if (!rect(h, a)) throw Error("GetWindowRect");
    saved.set(id, a);
  } else {
    const a = saved.get(id);
    if (!a) throw Error("Chưa lưu vị trí cửa sổ này");
    if (!move(h, a[0], a[1], a[2] - a[0], a[3] - a[1], 1))
      throw Error("MoveWindow");
  }
  return "OK";
}
export function drag(on) {
  mouse(on ? 2 : 4, 0, 0, 0, 0);
}
export function hideConsole() {
  const consoleWindow = k.func("void *GetConsoleWindow()")();
  if (consoleWindow) u.func("int ShowWindow(void *, int)")(consoleWindow, 0);
}
