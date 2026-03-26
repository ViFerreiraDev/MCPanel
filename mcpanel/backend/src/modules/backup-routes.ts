import type { FastifyInstance } from 'fastify';
import { verifyAuth } from './auth.js';
import {
  createBackup,
  restoreBackup,
  deleteBackup,
  listBackups,
  getBackupConfig,
  updateBackupConfig,
} from './backup-manager.js';
import type { BackupConfig } from '../types/index.js';

export async function backupRoutesPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.addHook('onRequest', verifyAuth);

  // Listar backups
  fastify.get('/api/backups/list', async () => {
    return listBackups();
  });

  // Criar backup manual
  fastify.post('/api/backups/create', async (_request, reply) => {
    try {
      const backup = await createBackup('manual');
      return backup;
    } catch (err) {
      reply.status(400);
      return { error: true, message: (err as Error).message };
    }
  });

  // Restaurar backup
  fastify.post<{
    Params: { id: string };
  }>('/api/backups/restore/:id', async (request, reply) => {
    const id = parseInt(request.params.id, 10);
    if (isNaN(id)) {
      reply.status(400);
      return { error: true, message: 'ID inválido' };
    }

    try {
      await restoreBackup(id);
      return { success: true, message: 'Backup restaurado com sucesso' };
    } catch (err) {
      reply.status(400);
      return { error: true, message: (err as Error).message };
    }
  });

  // Deletar backup
  fastify.delete<{
    Params: { id: string };
  }>('/api/backups/:id', async (request, reply) => {
    const id = parseInt(request.params.id, 10);
    if (isNaN(id)) {
      reply.status(400);
      return { error: true, message: 'ID inválido' };
    }

    try {
      await deleteBackup(id);
      return { success: true };
    } catch (err) {
      reply.status(400);
      return { error: true, message: (err as Error).message };
    }
  });

  // Obter config de agendamento
  fastify.get('/api/backups/config', async () => {
    return getBackupConfig();
  });

  // Atualizar config de agendamento
  fastify.put<{
    Body: BackupConfig;
  }>('/api/backups/config', async (request) => {
    updateBackupConfig(request.body);
    return { success: true, message: 'Configuração de backup atualizada' };
  });
}
