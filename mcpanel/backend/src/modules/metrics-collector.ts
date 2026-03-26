import si from 'systeminformation';
import { Rcon } from 'rcon-client';
import { config } from '../config.js';
import { processManager } from './process-manager.js';
import type { SystemMetrics, ProcessMetrics, PlayerInfo } from '../types/index.js';

// Cache para evitar chamadas excessivas ao systeminformation
let cachedSystem: { data: SystemMetrics; timestamp: number } | null = null;
const CACHE_TTL_MS = 2000;

// RCON connection
let rconClient: Rcon | null = null;
let rconConnecting = false;

async function connectRcon(): Promise<Rcon | null> {
  if (rconClient) return rconClient;
  if (rconConnecting) return null;
  if (!config.rconPassword) return null;

  rconConnecting = true;
  try {
    const client = new Rcon({
      host: '127.0.0.1',
      port: config.rconPort,
      password: config.rconPassword,
    });
    await client.connect();
    rconClient = client;

    client.on('end', () => {
      rconClient = null;
    });

    return client;
  } catch {
    rconClient = null;
    return null;
  } finally {
    rconConnecting = false;
  }
}

export function disconnectRcon(): void {
  if (rconClient) {
    rconClient.end().catch(() => {});
    rconClient = null;
  }
}

// Reconectar/desconectar RCON baseado no status do servidor
processManager.on('status', ({ status }) => {
  if (status === 'running') {
    // Delay para dar tempo do RCON iniciar
    setTimeout(() => connectRcon(), 5000);
  } else if (status === 'stopped') {
    disconnectRcon();
  }
});

export async function getSystemMetrics(): Promise<SystemMetrics> {
  const now = Date.now();
  if (cachedSystem && now - cachedSystem.timestamp < CACHE_TTL_MS) {
    return cachedSystem.data;
  }

  const [cpu, mem, disk] = await Promise.all([
    si.currentLoad(),
    si.mem(),
    si.fsSize(),
  ]);

  // Pegar a partição principal (maior)
  const mainDisk = disk.sort((a, b) => b.size - a.size)[0];

  const data: SystemMetrics = {
    cpu: Math.round(cpu.currentLoad * 10) / 10,
    ramUsed: Math.round(mem.used / 1024 / 1024 / 1024 * 10) / 10,
    ramTotal: Math.round(mem.total / 1024 / 1024 / 1024 * 10) / 10,
    diskUsed: mainDisk ? Math.round(mainDisk.used / 1024 / 1024 / 1024 * 10) / 10 : 0,
    diskTotal: mainDisk ? Math.round(mainDisk.size / 1024 / 1024 / 1024 * 10) / 10 : 0,
  };

  cachedSystem = { data, timestamp: now };
  return data;
}

export async function getProcessMetrics(): Promise<ProcessMetrics> {
  const info = processManager.getStatus();

  if (!info.pid) {
    return { pid: null, cpuPercent: 0, ramMb: 0, uptimeSeconds: 0 };
  }

  try {
    const processes = await si.processes();
    const proc = processes.list.find((p) => p.pid === info.pid);

    return {
      pid: info.pid,
      cpuPercent: proc ? Math.round(proc.cpu * 10) / 10 : 0,
      ramMb: proc ? Math.round(proc.memRss / 1024) : 0,
      uptimeSeconds: info.uptimeSeconds,
    };
  } catch {
    return {
      pid: info.pid,
      cpuPercent: 0,
      ramMb: 0,
      uptimeSeconds: info.uptimeSeconds,
    };
  }
}

export async function getPlayers(): Promise<PlayerInfo[]> {
  // Tentar RCON primeiro
  const rcon = await connectRcon();
  if (rcon) {
    try {
      const response = await rcon.send('list');
      // Formato: "There are X of a max of Y players online: Player1, Player2"
      const match = response.match(/:\s*(.+)$/);
      if (match && match[1].trim()) {
        return match[1]
          .split(',')
          .map((name) => name.trim())
          .filter(Boolean)
          .map((name) => ({ name }));
      }
      return [];
    } catch {
      // Fallback para tracking por logs
    }
  }

  // Fallback: usar a lista do ProcessManager (baseada em parsing de logs)
  return processManager.getPlayers().map((name) => ({ name }));
}

export async function getTps(): Promise<number> {
  const rcon = await connectRcon();
  if (!rcon) return -1;

  try {
    const response = await rcon.send('forge tps');
    // Formato varia, mas geralmente: "Dim X: Mean tick time: X.XX ms. Mean TPS: XX.XX"
    // Pegar o TPS do overworld ou overall
    const match = response.match(/Mean TPS:\s*([\d.]+)/);
    if (match) {
      return Math.round(parseFloat(match[1]) * 10) / 10;
    }

    // Tentar formato alternativo para servidores vanilla/paper
    const altMatch = response.match(/TPS.*?([\d.]+)/i);
    if (altMatch) {
      return Math.round(parseFloat(altMatch[1]) * 10) / 10;
    }

    return -1;
  } catch {
    return -1;
  }
}

export interface AllMetrics {
  system: SystemMetrics;
  process: ProcessMetrics;
  players: PlayerInfo[];
  tps: number;
}

export async function getAllMetrics(): Promise<AllMetrics> {
  const [system, process, players, tps] = await Promise.all([
    getSystemMetrics(),
    getProcessMetrics(),
    getPlayers(),
    getTps(),
  ]);

  return { system, process, players, tps };
}
