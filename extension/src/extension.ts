// Agentic Debugger for Java (VS Code). Starts the bridge the MCP server talks to, keeps track of Java debug sessions
// and breakpoints, shows Agent Activity, and offers Set Up / Check Setup. Activation never blocks VS Code: the bridge
// starts in the background, and a problem is said once (status bar, log), never thrown.

import * as vscode from 'vscode';
import { Dispatcher } from './bridge/dispatcher';
import { BridgeServer } from './bridge/server';
import { BreakpointService } from './debug/breakpoints';
import { Operations } from './debug/operations';
import { SessionRegistry } from './debug/sessions';
import { ActivityPanel } from './live/activityPanel';
import { setupFolder } from './setup/launcher';
import { SetupManager } from './setup/setup';

let bridge: BridgeServer | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const log = vscode.window.createOutputChannel('Agentic Debugger', { log: true });
  context.subscriptions.push(log);
  const config = () => vscode.workspace.getConfiguration('agenticDebugger');
  // AGENTDEBUG_VSCODE_PORT: only for the tests inside VS Code, so they never take the port of the user's own window.
  const testPort = Number(process.env.AGENTDEBUG_VSCODE_PORT);
  const port = Number.isInteger(testPort) && testPort > 0 ? testPort : config().get<number>('bridgePort', 8766);
  const version = String(context.extension.packageJSON?.version ?? '');

  const sessions = new SessionRegistry((line) => log.warn(line));
  const breakpoints = new BreakpointService(context.workspaceState, (line) => log.info(line));
  const operations = new Operations(sessions, breakpoints,
    { leaseMillis: () => Math.max(1, config().get<number>('investigationLeaseMinutes', 10)) * 60_000 },
    (line) => log.info(line), version);
  const panel = new ActivityPanel(context.extensionUri, {
    terminate: () => operations.stopAll(),
    openOnStart: () => config().get<boolean>('liveView.openOnStart', true),
  }, (line) => log.info(line));
  const dispatcher = new Dispatcher((command) => operations.execute(command), (line) => log.debug(line));
  let problem: string | undefined;
  bridge = new BridgeServer({
    port,
    tokenDirectory: setupFolder(),
    dispatch: (command) => dispatcher.dispatch(command),
    activityModel: (encoded) => panel.accept(encoded),
    log: (line) => log.info(line),
  });
  const server = bridge;

  const status = vscode.window.createStatusBarItem('agenticDebugger.status', vscode.StatusBarAlignment.Left, 0);
  status.name = 'Agentic Debugger';
  status.command = 'agenticDebugger.checkSetUp';
  const showStatus = () => {
    if (server.running) {
      status.text = '$(debug-alt) Agentic Debugger';
      status.tooltip = `Agentic Debugger: ready for agents (bridge on 127.0.0.1:${port}). Click to check the setup.`;
      status.backgroundColor = undefined;
    } else {
      status.text = '$(debug-alt) Agentic Debugger: not connected';
      status.tooltip = `Agentic Debugger: ${problem ?? 'bridge not running'}. Click to check the setup.`;
      status.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    }
    status.show();
  };

  const setup = new SetupManager({
    extensionPath: context.extensionPath,
    port: () => port,
    bridgeState: () => ({ running: server.running, problem }),
    log,
  });

  context.subscriptions.push(
    sessions, operations, panel, status,
    { dispose: () => dispatcher.dispose() },
    vscode.commands.registerCommand('agenticDebugger.setUp', () => setup.setUp()),
    vscode.commands.registerCommand('agenticDebugger.removeSetUp', () => setup.removeSetUp()),
    vscode.commands.registerCommand('agenticDebugger.checkSetUp', () => setup.showCheck()),
    vscode.commands.registerCommand('agenticDebugger.showActivity', () => panel.show()),
    vscode.commands.registerCommand('agenticDebugger.openReport', async () => {
      const said = await panel.openReport();
      if (said !== 'Opening the report') void vscode.window.showInformationMessage(`Agentic Debugger: ${said}`);
    }),
    vscode.commands.registerCommand('agenticDebugger.terminate', () => panel.terminate()),
    vscode.commands.registerCommand('agenticDebugger.showLog', () => log.show()),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('agenticDebugger.bridgePort')) {
        void vscode.window.showInformationMessage(
          'Agentic Debugger: the new port is used after a window reload. Run Set Up again so the agents use it too.',
          'Reload Window').then((a) => {
          if (a === 'Reload Window') void vscode.commands.executeCommand('workbench.action.reloadWindow');
        });
      }
    }),
  );

  // In the background: the bridge, then the launcher refresh, then leftovers of an earlier session (path 4).
  server.start().then(
    () => {
      problem = undefined;
      showStatus();
      log.info(`Agentic Debugger ${version}: bridge on 127.0.0.1:${port}`);
    },
    (failure: NodeJS.ErrnoException) => {
      problem = failure?.code === 'EADDRINUSE'
        ? `port ${port} is in use (another VS Code window with the Agentic Debugger, or another program). Agents `
          + 'debug in the window that has the port'
        : `bridge could not start: ${failure?.message ?? String(failure)}`;
      log.warn(problem);
      showStatus();
    },
  );
  void setup.refresh();
  const leftovers = setTimeout(() => {
    breakpoints.removeLeftovers().catch((failure) => log.warn(`Leftover cleanup failed: ${String(failure)}`));
  }, 5_000);
  context.subscriptions.push({ dispose: () => clearTimeout(leftovers) });
  showStatus();
}

export async function deactivate(): Promise<void> {
  await bridge?.close();
  bridge = undefined;
}
