// Set Up, Remove Setup and Check Setup. Nothing outside VS Code is written without the user's explicit Set Up:
// the command lists what it will write and asks first. Check Setup says "set up properly" only when every item is
// fine (Eclipse OPEN-69 rule) and names what to do otherwise.

import { existsSync } from 'node:fs';
import * as vscode from 'vscode';
import { getEntry, isCurrent, failedToConnect, register, unregister } from './claude';
import { findJava } from './java';
import { launcherCurrent, launcherName, removeLauncher, setupFolder, SERVER_NAME, writeLauncher } from './launcher';
import { installSkill, removeSkill, skillCurrent, skillFolder } from './skill';
import { join } from 'node:path';

export interface SetupContext {
  extensionPath: string;
  port(): number;
  bridgeState(): { running: boolean; problem?: string };
  log: vscode.LogOutputChannel;
}

const WINDOWS = process.platform === 'win32';

export class SetupManager {
  constructor(private readonly ctx: SetupContext) {}

  private get bundledJar(): string {
    return join(this.ctx.extensionPath, 'server', 'agentic-debugger-mcp.jar');
  }

  private get bundledSkill(): string {
    return join(this.ctx.extensionPath, 'skill');
  }

  /**
   * At every start, after a Set Up was done: rewrites the launcher if Java, the port or the extension changed, so
   * the agents' entries keep working. Writes nothing when Set Up was never run.
   */
  async refresh(): Promise<void> {
    const folder = setupFolder();
    if (!existsSync(join(folder, launcherName(WINDOWS)))) return;
    const java = await findJava();
    if (!java.found) {
      this.ctx.log.warn('Java 21 or later not found; the launcher was not refreshed. Run Agentic Debugger: Check Setup.');
      return;
    }
    try {
      const result = writeLauncher(folder, this.bundledJar, java.found.path, this.ctx.port(), WINDOWS);
      for (const file of result.written) this.ctx.log.info(`Refreshed ${file}`);
      if (result.jarInUse) this.ctx.log.warn('The MCP server jar is in use by a running agent; the new one is used after the agent restarts.');
    } catch (failure) {
      this.ctx.log.error(`Could not refresh the launcher: ${String(failure)}`);
    }
  }

  async setUp(): Promise<void> {
    const java = await findJava();
    if (!java.found) {
      const action = await vscode.window.showErrorMessage(
        'Agentic Debugger: Java 21 or later is needed to run the MCP server and was not found. Install a JDK 21+, or set '
          + '"agenticDebugger.javaHome".', 'Open Settings', 'Show Log');
      for (const line of java.tried) this.ctx.log.info(`Java: ${line}`);
      if (action === 'Open Settings') void vscode.commands.executeCommand('workbench.action.openSettings', 'agenticDebugger.javaHome');
      if (action === 'Show Log') this.ctx.log.show();
      return;
    }
    const folder = setupFolder();
    const skill = skillFolder();
    const detail = [
      `1. The MCP server and its launcher in ${folder}`,
      `2. Claude Code entry "${SERVER_NAME}" (user level), with "claude mcp add"`,
      `3. The ${SERVER_NAME} skill in ${skill}`,
      '',
      `Java: ${java.found.path} (Java ${java.found.version}). Nothing else is changed; Remove Setup takes it all back.`,
    ].join('\n');
    const choice = await vscode.window.showInformationMessage('Agentic Debugger: Set Up writes these files', { modal: true, detail }, 'Set Up');
    if (choice !== 'Set Up') return;

    const lines: string[] = [];
    let problems = 0;
    let launcher = '';
    try {
      const result = writeLauncher(folder, this.bundledJar, java.found.path, this.ctx.port(), WINDOWS);
      launcher = result.launcher;
      lines.push(`Launcher: ${launcher}`);
      if (result.jarInUse) lines.push('The MCP server jar is in use by a running agent: restart it (exit claude) to use the new version.');
    } catch (failure) {
      void vscode.window.showErrorMessage(`Agentic Debugger: could not write the launcher: ${String(failure)}`);
      return;
    }
    const added = await register(launcher, WINDOWS);
    if (added.missing) {
      problems++;
      lines.push('Claude Code command line not found on the PATH. Install Claude Code, then run Set Up again.');
    } else if (added.code !== 0) {
      problems++;
      lines.push(`Claude Code registration failed: ${added.text}`);
    } else {
      lines.push(`Claude Code: "${SERVER_NAME}" registered (${added.text === 'already registered' ? 'already current' : 'added'})`);
    }
    try {
      installSkill(this.bundledSkill, skill);
      lines.push(`Skill: ${skill}`);
    } catch (failure) {
      problems++;
      lines.push(`Skill not installed: ${String(failure)}`);
    }
    for (const line of lines) this.ctx.log.info(`Set Up: ${line}`);
    const summary = problems === 0
      ? 'Agentic Debugger is set up. In your Java project, open a terminal, run "claude" (restart it if it was running) and describe a bug.'
      : `Agentic Debugger: Set Up finished with ${problems} problem(s): ${lines.filter((l) => /not|fail/i.test(l)).join(' ')}`;
    const show = await (problems === 0 ? vscode.window.showInformationMessage(summary, 'Show Log')
      : vscode.window.showWarningMessage(summary, 'Show Log'));
    if (show === 'Show Log') this.ctx.log.show();
  }

