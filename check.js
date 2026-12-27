import jsQR from "jsqr";
import png from "pngjs";
import {localOnly} from "./pair.js";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import WebSocket from "ws";
const p = spawn(process.execPath, [process.env.BUNDLE || "server.js"], {
  env: { ...process.env, DEMO: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
const timer = setTimeout(() => p.kill(), 5000);
try {
  const token = String((await once(p.stdout, "data"))[0])
    .trim()
    .split("#")[1];
  assert.ok(token);
  const origin = "http://127.0.0.1:3000";
  assert.equal((await fetch(origin)).status, 200);
  const page=await fetch(origin+'/pair')
  assert.equal(page.status,200)
  assert.equal(page.headers.get('cache-control'),'no-store')
  const body=await page.text()
  const data=body.match(/base64,([^"]+)/)[1]
  const img=png.PNG.sync.read(Buffer.from(data,'base64'))
  const url=jsQR(new Uint8ClampedArray(img.data),img.width,img.height).data
  assert.equal(url,origin+'/#'+token)
  assert.equal((await fetch(origin+'/pair',{headers:{Origin:'https://example.org'}})).status,403)
  assert.equal(localOnly({socket:{remoteAddress:'192.168.1.12'},headers:{host:'127.0.0.1:3000'}}),false)
  console.log('QR decoded, token matched, origin and LAN checks passed')
  function connect(key) {
    const s = new WebSocket("ws://127.0.0.1:3000", { origin });
    s.on("open", () => s.send(key));
    return s;
  }
  assert.equal((await once(connect("bad"), "close"))[0], 1008);
  const s = connect(token);
  assert.ok(
    JSON.parse((await once(s, "message"))[0]).keys.includes("Terminal"),
  );
  for (const type of ["unknown", "Terminal"])
    s.send(JSON.stringify({ type, app: "Code" }));
  assert.match(String((await once(p.stdout, "data"))[0]), /17, 192/);
  s.send(JSON.stringify({ type: "move", x: 6, y: 2 }));
  assert.match(String((await once(p.stdout, "data"))[0]), /move/);
  s.send(JSON.stringify({ op: "clip", seq: 1 }));
  assert.match(JSON.parse((await once(s, "message"))[0]).error, /clipboard/);
  s.send(JSON.stringify({ type: "deskLeft" }));
  assert.match(String((await once(p.stdout, "data"))[0]), /91, 17, 37/);
  s.close();
  console.log("OK");
} finally {
  clearTimeout(timer);
  p.kill();
}
