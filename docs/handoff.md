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

- **Delivery 1a** (`vscode-1a-2.zip`, 30 Nov): repository set up; bridge, debug operations, investigations and
  cleanup, Agent Activity, Set Up / Check Setup for Claude Code. **Not compiled or run by the author**; waiting for
  Ayan's first build and try-out.
- Next: fix round(s) from Ayan's results, then **1b**: exception breakpoints, JUnit, several windows, Copilot.
- Plan and architecture: project docs `claude/vscode-extension-development-plan.md` and
  `claude/multi-ide-multi-agent-architecture.md`.
