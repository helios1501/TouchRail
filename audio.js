// Core Audio COM interfaces on Windows x64. All pointers live for one transaction.
import ffi from "koffi";
const ole = ffi.load("ole32.dll");
const init = ole.func("int CoInitializeEx(void *, uint32_t)");
const guid = ole.func("int CLSIDFromString(str16, void *)");
const create = ole.func(
  "int CoCreateInstance(void *, void *, int, void *, _Out_ void **)",
);
function id(s) {
  const b = Buffer.alloc(16);
  if (guid("{" + s + "}", b)) throw Error("GUID");
  return b;
}
const signatures = new Map();
function call(obj, slot, args = "", ...values) {
  if (!signatures.has(args))
    signatures.set(
      args,
      ffi.proto("int (void *" + (args ? ", " + args : "") + ")"),
    );
  const v = ffi.decode(obj, "void *");
  const result = ffi.call(
    ffi.decode(v, slot * 8, "void *"),
    signatures.get(args),
    obj,
    ...values,
  );
  if (result < 0)
    throw Error("Core Audio HRESULT " + (result >>> 0).toString(16));
}
init(null, 0);
const kernel = ffi.load("kernel32.dll");
const open = kernel.func("void *OpenProcess(uint32_t, int, uint32_t)");
const query = kernel.func(
  "int QueryFullProcessImageNameW(void *, uint32_t, void *, _Inout_ uint32_t *)",
);
const close = kernel.func("int CloseHandle(void *)");
function processName(pid) {
  const h = open(4096, 0, pid);
  if (!h) return pid ? "PID " + pid : "System";
  try {
    const b = Buffer.alloc(4096),
      n = [2048];
    return query(h, 0, b, n)
      ? b
          .toString("utf16le", 0, n[0] * 2)
          .split("\\")
          .pop()
      : String(pid);
  } finally {
    close(h);
  }
}
export function mixer(change = {}) {
  const refs = [],
    rows = [];
  function ref(fn) {
    const out = [null];
    fn(out);
    if (!out[0]) throw Error("Audio interface unavailable");
    refs.push(out[0]);
    return out[0];
  }
  function read(o, slot, type) {
    const a = [0];
    call(o, slot, "_Out_ " + type + " *", a);
    return a[0];
  }
  function row(o, key, name, master) {
    if (change.key === key) {
      if (typeof change.mute === "boolean")
        call(o, master ? 14 : 5, "int, void *", +change.mute, null);
      if (Number.isFinite(change.level))
        call(
          o,
          master ? 7 : 3,
          "float, void *",
          Math.max(0, Math.min(100, change.level)) / 100,
          null,
        );
    }
    rows.push({
      key,
      name,
      level: Math.round(read(o, master ? 9 : 4, "float") * 100),
      mute: !!read(o, master ? 15 : 6, "int"),
    });
  }
  try {
    const devices = ref((out) => {
      if (
        create(
          id("BCDE0395-E52F-467C-8E3D-C4579291692E"),
          null,
          23,
          id("A95664D2-9614-4F35-A746-DE8DB63617E6"),
          out,
        ) < 0
      )
        throw Error("Audio device");
    });
    for (const flow of [0, 1]) {
      try {
        const device = ref((out) =>
          call(devices, 4, "int, int, _Out_ void **", flow, 1, out),
        );
        const activate = (s) =>
          ref((out) =>
            call(
              device,
              3,
              "void *, int, void *, _Out_ void **",
              id(s),
              23,
              null,
              out,
            ),
          );
        row(
          activate("5CDF2C82-841E-4546-9722-0CF74078229A"),
          flow ? "mic" : "master",
          flow ? "Microphone" : "Master",
          true,
        );
        if (flow) continue;
        const mgr = activate("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F");
        const list = ref((out) => call(mgr, 5, "_Out_ void **", out));
        const n = read(list, 3, "int");
        for (let i = 0; i < n; i++) {
          try {
            const session = ref((out) =>
              call(list, 4, "int, _Out_ void **", i, out),
            );
            const qi = (s) =>
              ref((out) =>
                call(session, 0, "void *, _Out_ void **", id(s), out),
              );
            const pid = read(
              qi("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"),
              14,
              "uint32_t",
            );
            row(
              qi("87CE5498-68D6-44E5-9215-6DA47EF883D8"),
              "pid" + pid,
              processName(pid),
              false,
            );
          } catch {}
        }
      } catch (e) {
        if (!flow) throw e;
      }
    }
    return rows;
  } finally {
    for (const o of refs.reverse()) call(o, 2);
  }
}
