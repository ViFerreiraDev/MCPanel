// === Server Status ===

export type ServerStatus = 'stopped' | 'starting' | 'running' | 'stopping';

// === WebSocket Protocol ===

export interface WsMessage {
  type: 'log' | 'status' | 'command' | 'action' | 'error' | 'buffer' | 'players';
  data: unknown;
  timestamp?: string;
}

// === Metrics ===

export interface SystemMetrics {
  cpu: number;
  ramUsed: number;
  ramTotal: number;
  diskUsed: number;
  diskTotal: number;
}

export interface ProcessMetrics {
  pid: number | null;
  cpuPercent: number;
  ramMb: number;
  uptimeSeconds: number;
}

export interface JvmMetrics {
  heapUsedMb: number;
  heapMaxMb: number;
  heapPercent: number;
  gcCount: number;
  gcTimeMs: number;
}

export interface PlayerInfo {
  name: string;
}

// === Server Info ===

export interface ServerInfo {
  status: ServerStatus;
  pid: number | null;
  uptimeSeconds: number;
  playerCount: number;
  players: string[];
}

// === File Manager ===

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modifiedAt: string;
}

// === Backups ===

export interface BackupEntry {
  id: number;
  filename: string;
  sizeMb: number;
  createdAt: string;
  type: 'manual' | 'scheduled' | 'pre-restart';
}

export interface BackupConfig {
  cronExpression: string;
  maxBackups: number;
  enabled: boolean;
  backupBeforeRestart: boolean;
}

// === Config Editor ===

export interface ConfigField {
  key: string;
  label: string;
  description: string;
  type: 'number' | 'string' | 'boolean' | 'select';
  default: unknown;
  options?: string[];
  min?: number;
  max?: number;
  requiresRestart: boolean;
}
