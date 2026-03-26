import type { FastifyInstance } from 'fastify';
import { verifyAuth } from './auth.js';
import {
  getSystemMetrics,
  getProcessMetrics,
  getJvmMetrics,
  getPlayers,
  getTps,
} from './metrics-collector.js';

export async function metricsRoutesPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.addHook('onRequest', verifyAuth);

  fastify.get('/api/metrics/system', async () => {
    return getSystemMetrics();
  });

  fastify.get('/api/metrics/process', async () => {
    return getProcessMetrics();
  });

  fastify.get('/api/metrics/players', async () => {
    return getPlayers();
  });

  fastify.get('/api/metrics/jvm', async () => {
    return getJvmMetrics();
  });

  fastify.get('/api/metrics/tps', async () => {
    const tps = await getTps();
    return { tps };
  });
}
