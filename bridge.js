import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";

import { home } from "./modules.js";
export const secret = randomBytes(24).toString("hex");
let editor,
  context = {};
export function attach(s) {
  editor = s;
  s.on("message", (b) => {
    try {
      editor = s;
      context = JSON.parse(b);
    } catch {}
  });
  s.on("close", () => {
    if (editor === s) {
      editor = null;
      context = {};
    }
  });
}
export function code() {
  return context;
}
export function command(id) {
  if (editor) editor.send(id);
}
export function openPair(){
  spawn("rundll32.exe",["url.dll,FileProtocolHandler","http://127.0.0.1:3000/pair"],{stdio:"ignore"}).on("error",console.error)
}
export async function tray() {
  fs.writeFileSync(path.join(home, "bridge.key"), secret);
  const ps = `
 $ErrorActionPreference='Stop'
 Add-Type -AssemblyName System.Windows.Forms
 Add-Type -AssemblyName System.Drawing
 $show={Start-Process 'http://127.0.0.1:3000/pair'}
 $icon=New-Object Windows.Forms.NotifyIcon
 $icon.Icon=[Drawing.SystemIcons]::Application
 $icon.Text='TouchRail'
 $icon.Visible=$true
 $icon.add_DoubleClick($show)
 $menu=New-Object Windows.Forms.ContextMenuStrip
 [void]$menu.Items.Add('Pair iPhone',$null,$show)
 [void]$menu.Items.Add('Settings',$null,{Start-Process notepad.exe -ArgumentList ('"'+$env:APPDATA+'\u005cTouchRail\u005csettings.json"')})
 [void]$menu.Items.Add('Exit',$null,{[Console]::WriteLine("EXIT");$icon.Visible=$false;[Windows.Forms.Application]::ExitThread()})
 $icon.ContextMenuStrip=$menu
 $timer=New-Object Windows.Forms.Timer
 $timer.Interval=2000
 $timer.add_Tick({if(!(Get-Process -Id $env:RAIL_PID -ErrorAction SilentlyContinue)){[Windows.Forms.Application]::ExitThread()}})
 $timer.Start()
 [Windows.Forms.Application]::Run()
 `;
  const child = spawn(
    "powershell.exe",
    ["-NoProfile", "-STA", "-Command", ps],
    {
      windowsHide: true,
      env: {
        ...process.env,
        RAIL_PID: String(process.pid),
      },
      stdio: ["ignore","pipe","pipe"],
    },
  );
  child.on("error",console.error)
  child.stderr.on("data",b=>console.error(String(b)))
  let output=""
  child.stdout.on("data",b=>output+=b)
  child.on("close",status=>{
    if(output.trim()==="EXIT")process.exit()
    console.error("Tray stopped",status,"Open http://127.0.0.1:3000/pair")
  })
}
