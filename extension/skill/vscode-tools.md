# vscode-debugger tools (preview 1a)

The tools of the `vscode-debugger` MCP server in VS Code. The server offers only the tools VS Code supports; the
tool names are the same as in the Eclipse version.

| Need | Tool | Notes |
|---|---|---|
| Is VS Code connected? | `eclipse_ping` | Name kept for compatibility; answers `PONG` from VS Code |
| Main classes | `list_java_applications` | `project` and `mainType` for `start_java_application` |
| Start or end an investigation | `begin_debug_investigation`, `finish_debug_investigation` | `finish` cleans up only what the investigation created |
| Breakpoints | `set_breakpoint`, `set_conditional_breakpoint`, `set_tracepoint`, `remove_breakpoint`, `list_breakpoints` | `typeName` is the fully qualified class name; existing breakpoints are never changed |
| Start the program | `start_java_application` | In VS Code's Java debugger, with an inline launch configuration; `launchName` in the reply |
| Wait for a stop | `wait_for_stop` | Reason, thread, top frames, locals in one call |
| Look around | `get_debug_status`, `get_debug_threads`, `get_stack_frames`, `get_frame_variables`, `expand_frame_variable` | Read-only |
| Run code | `evaluate_expression` | Runs in the program; `allowSideEffects=true` |
| Move | `control_debug_session` | `RESUME`, `PAUSE`, `STEP_INTO`, `STEP_OVER`, `STEP_RETURN`, `STOP` (own sessions only) |
| Program output | `get_process_output` | `stdout`, `stderr`; `console` holds debugger and tracepoint messages |
| Show the place | `show_debug_location` | Opens the source at the current line |
| Report | `get_investigation_report` | Only if the finish reply has no `reportFile` |

Not available in this preview: `set_exception_breakpoint`, `list_junit_tests`, `start_junit_test`, `get_junit_results`,
`restart_debug_session`, `configure_step_filters`, `list_run_configurations`, `start_debug_session`.
