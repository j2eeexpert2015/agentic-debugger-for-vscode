// Every Java debug session in this window and what its debugger reported: stops, continues, output, its end.
// The information comes from a debug adapter tracker, which sees each message between VS Code and Microsoft's Java
// debugger whoever started the session (the agent, the user, another extension). The tracker only listens: it never
// sends anything, and it never throws (a failure here must never disturb debugging).

import * as vscode from 'vscode';
import { OutputWindow } from './outputWindow';

export const DEBUG_TYPE = 'java';
/** Marks the launch configurations the agent started, so their sessions can be recognised. */
export const MARKER = '__agenticDebuggerLaunch';

export interface Stop {
  threadId: number;
  /** DAP reason: breakpoint, exception, step, pause, entry, ... */
  reason: string;
  hitBreakpointIds: number[];
  at: number;
}

export interface WaitOutcome {
  stop?: Stop;
  terminated: boolean;
}

export class JavaSession {
  terminated = false;
  readonly startedAt = Date.now();
  /** Stops not yet reported by wait_for_stop, oldest first. */
  private readonly pending: Stop[] = [];
  private readonly waiters = new Set<() => void>();
  private readonly suspendedThreads = new Set<number>();
  private allSuspended = false;
  readonly stdout = new OutputWindow();
  readonly stderr = new OutputWindow();
  readonly console = new OutputWindow();

  constructor(readonly session: vscode.DebugSession) {}

  get name(): string {
    return this.session.name;
  }

  /** The marker value of a launch started by the agent, else undefined. */
  get marker(): string | undefined {
    const value = (this.session.configuration as Record<string, unknown>)[MARKER];
    return typeof value === 'string' ? value : undefined;
  }

  isSuspended(threadId?: number): boolean {
    if (this.terminated) return false;
    if (threadId === undefined) return this.allSuspended || this.suspendedThreads.size > 0;
    return this.allSuspended || this.suspendedThreads.has(threadId);
  }

  /** A message the debugger sent to VS Code. */
  fromDebugger(message: DapMessage): void {
    if (message.type !== 'event') return;
    const body = (message.body ?? {}) as Record<string, unknown>;
    switch (message.event) {
      case 'stopped': {
        const threadId = typeof body.threadId === 'number' ? body.threadId : -1;
        if (body.allThreadsStopped === true) this.allSuspended = true;
        if (threadId >= 0) this.suspendedThreads.add(threadId);
        const ids = Array.isArray(body.hitBreakpointIds) ? (body.hitBreakpointIds as number[]) : [];
        this.pending.push({ threadId, reason: String(body.reason ?? 'unknown'), hitBreakpointIds: ids, at: Date.now() });
        this.wake();
        break;
      }
      case 'continued':
        this.resumed(typeof body.threadId === 'number' ? body.threadId : undefined, body.allThreadsContinued !== false);
        break;
      case 'output': {
        const text = typeof body.output === 'string' ? body.output : '';
        const category = String(body.category ?? 'console');
        if (category === 'stdout') this.stdout.append(text);
        else if (category === 'stderr') this.stderr.append(text);
        else if (category !== 'telemetry') this.console.append(text);
        break;
      }
      case 'process':
        if (typeof body.systemProcessId === 'number') this.pid = body.systemProcessId;
        break;
      case 'terminated':
      case 'exited':
        this.end();
        break;
      default:
        break;
    }
  }

  /** The debugged JVM's process ID, when the debugger reported it (used only as the last cleanup step). */
  pid: number | undefined;

  /** A request VS Code sends to the debugger (also the agent's own requests). */
  toDebugger(message: DapMessage): void {
    if (message.type !== 'request') return;
    const args = (message.arguments ?? {}) as Record<string, unknown>;
    const threadId = typeof args.threadId === 'number' ? args.threadId : undefined;
    switch (message.command) {
      case 'continue':
      case 'reverseContinue':
        this.resumed(threadId, args.singleThread !== true);
        break;
      case 'next':
      case 'stepIn':
      case 'stepOut':
      case 'stepBack':
      case 'goto':
        this.resumed(threadId, false);
        break;
      case 'disconnect':
      case 'terminate':
        break;
      default:
        break;
    }
  }

  private resumed(threadId: number | undefined, all: boolean): void {
    if (all || threadId === undefined) {
      this.allSuspended = false;
      this.suspendedThreads.clear();
      this.pending.length = 0;
      return;
    }
    this.suspendedThreads.delete(threadId);
    for (let i = this.pending.length - 1; i >= 0; i--) if (this.pending[i].threadId === threadId) this.pending.splice(i, 1);
  }

  end(): void {
    if (this.terminated) return;
    this.terminated = true;
    this.allSuspended = false;
    this.suspendedThreads.clear();
    this.wake();
  }

