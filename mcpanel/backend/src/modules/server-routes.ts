import type { FastifyInstance } from 'fastify';
import { processManager } from './process-manager.js';
import { verifyAuth } from './auth.js';

export async function serverRoutesPlugin(fastify: FastifyInstance): Promise<void> {
  // Todas as rotas precisam de autenticação
  fastify.addHook('onRequest', verifyAuth);

  fastify.get('/api/server/status', async () => {
    return processManager.getStatus();
  });

  fastify.post('/api/server/start', async (_request, reply) => {
    try {
      processManager.start();
      return { success: true, message: 'Servidor iniciando...' };
    } catch (err) {
      reply.status(400);
      return { error: true, message: (err as Error).message };
    }
  });

  fastify.post('/api/server/stop', async (_request, reply) => {
    try {
      await processManager.stop();
      return { success: true, message: 'Servidor parado' };
    } catch (err) {
      reply.status(400);
      return { error: true, message: (err as Error).message };
    }
  });

  fastify.post('/api/server/restart', async (_request, reply) => {
    try {
      await processManager.restart();
      return { success: true, message: 'Servidor reiniciando...' };
    } catch (err) {
      reply.status(400);
      return { error: true, message: (err as Error).message };
    }
  });
}
