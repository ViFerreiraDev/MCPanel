import type { FastifyInstance } from 'fastify';
import { getDatabase } from '../database.js';
import { verifyAuth } from './auth.js';

export function getSetting(key: string, defaultValue: string): string {
  const db = getDatabase();
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
  return row?.value ?? defaultValue;
}

export function setSetting(key: string, value: string): void {
  const db = getDatabase();
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
}

export async function settingsPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.addHook('onRequest', verifyAuth);

  fastify.get('/api/settings', async () => {
    const db = getDatabase();
    const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string }>;
    const settings: Record<string, string> = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }
    // Defaults
    if (!('autoStart' in settings)) settings.autoStart = 'true';
    return settings;
  });

  fastify.put('/api/settings', async (request) => {
    const body = request.body as Record<string, string>;
    for (const [key, value] of Object.entries(body)) {
      setSetting(key, String(value));
    }
    return { ok: true };
  });
}
