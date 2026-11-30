# Agentic Debugger for Java

**Preview.** Lets AI agents such as **Claude Code** debug Java in VS Code's real debugger: they set breakpoints,
start your program, stop, read the actual values and find the first place where a value goes wrong, instead of
guessing from the source. You watch every step in **Agent Activity** and get an HTML report at the end.

The same product exists for Eclipse ([Agentic Debugger for Eclipse](https://github.com/j2eeexpert2015/agentic-debugger-for-eclipse));
both use the same kind of MCP server, tools, safety rules and report.

## What you need

- VS Code 1.101 or later, with the **Extension Pack for Java**
- **Java 21 or later** (runs the MCP server)
- **Claude Code** command line (`claude`)

## Get started

1. Install the extension (preview: **Extensions > ... > Install from VSIX...**).
2. Run **Agentic Debugger: Set Up** from the Command Palette. It shows what it writes, then registers the
   `vscode-debugger` MCP server with Claude Code and installs its skill.
3. Open your Java project, open a terminal, run `claude` and describe a bug.

**Agentic Debugger: Check Setup** shows whether everything is in place (also: click *Agentic Debugger* in the status
bar).

## What the agent can and cannot do

| Can | Cannot (this preview) |
|---|---|
| Start a main class (Java, Spring Boot) in VS Code's debugger | JUnit tests, exception breakpoints |
| Line, conditional breakpoints and tracepoints (logpoints) | Remote attach, hot code replace, watchpoints |
| Wait for a stop, read threads, frames, variables, nested values | Several VS Code windows at once (the first window has the bridge) |
| Step, resume, pause, evaluate expressions | Remote development (WSL, SSH, containers) |
| Clean up only what it created | Copilot setup (comes in the next preview) |

## Safety

- The agent's breakpoints and program are its own: they are removed and ended when the investigation finishes, when
  the agent goes away, after 10 minutes without a call (setting `agenticDebugger.investigationLeaseMinutes`), or when
  you press **Terminate**. **Your breakpoints and programs are never changed.**
- The extension writes outside VS Code only when you run **Set Up**; it never changes VS Code settings or
  `launch.json`.
- The bridge between the MCP server and VS Code listens on `127.0.0.1` only and needs a random token that only your
  user can read.
- Nothing leaves your machine. No telemetry.
- The extension runs only in trusted folders: it starts the project's code.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `agenticDebugger.bridgePort` | 8766 | Local port of the bridge (Eclipse uses 8765) |
| `agenticDebugger.javaHome` | empty | Java 21+ for the MCP server |
| `agenticDebugger.liveView.openOnStart` | true | Open Agent Activity when an investigation starts |
| `agenticDebugger.investigationLeaseMinutes` | 10 | Idle time before an abandoned investigation is cleaned up |

## Commands

Set Up · Remove Setup · Check Setup · Show Agent Activity · Open Report · Terminate Investigation · Show Log
(all under *Agentic Debugger*).
