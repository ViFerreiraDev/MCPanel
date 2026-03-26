import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import path from 'node:path';
import archiver from 'archiver';
import cron from 'node-cron';
import { config } from '../config.js';
import { getDatabase } from '../database.js';
import { processManager } from './process-manager.js';
import type { BackupEntry, BackupConfig } from '../types/index.js';

let scheduledTask: cron.ScheduledTask | null = null;

function formatDate(date: Date): string {
  return date.toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

/**
 * Aguarda uma mensagem específica nos logs do servidor.
 */
function waitForLogMessage(pattern: RegExp, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      processManager.off('log', listener);
      resolve(false);
    }, timeoutMs);

    const listener = ({ line }: { line: string }) => {
      if (pattern.test(line)) {
        clearTimeout(timeout);
        processManager.off('log', listener);
        resolve(true);
      }
    };

    processManager.on('log', listener);
  });
}

/**
 * Cria um arquivo zip de um diretório.
 */
async function zipDirectory(sourceDir: string, outputPath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const output = createWriteStream(outputPath);
    const archive = archiver('zip', { zlib: { level: 6 } });

    let totalBytes = 0;

    output.on('close', () => {
      totalBytes = archive.pointer();
      resolve(totalBytes);
    });

    archive.on('error', reject);
    archive.pipe(output);

    const dirName = path.basename(sourceDir);
    archive.directory(sourceDir, dirName);
    archive.finalize();
  });
}

/**
 * Cria um backup do mundo do servidor.
 */
export async function createBackup(
  type: 'manual' | 'scheduled' | 'pre-restart',
): Promise<BackupEntry> {
  const db = getDatabase();
  const worldDir = path.join(config.serverDir, 'world');

  // Verificar se a pasta world existe
  try {
    await fs.access(worldDir);
  } catch {
    throw new Error('Pasta "world" não encontrada no diretório do servidor');
  }

  // Se o servidor está rodando, sequência segura de backup
  if (processManager.status === 'running') {
    try {
      processManager.sendCommand('save-off');
      processManager.sendCommand('save-all flush');

      // Aguardar confirmação de save (max 30s)
      await waitForLogMessage(/Saved the game|Save complete/i, 30_000);

      // Pequena pausa para garantir que tudo foi escrito
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } catch {
      // Se falhou, tentar reabilitar save e continuar
      try { processManager.sendCommand('save-on'); } catch { /* ignore */ }
    }
  }

  // Criar o zip
  const filename = `backup_${type}_${formatDate(new Date())}.zip`;
  const outputPath = path.join(config.backupDir, filename);

  // Garantir que o diretório de backup existe
  await fs.mkdir(config.backupDir, { recursive: true });

  let sizeBytes: number;
  try {
    sizeBytes = await zipDirectory(worldDir, outputPath);
  } finally {
    // Reabilitar save se o servidor está rodando
    if (processManager.status === 'running') {
      try {
        processManager.sendCommand('save-on');
      } catch { /* ignore */ }
    }
  }

  // Registrar no banco
  const stmt = db.prepare(
    'INSERT INTO backups (filename, size_bytes, type) VALUES (?, ?, ?)',
  );
  const result = stmt.run(filename, sizeBytes, type);

  // Aplicar política de retenção
  await applyRetentionPolicy();

  return {
    id: result.lastInsertRowid as number,
    filename,
    sizeMb: Math.round(sizeBytes / 1024 / 1024 * 10) / 10,
    createdAt: new Date().toISOString(),
    type,
  };
}

/**
 * Restaura um backup (servidor deve estar parado).
 */
export async function restoreBackup(id: number): Promise<void> {
  if (processManager.status !== 'stopped') {
    throw new Error('O servidor precisa estar parado para restaurar um backup');
  }

  const db = getDatabase();
  const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(id) as {
    filename: string;
  } | undefined;

  if (!backup) {
    throw new Error('Backup não encontrado');
  }

  const backupPath = path.join(config.backupDir, backup.filename);
  const worldDir = path.join(config.serverDir, 'world');

  // Verificar se o backup existe
  await fs.access(backupPath);

  // Renomear world atual como safety net
  try {
    await fs.access(worldDir);
    const safetyName = `world_pre_restore_${formatDate(new Date())}`;
    const safetyPath = path.join(config.serverDir, safetyName);
    await fs.rename(worldDir, safetyPath);
  } catch {
    // world não existe, OK
  }

  // Extrair backup
  // Usar archiver não tem unzip, vamos usar uma abordagem com node:child_process
  // Ou podemos usar a lib 'unzipper'... mas para evitar mais deps, vamos usar o tar/unzip do sistema
  // Na verdade, vamos usar uma abordagem simples: ler o zip e extrair com a API do Node
  const { default: unzipper } = await import('unzipper');
  const readStream = (await import('node:fs')).createReadStream(backupPath);

  await new Promise<void>((resolve, reject) => {
    readStream
      .pipe(unzipper.Extract({ path: config.serverDir }))
      .on('close', resolve)
      .on('error', reject);
  });
}

