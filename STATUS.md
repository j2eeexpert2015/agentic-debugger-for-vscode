# Status and tracking

[README](README.md) · [Handoff](docs/handoff.md) · [Local commands](docs/local-commands.md) · [Development notes](docs/development.md)

The single list of open and finished work for the VS Code extension. Status words, not icons.

## Open

| ID | Priority | Item | Status | Done when | Notes |
|---|---|---|---|---|---|
| VS-1A | P1 | **Delivery 1a:** repository, bridge (same protocol, lanes, deadlines as Eclipse), Java debug operations on `vscode.debug` + DAP, ownership and the four cleanup paths, Agent Activity webview, Set Up / Remove Setup / Check Setup for Claude Code, walkthrough, CI | Delivered `vscode-1a-2.zip` (30 Nov), on `main`. **Try-out 30 Nov:** builds and tests pass, Set Up works, 26 tools, scenario 4 reached "app started, 2 breakpoints"; breakpoint hit and report not yet seen | Ayan: 2a, 2b, 1a and the manual try-out in [development.md](docs/development.md) with Claude Code, 2c | Copied from the Eclipse repo (main, ee5a8f4): `report`, `mcp-server`, skill references. Additions in the copy: `IdeProfile` + `GET_CAPABILITIES`, `AGENTDEBUG_TOKEN_DIR`, `AGENTDEBUG_LIVE_FORMAT=model`, `AGENTDEBUG_PRODUCT`, `ActivityApp.liveModel` |
| VS-1A3 | P1 | **Fix round 1a-3** from the first try-out: (1) slow launch at "Resolving main class / launch configuration": add `projectName`, show a resolving step; (2) Agent Activity labels say Eclipse/JDT; (3) button text "Terminate"; (4) `try-out.cmd` finds VS Code without `code` on the PATH; (5) copied `SessionReportTest` writes to a temp folder | Not started | Scenario 4 starts quickly, labels say VS Code, scenarios 1-4 run to a report | Details in [handoff.md](docs/handoff.md) section 3 |
| VS-1B | P1 | **Delivery 1b:** exception breakpoints, JUnit (start, results back to the agent), several VS Code windows (endpoint files), Copilot (MCP provider, custom agent, "only in the Agentic Debugger agent" option, skill) | Not started | Plan delivery 2 items working for Claude Code and Copilot | After VS-1A works |
| VS-REL | P2 | **First release:** test groups complete, GitHub pre-release with the `.vsix`, then VS Code Marketplace and Open VSX as pre-release | Not started | Plan deliveries 3 and 4 | Version scheme to be confirmed by Ayan |
| VS-SYNC | P3 | **Keep the copied Java in step with Eclipse when wanted:** compare `report` / `mcp-server` with the Eclipse repo and copy over chosen improvements by hand | Not started | A short note per sync in this table | The Eclipse repo is never changed from here |

## Done

| Item | Date | Evidence |
|---|---|---|
| — | | |
