import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import { verifyWsToken } from './auth.js';
import { getAllMetrics } from './metrics-collector.js';
import { config } from '../config.js';

const connectedClients = new Set<WebSocket>();
let broadcastInterval: ReturnType<typeof setInterval> | null = null;

function startBroadcast(): void {
  if (broadcastInterval) return;

  broadcastInterval = setInterval(async () => {
    if (connectedClients.size === 0) return;

    try {
      const metrics = await getAllMetrics();
      const message = JSON.stringify({ type: 'metrics', data: metrics });

      for (const client of connectedClients) {
        if (client.readyState === client.OPEN) {
          client.send(message);
        }
      }
    } catch (err) {
      console.error('Erro ao coletar métricas:', err);
    }
  }, config.metricsIntervalMs);
}

function stopBroadcast(): void {
  if (broadcastInterval) {
    clearInterval(broadcastInterval);
    broadcastInterval = null;
  }
}

export async function metricsWsPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.get('/ws/metrics', { websocket: true }, (socket, request) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token || !verifyWsToken(fastify, token)) {
      socket.send(JSON.stringify({ type: 'error', data: 'Não autorizado' }));
      socket.close(4001, 'Unauthorized');
      return;
    }

    connectedClients.add(socket);
    startBroadcast();

    // Enviar métricas imediatamente na conexão
    getAllMetrics().then((metrics) => {
      if (socket.readyState === socket.OPEN) {
        socket.send(JSON.stringify({ type: 'metrics', data: metrics }));
      }
    }).catch(() => {});

    socket.on('close', () => {
      connectedClients.delete(socket);
      if (connectedClients.size === 0) {
        stopBroadcast();
      }
    });
  });
}