  async removeSetUp(): Promise<void> {
    const choice = await vscode.window.showWarningMessage('Agentic Debugger: remove the setup?', {
      modal: true,
      detail: `Removes the Claude Code entry "${SERVER_NAME}", the skill in ${skillFolder()} and the launcher in ${setupFolder()}.`,
    }, 'Remove');
    if (choice !== 'Remove') return;
    const lines: string[] = [];
    const removed = await unregister();
    lines.push(removed.missing ? 'Claude Code command line not found; its entry was not removed'
      : removed.code === 0 ? `Claude Code entry "${SERVER_NAME}" removed` : `Claude Code entry: ${removed.text}`);
    lines.push(removeSkill(skillFolder()) ? 'Skill removed' : 'No skill of this extension to remove');
    const files = removeLauncher(setupFolder());
    lines.push(files.length > 0 ? `Removed ${files.join(', ')}` : 'No launcher to remove');
    for (const line of lines) this.ctx.log.info(`Remove Setup: ${line}`);
    void vscode.window.showInformationMessage(`Agentic Debugger: ${lines.join('. ')}.`);
  }

  /** Every item that must be right for an agent to debug in this window. */
  async check(): Promise<{ ok: boolean; lines: string[] }> {
    const lines: string[] = [];
    let ok = true;
    const bad = (line: string) => {
      ok = false;
      lines.push(`NOT OK  ${line}`);
    };
    const good = (line: string) => lines.push(`OK      ${line}`);

    const java = await findJava();
    if (java.found) good(`Java ${java.found.version}: ${java.found.path} (${java.found.source})`);
    else bad(`Java 21 or later not found (${java.tried.join('; ') || 'nothing found'})`);

    for (const id of ['redhat.java', 'vscjava.vscode-java-debug']) {
      const extension = vscode.extensions.getExtension(id);
      if (extension) good(`Extension ${id} ${extension.packageJSON?.version ?? ''}`.trim());
      else bad(`Extension ${id} is not installed (install the Extension Pack for Java)`);
    }

    const bridge = this.ctx.bridgeState();
    if (bridge.running) good(`Bridge listening on 127.0.0.1:${this.ctx.port()}`);
    else bad(`Bridge not running: ${bridge.problem ?? 'unknown reason'}`);

    const folder = setupFolder();
    const launcher = join(folder, launcherName(WINDOWS));
    if (!existsSync(launcher)) bad('Not set up yet: run Agentic Debugger: Set Up');
    else if (java.found && !launcherCurrent(folder, java.found.path, this.ctx.port(), WINDOWS)) {
      bad(`Launcher ${launcher} is out of date: run Agentic Debugger: Set Up`);
    } else good(`Launcher ${launcher}`);

    const claude = await getEntry();
    if (claude.result.missing) bad('Claude Code command line not found on the PATH');
    else if (!claude.entry) bad(`Claude Code has no "${SERVER_NAME}" entry: run Agentic Debugger: Set Up`);
    else if (!isCurrent(claude.entry, launcher, WINDOWS)) bad(`Claude Code entry "${SERVER_NAME}" does not start ${launcher}: run Set Up`);
    else if (failedToConnect(claude.entry)) bad(`Claude Code cannot start "${SERVER_NAME}" (${claude.entry.status}); see the log`);
    else good(`Claude Code entry "${SERVER_NAME}"${claude.entry.status ? ` (${claude.entry.status})` : ''}`);

    if (skillCurrent(this.bundledSkill, skillFolder())) good(`Skill ${skillFolder()}`);
    else bad(`Skill missing or out of date in ${skillFolder()}: run Set Up`);

    return { ok, lines };
  }

  async showCheck(): Promise<void> {
    const { ok, lines } = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: 'Agentic Debugger: checking the setup' },
      () => this.check());
    this.ctx.log.info('Check Setup:');
    for (const line of lines) this.ctx.log.info(`  ${line}`);
    const first = lines.find((l) => l.startsWith('NOT OK'));
    const message = ok ? 'Agentic Debugger is set up properly.' : `Agentic Debugger: ${first?.substring(8) ?? 'not set up'}`;
    const action = await (ok ? vscode.window.showInformationMessage(message, 'Show Log')
      : vscode.window.showWarningMessage(message, 'Set Up', 'Show Log'));
    if (action === 'Set Up') await this.setUp();
    if (action === 'Show Log') this.ctx.log.show();
  }
}
