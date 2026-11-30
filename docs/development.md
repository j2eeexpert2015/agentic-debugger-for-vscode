# Development notes: Agentic Debugger for Java (VS Code)

[Local commands](local-commands.md) · [Bridge protocol](bridge-protocol.md) · [Handoff](handoff.md) · [Status](../STATUS.md) · [Extension README](../extension/README.md)

Delivery **1a** (30 Nov 2026). Plan: project doc `claude/vscode-extension-development-plan.md` (delivery 1, split into
1a and 1b).

## Repository

A repository of its own: **agentic-debugger-for-vscode**. The Eclipse repository (agentic-debugger-for-eclipse) is
only read and copied from, **never changed** from here (Ayan, 30 Nov 2026).

| Folder | What | Origin |
|---|---|---|
| `report/` | Event model, Agent Activity page (`activity-app.js` / `.css`), HTML report | Copy of the Eclipse repo's `report` (main, commit ee5a8f4, 30 Nov), plus `ActivityApp.liveModel` |
| `mcp-server/` | The MCP server the agent starts | Copy of the Eclipse repo's `mcp-server` (same commit), plus `IdeProfile`, `AGENTDEBUG_TOKEN_DIR`, `AGENTDEBUG_LIVE_FORMAT=model`, `AGENTDEBUG_PRODUCT` |
| `extension/` | The VS Code extension (TypeScript) | New |
| `extension/skill/references/` | Debugging strategies of the skill | Copy of the Eclipse skill's references (same commit) |
| `docs/`, `STATUS.md` | This repository's docs and tracking | New |

The copied Java keeps its package names (`org.learningfromexperience.eclipse.agentdebug.mcp`) to stay easy to
compare with the Eclipse original. Improvements made in the Eclipse repo later are copied over by hand when wanted;
nothing is shared at build time.

## How it works

```
Agent (Claude Code)  --MCP stdio-->  mcp-server.jar (this repo)  --bridge 127.0.0.1:8766-->  VS Code extension
                                                                                              |-- vscode.debug API + DAP
                                                                                              v
                                                                             Microsoft's Java debugger
```

The agent starts the MCP server through `~/.vscode-agentdebug/start-mcp-server.cmd`. The launcher sets
`AGENTDEBUG_IDE`, `AGENTDEBUG_TOKEN_DIR`, `AGENTDEBUG_LIVE_FORMAT=model` and the other settings in
[bridge-protocol.md](bridge-protocol.md). At start the MCP server asks `GET_CAPABILITIES` and offers only the
tools VS Code supports, with "VS Code" in their texts. Tools, investigation tracking, the report and the live-view
model stay in the Java code; the extension carries out the bridge commands.

| File | What |
|---|---|
| `extension/src/bridge/protocol.ts, catalog.ts, dispatcher.ts, server.ts` | Wire format, lanes and deadlines (ADR-006), socket server with token |
| `extension/src/debug/investigations.ts` | Ownership, leases, cleanup paths (port of Eclipse's `DebugInvestigationPolicy`) |
| `extension/src/debug/sessions.ts` | Java debug sessions and what their debugger reported (debug adapter tracker: stops, output, end) |
| `extension/src/debug/breakpoints.ts` | Agent vs. user breakpoints; agent ones remembered in the workspace state for cleanup path 4 |
| `extension/src/debug/operations.ts` | The bridge commands (replies with Eclipse's field names) |
| `extension/src/debug/javaNames.ts, javaWorkspace.ts` | Class names ↔ source files, modules, main classes |
| `extension/src/live/activityPanel.ts`, `extension/media/host.js` | Agent Activity webview with `activity-app.js` / `.css` from `report` |
| `extension/src/setup/*` | Java search, launcher, `claude mcp` registration, skill, Set Up / Remove Setup / Check Setup |
| `extension/skill/` | `vscode-debugger` skill |
| `extension/scripts/copy-assets.mjs` | Puts the MCP server jar and the live page from this repo's Maven build into the extension |

## Rules it follows

- Only stable, documented VS Code APIs (`engines.vscode` ^1.101.0); no proposed APIs.
- Debugger access only through `vscode.debug` and standard DAP requests (`threads`, `stackTrace`, `scopes`,
  `variables`, `evaluate`, `continue`, `next`, `stepIn`, `stepOut`, `pause`, `exceptionInfo`); the tracker only
  listens and never throws.
- Never writes VS Code settings or `launch.json` (programs start with an inline launch configuration); never changes
  or removes the user's breakpoints. Outside VS Code it writes only on **Set Up** (after showing what), and **Remove
  Setup** takes it back.
- Runs only in trusted folders; bridge on 127.0.0.1 with a user-only token file; no telemetry.
- Eclipse can run at the same time: different port (8765 / 8766), token folder (`~/.eclipse-agentdebug` /
  `~/.vscode-agentdebug`) and MCP server name (`eclipse-debugger` / `vscode-debugger`).

## Manual try-out (what you should see)

1. Run local-commands 1a. VS Code opens the demo project.
2. Wait until the Java status (status bar) shows the project is loaded. The status bar shows **Agentic Debugger**
   (not "not connected").
3. Command Palette → **Agentic Debugger: Set Up** → the dialog lists 3 items → **Set Up** → "Agentic Debugger is set
   up". Then **Agentic Debugger: Check Setup** → "set up properly".
4. Terminal in the demo folder → `claude` → `/mcp` shows `vscode-debugger` connected. Paste a demo prompt (from the
   demo-apps repo's `prompts/`, or: *"The total for order 1001 is wrong. Debug it with the VS Code debugger."*).
5. Expect: **Agent Activity** opens beside the editor and fills step by step; VS Code's Run and Debug view shows the
   session "Agentic Debugger - <project> - <Main>"; the program stops at the agent's breakpoint (the editor shows
   the line).
6. At the end: the agent's breakpoints are gone (Breakpoints view), the session has ended, your own breakpoints are
   still there, and `debug-reports\<Main>-….html` exists in the project folder. **Open Report** in Agent Activity
   opens it in the browser.
7. Optional: start another investigation and press **Terminate** in Agent Activity → confirm → the program ends, the
   agent's breakpoints go, Claude's next call says "stopped by the user".

## Not in 1a (next: 1b)

Exception breakpoints, JUnit, restart, step filters, launch.json configurations (`start_debug_session`), several VS
Code windows at once (the second window shows "not connected"), Copilot setup and custom agent, remote development.

## Not checked by the author (trial needed)

Written without VS Code, a Java debugger or a Windows machine at hand: nothing was compiled or run before delivery.
Expect a first fix round. Most likely places: TypeScript type errors in `npm run package`, the Java debugger's
frame labels and scope names (`operations.ts frameInfo/locals`), the moment the session object appears after
`startDebugging`, `installExtensions` in `.vscode-test.mjs`, and starting `claude` from VS Code on Windows.
