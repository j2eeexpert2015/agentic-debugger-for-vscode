# Handoff for a new chat (30 Nov 2026)

Read this file first, then [local-commands.md](local-commands.md) (every command Ayan runs, one line each), then
[development.md](development.md) (how the extension works) and [STATUS.md](../STATUS.md) (the single list of
items). The repository is the truth; earlier chats are not.

## 1. What this is

**Agentic Debugger for Java** for VS Code: lets Claude Code (later GitHub Copilot and other agents) debug Java in VS
Code's debugger, with a live view (Agent Activity) and an HTML report. Same idea and same MCP tools as Ayan's Eclipse
plugin, in **a repository of its own**: `j2eeexpert2015/agentic-debugger-for-vscode`, checkout
`C:\All_GitHub_Desktop\agentic-debugger-for-vscode`.

## 2. Rules (from Ayan)

- **The Eclipse repository is never changed from here.** It may be read and copied from (the `report` and
  `mcp-server` modules and the skill references were copied on 30 Nov 2026).
- Deliveries: one zip of complete files in the repository's structure, a new name each time, the full change list
  (file, where, before/after, why), what was not checked, "Trial needed". Ayan runs builds and tests; normal
  deliveries build without tests.
- Commands: one line each, with one line of note before it, from [local-commands.md](local-commands.md).
- No git commands for Ayan (he uses GitHub Desktop); the assistant never pushes.
- Branches: `main` plus one `work/<what>` branch per change; Ayan opens the pull request after CI is green.
- Releases are previews until 1.0.0 is called stable. The Marketplace allows only `x.y.z`: odd minor = pre-release
  (1.1.x), even minor = stable (proposal, to be confirmed by Ayan).

## 3. Where the work stands

- **Delivery 1a** (`vscode-1a-2.zip`, 30 Nov) is committed to `main` as the starting point.
- **First try-out on Ayan's machine (30 Nov, evening): the whole chain works.**
  - `mvn clean verify` passes (mcp-server 48/48); extension unit tests 32/32; the VSIX packages.
  - Set Up and Check Setup work ("set up properly"); `/mcp` shows `vscode-debugger` with 26 tools (Eclipse: 36),
    so the `GET_CAPABILITIES` filtering works.
  - Scenario 4 (SKU-208, `spring-boot-debugging-demo`): Claude loaded the `vscode-debugger` skill, set two
    breakpoints (`FulfillmentService`, `SkuValidator:13`), started `DebuggingDemoApplication` under the VS Code
    debugger (port 8085) and asked Ayan to send the request. Agent Activity showed Preparation, then "Program
    running, waiting for the first pause".
  - **Not yet seen:** a breakpoint hit, the agent reading variables, the end of the investigation and the report.
    Next run: send the request (command in section 5) and collect Claude's final text, the Agent Activity end
    state, **Agentic Debugger: Show Log** and the report.
- **Found in the try-out (fix round `vscode-1a-3`, see VS-1A3 in [STATUS.md](../STATUS.md)):**
  1. Launch is slow: about 40 s on "Resolving main class…" / "Resolving launch configuration…". It looks like a
     hang. Likely cause: the inline launch config has no `projectName`, so the Java debugger searches every project
     of the multi-module workspace (the module also has two mains). Fix: pass `projectName`; show a "resolving"
     step in Agent Activity.
  2. Agent Activity still says "Eclipse plugin / Bridge · JDT debugger" (labels come from the copied
     `activity-app.js`). Fix: IDE name from the model or the host page.
  3. Button "Stop investigation & clean up": rename to "Terminate".
  4. `try-out.cmd` cannot find VS Code when `code` is not on the PATH. Fix: `vscodeFolder` property plus the
     standard install folders.
  5. The copied `SessionReportTest` writes sample reports into `%USERPROFILE%\.eclipse-agentdebug\reports`. Fix:
     temp folder.
- Notes: VS Code ran as Administrator during the try-out; run it normally. npm 11 warned that install scripts of
  esbuild / @vscode/vsce-sign / keytar were not run; packaging still worked.
- After the fix round: **1b**: exception breakpoints, JUnit, several windows, Copilot.
- Plan and architecture: project docs `claude/vscode-extension-development-plan.md` and
  `claude/multi-ide-multi-agent-architecture.md`.

## 4. Working on another machine

What is in git: all source, docs and the skill. What is **not** in git and must be made again on each machine:
`node_modules`, build output, `extension/server/` and `extension/media/activity/` (copied in by the build),
`extension/try-out.properties`, and everything Set Up creates (`%USERPROFILE%\.vscode-agentdebug`, the
`vscode-debugger` entry in Claude Code, `%USERPROFILE%\.claude\skills\vscode-debugger`).

Steps on a new machine: install the tools listed under "Needs once" in [local-commands.md](local-commands.md);
clone the repository with GitHub Desktop; run 1c, then 1d; in VS Code run **Agentic Debugger: Set Up** and
**Check Setup**; then try a scenario. Also clone `agentic-debugging-demo-applications` for the scenarios.

## 5. Try-out prompts and the request for scenario 4

Scenarios come from `agentic-debugging-demo-applications/SCENARIOS.md`; start Claude Code in the folder VS Code has
open. For scenario 4, when Claude asks for the request, send it from a separate `cmd` (it stays open while the
request is paused at a breakpoint), then type `Sent.` in Claude:
```
curl -X POST http://localhost:8085/api/fulfillment/validate -H "Content-Type: application/json" -d "{\"sku\":\"SKU-208\",\"quantity\":1}"
```
Or add `send the request yourself with curl` to the prompt.