  /**
   * The next stop not reported yet, waiting up to timeoutMillis for one. Each stop is reported once, including one
   * that happened just before the call. TERMINATED when the session ended without another stop.
   */
  async waitForStop(timeoutMillis: number): Promise<WaitOutcome> {
    const deadline = Date.now() + timeoutMillis;
    for (;;) {
      const stop = this.pending.shift();
      if (stop) return { stop, terminated: false };
      if (this.terminated) return { terminated: true };
      const left = deadline - Date.now();
      if (left <= 0) return { terminated: false };
      await new Promise<void>((resolve) => {
        const timer = setTimeout(done, left);
        const waiters = this.waiters;
        function done(): void {
          clearTimeout(timer);
          waiters.delete(done);
          resolve();
        }
        waiters.add(done);
      });
    }
  }

  private wake(): void {
    for (const waiter of [...this.waiters]) waiter();
  }
}

export interface DapMessage {
  type?: string;
  event?: string;
  command?: string;
  body?: unknown;
  arguments?: unknown;
}

/** Keeps the sessions of the last hour; ended ones stay for a while so a late wait still gets TERMINATED. */
const KEEP_ENDED_MILLIS = 60 * 60 * 1000;

export class SessionRegistry implements vscode.DebugAdapterTrackerFactory, vscode.Disposable {
  private readonly sessions = new Map<string, JavaSession>();
  private readonly expected = new Map<string, (session: JavaSession) => void>();
  private readonly listeners: Array<(session: JavaSession) => void> = [];
  private readonly disposables: vscode.Disposable[] = [];

  constructor(private readonly log: (line: string) => void) {
    this.disposables.push(
      vscode.debug.registerDebugAdapterTrackerFactory(DEBUG_TYPE, this),
      vscode.debug.onDidStartDebugSession((s) => this.safely(() => this.started(s))),
      vscode.debug.onDidTerminateDebugSession((s) => this.safely(() => this.sessions.get(s.id)?.end())),
    );
  }

  createDebugAdapterTracker(session: vscode.DebugSession): vscode.DebugAdapterTracker {
    const record = this.ensure(session);
    return {
      onDidSendMessage: (m: DapMessage) => this.safely(() => record.fromDebugger(m)),
      onWillReceiveMessage: (m: DapMessage) => this.safely(() => record.toDebugger(m)),
      onExit: () => this.safely(() => record.end()),
      onError: () => undefined,
    };
  }

  private started(session: vscode.DebugSession): void {
    if (session.type !== DEBUG_TYPE) return;
    const record = this.ensure(session);
    const marker = record.marker;
    if (marker) {
      const resolve = this.expected.get(marker);
      this.expected.delete(marker);
      resolve?.(record);
    }
    for (const listener of this.listeners) this.safely(() => listener(record));
  }

  private ensure(session: vscode.DebugSession): JavaSession {
    let record = this.sessions.get(session.id);
    if (!record) {
      record = new JavaSession(session);
      this.sessions.set(session.id, record);
      this.prune();
    }
    return record;
  }

  private prune(): void {
    const now = Date.now();
    for (const [id, record] of this.sessions) {
      if (record.terminated && now - record.startedAt > KEEP_ENDED_MILLIS) this.sessions.delete(id);
    }
  }

  /** Resolves with the session of a launch that carries this marker, once it has started. */
  expect(marker: string, timeoutMillis: number): Promise<JavaSession | undefined> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.expected.delete(marker);
        resolve(undefined);
      }, timeoutMillis);
      this.expected.set(marker, (session) => {
        clearTimeout(timer);
        resolve(session);
      });
    });
  }

  cancelExpectation(marker: string): void {
    this.expected.delete(marker);
  }

  onStarted(listener: (session: JavaSession) => void): void {
    this.listeners.push(listener);
  }

  /** The running session with this name (the newest), else the newest ended one when allowed. */
  byName(name: string, includeEnded: boolean): JavaSession | undefined {
    let active: JavaSession | undefined;
    let ended: JavaSession | undefined;
    for (const record of this.sessions.values()) {
      if (record.name !== name) continue;
      if (!record.terminated) {
        if (!active || record.startedAt >= active.startedAt) active = record;
      } else if (!ended || record.startedAt >= ended.startedAt) {
        ended = record;
      }
    }
    return active ?? (includeEnded ? ended : undefined);
  }

  all(): JavaSession[] {
    return [...this.sessions.values()].sort((a, b) => a.startedAt - b.startedAt);
  }

  private safely(action: () => void): void {
    try {
      action();
    } catch (failure) {
      this.log(`Session tracking error (ignored): ${String(failure)}`);
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }
}