/**
 * Deleta um backup.
 */
export async function deleteBackup(id: number): Promise<void> {
  const db = getDatabase();
  const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(id) as {
    filename: string;
  } | undefined;

  if (!backup) {
    throw new Error('Backup não encontrado');
  }

  const backupPath = path.join(config.backupDir, backup.filename);

  // Deletar arquivo
  try {
    await fs.unlink(backupPath);
  } catch {
    // Arquivo pode já não existir
  }

  // Deletar registro
  db.prepare('DELETE FROM backups WHERE id = ?').run(id);
}

/**
 * Lista todos os backups.
 */
export function listBackups(): BackupEntry[] {
  const db = getDatabase();
  const rows = db.prepare(
    'SELECT id, filename, size_bytes, created_at, type FROM backups ORDER BY created_at DESC',
  ).all() as Array<{
    id: number;
    filename: string;
    size_bytes: number;
    created_at: string;
    type: 'manual' | 'scheduled' | 'pre-restart';
  }>;

  return rows.map((row) => ({
    id: row.id,
    filename: row.filename,
    sizeMb: Math.round(row.size_bytes / 1024 / 1024 * 10) / 10,
    createdAt: row.created_at,
    type: row.type,
  }));
}

/**
 * Obtém a configuração de backup.
 */
export function getBackupConfig(): BackupConfig {
  const db = getDatabase();
  const row = db.prepare('SELECT * FROM backup_config WHERE id = 1').get() as {
    cron_expression: string;
    max_backups: number;
    enabled: number;
    backup_before_restart: number;
  } | undefined;

  if (!row) {
    return {
      cronExpression: '0 */6 * * *',
      maxBackups: 10,
      enabled: false,
      backupBeforeRestart: true,
    };
  }

  return {
    cronExpression: row.cron_expression,
    maxBackups: row.max_backups,
    enabled: row.enabled === 1,
    backupBeforeRestart: row.backup_before_restart === 1,
  };
}

/**
 * Atualiza a configuração de backup.
 */
export function updateBackupConfig(cfg: BackupConfig): void {
  const db = getDatabase();
  db.prepare(`
    UPDATE backup_config
    SET cron_expression = ?, max_backups = ?, enabled = ?, backup_before_restart = ?
    WHERE id = 1
  `).run(cfg.cronExpression, cfg.maxBackups, cfg.enabled ? 1 : 0, cfg.backupBeforeRestart ? 1 : 0);

  // Reagendar o cron
  scheduleBackups();
}

/**
 * Aplica a política de retenção (deleta os mais antigos).
 */
async function applyRetentionPolicy(): Promise<void> {
  const cfg = getBackupConfig();
  const db = getDatabase();

  const excess = db.prepare(`
    SELECT id, filename FROM backups
    ORDER BY created_at DESC
    LIMIT -1 OFFSET ?
  `).all(cfg.maxBackups) as Array<{ id: number; filename: string }>;

  for (const backup of excess) {
    try {
      await fs.unlink(path.join(config.backupDir, backup.filename));
    } catch { /* ignore */ }
    db.prepare('DELETE FROM backups WHERE id = ?').run(backup.id);
  }
}

/**
 * Inicia/reinicia o agendamento de backups.
 */
export function scheduleBackups(): void {
  // Parar agendamento anterior
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }

  const cfg = getBackupConfig();
  if (!cfg.enabled) return;

  if (!cron.validate(cfg.cronExpression)) {
    console.error(`Expressão cron inválida: ${cfg.cronExpression}`);
    return;
  }

  scheduledTask = cron.schedule(cfg.cronExpression, async () => {
    console.log('[Backup] Executando backup agendado...');
    try {
      const backup = await createBackup('scheduled');
      console.log(`[Backup] Backup agendado criado: ${backup.filename}`);
    } catch (err) {
      console.error('[Backup] Erro no backup agendado:', err);
    }
  });

  console.log(`[Backup] Agendamento ativo: ${cfg.cronExpression}`);
}

/**
 * Hook para backup pré-restart.
 */
export function setupPreRestartBackup(): void {
  processManager.on('pre-restart', async () => {
    const cfg = getBackupConfig();
    if (!cfg.backupBeforeRestart) return;

    console.log('[Backup] Criando backup pré-restart...');
    try {
      const backup = await createBackup('pre-restart');
      console.log(`[Backup] Backup pré-restart criado: ${backup.filename}`);
    } catch (err) {
      console.error('[Backup] Erro no backup pré-restart:', err);
    }
  });
}
