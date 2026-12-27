const v = require("vscode"),
  fs = require("fs"),
  path = require("path"),
  WS = require("ws");
const commands = {
  Continue: "workbench.action.debug.continue",
  Over: "workbench.action.debug.stepOver",
  Into: "workbench.action.debug.stepInto",
  Out: "workbench.action.debug.stepOut",
  Stop: "workbench.action.debug.stop",
  AcceptCurrent: "merge-conflict.accept.current",
  AcceptIncoming: "merge-conflict.accept.incoming",
  Both: "merge-conflict.accept.both",
  Conflict: "merge-conflict.next",
  Definition: "editor.action.revealDefinition",
  References: "editor.action.goToReferences",
  Rename: "editor.action.rename",
  QuickFix: "editor.action.quickFix",
  Error: "editor.action.marker.nextInFiles",
  Tests: "testing.runAll",
  Refactor: "editor.action.refactor",
  Git: "workbench.view.scm",
  Problems: "workbench.actions.view.problems",
  Copilot: "workbench.action.chat.open",
  History: "workbench.action.navigateBack",
};
exports.activate = (ctx) => {
  if (!process.env.APPDATA) return;
  let ws, last, version, doc, conflict;
  const poll = setInterval(() => {
    if (!v.window.state.focused) return;
    if (!ws || ws.readyState === 3) {
      let token;
      try {
        token = fs.readFileSync(
          path.join(process.env.APPDATA, "TouchRail", "bridge.key"),
          "utf8",
        );
      } catch {
        return;
      }
      ws = new WS("ws://127.0.0.1:3000", {
        headers: { Authorization: "Bearer " + token },
      });
      last = "";
      ws.on("error", () => {});
      ws.on("message", (buf) => {
        const key = String(buf);
        if (v.window.state.focused && Object.hasOwn(commands, key))
          v.commands.executeCommand(commands[key]);
      });
      return;
    }
    if (ws.readyState !== 1) return;
    const e = v.window.activeTextEditor,
      d = e?.document;
    if (doc !== d || version !== d?.version) {
      doc = d;
      version = d?.version;
      conflict = d && d.lineCount < 20000 && /^<<<<<<< /m.test(d.getText());
    }
    const errors = d
      ? v.languages.getDiagnostics(d.uri).filter((x) => x.severity === 0).length
      : 0;
    const git = v.extensions.getExtension("vscode.git");
    const repo =
      git?.isActive && d ? git.exports.getAPI(1).getRepository(d.uri) : null;
    const state = JSON.stringify({
      project: v.workspace.name,
      branch: repo?.state.HEAD?.name,
      errors,
      selected: e && !e.selection.isEmpty,
      debug: !!v.debug.activeDebugSession,
      conflict,
    });
    if (state !== last || Date.now() % 3000 < 650) {
      ws.send(state);
      last = state;
    }
  }, 600);
  ctx.subscriptions.push({
    dispose() {
      clearInterval(poll);
      ws?.close();
    },
  });
};
