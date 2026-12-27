export default {
  getState({os,app}) { return {app,minutes:Math.floor(os.uptime()/60)} },
  onTap({os}) { return os.cpus()[0].model }
}
