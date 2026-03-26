import { spawn, ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import { EventEmitter } from 'node:events';
import { config } from '../config.js';
import { parseLogLine } from '../utils/log-parser.js';
import type { ServerStatus, ServerInfo } from '../types/index.js';

// Fases de boot do NeoForge (ordem de aparição nos logs)
const BOOT_PHASES: Array<{ regex: RegExp; percent: number; label: string }> = [
  { regex: /ModLauncher running/, percent: 5, label: 'ModLauncher' },
  { regex: /ModernFix reached bootstrap/, percent: 15, label: 'Bootstrap' },
  { regex: /Vanilla bootstrap took/, percent: 25, label: 'Vanilla bootstrap' },
  { regex: /NeoForge mod loading/, percent: 30, label: 'Carregando mods' },
  { regex: /Create \d+\.\d+\.\d+ initializing/, percent: 50, label: 'Construindo mods' },
  { regex: /Modern Industrialization.*setup done/, percent: 60, label: 'Setup dos mods' },
  { regex: /Starting minecraft server version/, percent: 75, label: 'Iniciando servidor' },
  { regex: /Preparing level/, percent: 85, label: 'Preparando mundo' },
  { regex: /Preparing start region/, percent: 90, label: 'Preparando spawn' },
  { regex: /Done \(\d+[\.,]\d+s\)!/, percent: 100, label: 'Pronto' },
];

export class ProcessManager extends EventEmitter {
  private process: ChildProcess | null = null;
  private _status: ServerStatus = 'stopped';
  private logBuffer: string[] = [];
  private startTime: number | null = null;
  private players: Set<string> = new Set();
  private stopTimeout: ReturnType<typeof setTimeout> | null = null;
  private _startProgress: { percent: number; label: string } = { percent: 0, label: '' };

  get status(): ServerStatus {
    return this._status;
  }

  private setStatus(status: ServerStatus): void {
    this._status = status;
    this.emit('status', { status });
  }

  start(): void {
    if (this._status !== 'stopped') {
      throw new Error(`Não é possível iniciar: servidor está ${this._status}`);
    }

    this.setStatus('starting');
    this.players.clear();
    this._startProgress = { percent: 0, label: 'Iniciando JVM' };

    this.process = spawn(config.javaPath, config.javaArgs, {
      cwd: config.serverDir,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    this.startTime = Date.now();

    const rlStdout = createInterface({ input: this.process.stdout! });
    const rlStderr = createInterface({ input: this.process.stderr! });

    rlStdout.on('line', (line) => this.handleLogLine(line));
    rlStderr.on('line', (line) => this.handleLogLine(`[STDERR] ${line}`));

    this.process.on('error', (err) => {
      this.appendLog(`[MCPanel] Erro ao iniciar processo: ${err.message}`);
      this.setStatus('stopped');
      this.cleanup();
    });

    this.process.on('close', (code) => {
      this.appendLog(`[MCPanel] Processo encerrado com código ${code}`);
      this.setStatus('stopped');
      this.cleanup();
    });

    this.appendLog('[MCPanel] Iniciando servidor...');
  }

  stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this._status !== 'running' && this._status !== 'starting') {
        reject(new Error(`Não é possível parar: servidor está ${this._status}`));
        return;
      }

      this.setStatus('stopping');
      this.appendLog('[MCPanel] Parando servidor...');

      // Enviar comando stop via stdin
      this.writeToStdin('stop');

      // Timeout de 30s para shutdown graceful
      this.stopTimeout = setTimeout(() => {
        if (this.process && !this.process.killed) {
          this.appendLog('[MCPanel] Timeout de 30s atingido, forçando encerramento...');
          this.process.kill();
        }
      }, 30_000);

      // Resolver quando o processo encerrar
      const onClose = () => {
        if (this.stopTimeout) {
          clearTimeout(this.stopTimeout);
          this.stopTimeout = null;
        }
        resolve();
      };

      if (this.process) {
        this.process.once('close', onClose);
      } else {
        resolve();
      }
    });
  }

  async restart(): Promise<void> {
    this.emit('pre-restart');

    if (this._status === 'running' || this._status === 'starting') {
      await this.stop();
    }

    // Pequena pausa antes de reiniciar
    await new Promise((resolve) => setTimeout(resolve, 1000));
    this.start();
  }

  sendCommand(command: string): void {
    if (this._status !== 'running') {
      throw new Error('Servidor não está rodando');
    }
    this.writeToStdin(command);
  }

  getStatus(): ServerInfo & { startProgress?: { percent: number; label: string } } {
    const uptimeSeconds = this.startTime && this._status !== 'stopped'
      ? Math.floor((Date.now() - this.startTime) / 1000)
      : 0;

    return {
      status: this._status,
      pid: this.process?.pid ?? null,
      uptimeSeconds,
      playerCount: this.players.size,
      players: Array.from(this.players),
      ...(this._status === 'starting' && { startProgress: this._startProgress }),
    };
  }

  getLogBuffer(): string[] {
    return [...this.logBuffer];
  }

  getPlayers(): string[] {
    return Array.from(this.players);
  }

  private writeToStdin(text: string): void {
    if (this.process?.stdin?.writable) {
      this.process.stdin.write(text + '\n');
    }
  }

  private handleLogLine(line: string): void {
    const trimmed = line.trimEnd();
    if (!trimmed) return;

    this.appendLog(trimmed);

    // Detectar progresso de boot
    if (this._status === 'starting') {
      for (const phase of BOOT_PHASES) {
        if (phase.percent > this._startProgress.percent && phase.regex.test(trimmed)) {
          this._startProgress = { percent: phase.percent, label: phase.label };
          this.emit('status', { status: this._status });
          break;
        }
      }
    }

    const event = parseLogLine(trimmed);

    switch (event.type) {
      case 'server_started':
        this._startProgress = { percent: 100, label: 'Pronto' };
        this.setStatus('running');
        break;
      case 'server_stopping':
        if (this._status !== 'stopping') {
          this.setStatus('stopping');
        }
        break;
      case 'player_join':
        if (event.data) {
          this.players.add(event.data);
          this.emit('player', { action: 'join', name: event.data });
        }
        break;
      case 'player_leave':
        if (event.data) {
          this.players.delete(event.data);
          this.emit('player', { action: 'leave', name: event.data });
        }
        break;
    }
  }

  private appendLog(line: string): void {
    this.logBuffer.push(line);
    if (this.logBuffer.length > config.maxLogBuffer) {
      this.logBuffer.shift();
    }
    this.emit('log', { line, timestamp: new Date().toISOString() });
  }

  private cleanup(): void {
    if (this.stopTimeout) {
      clearTimeout(this.stopTimeout);
      this.stopTimeout = null;
    }
    this.process = null;
    this.startTime = null;
  }
}

export const processManager = new ProcessManager();
