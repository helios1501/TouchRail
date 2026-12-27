import fs from 'node:fs'
import path from 'node:path'
import {execFile} from 'node:child_process'
const home=path.join(process.env.APPDATA||process.cwd(),'TouchRail')
fs.mkdirSync(home,{recursive:true})
const log=path.join(home,'startup.log')
const record=(value)=>fs.appendFileSync(log,new Date().toISOString()+' '+String(value).replace(/#[a-f0-9]{36}/gi,'#[redacted]')+'\n')
record('Starting TouchRail 0.2.1')
process.on('uncaughtExceptionMonitor',e=>record(e.stack))
const print=console.error
console.error=(...args)=>{record(args.map(x=>x?.stack||x).join(' '));print(...args)}
import('./server.js').catch(e=>{
 console.error(e)
 if(process.platform==='win32')execFile('notepad.exe',[log])
 process.exitCode=1
})
