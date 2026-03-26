import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { config } from './config.js';

let db: Database.Database;

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

export function initDatabase(): Database.Database {
  // Garantir que o diretório data/ existe
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.mkdirSync(config.backupDir, { recursive: true });

  const dbPath = path.join(config.dataDir, 'mcpanel.db');
  db = new Database(dbPath);

  // Configurações de performance
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Criar tabelas
  db.exec(`
    CREATE TABLE IF NOT EXISTS backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      type TEXT NOT NULL CHECK (type IN ('manual', 'scheduled', 'pre-restart'))
    );

    CREATE TABLE IF NOT EXISTS backup_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      cron_expression TEXT NOT NULL DEFAULT '0 */6 * * *',
      max_backups INTEGER NOT NULL DEFAULT 10,
      enabled INTEGER NOT NULL DEFAULT 0,
      backup_before_restart INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Inserir config padrão de backup se não existir
  const existing = db.prepare('SELECT id FROM backup_config WHERE id = 1').get();
  if (!existing) {
    db.prepare(
      'INSERT INTO backup_config (id, cron_expression, max_backups, enabled, backup_before_restart) VALUES (1, ?, ?, ?, ?)'
    ).run('0 */6 * * *', 10, 0, 1);
  }

  // Default: auto-start habilitado
  const autoStartExists = db.prepare("SELECT key FROM settings WHERE key = 'autoStart'").get();
  if (!autoStartExists) {
    db.prepare("INSERT INTO settings (key, value) VALUES ('autoStart', 'true')").run();
  }

  return db;
}
