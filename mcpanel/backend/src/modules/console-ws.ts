import type { FastifyInstance } from 'fastify';
import type { WebSocket, RawData } from 'ws';
import { processManager } from './process-manager.js';
import { verifyWsToken } from './auth.js';

interface IncomingMessage {
  type: 'command' | 'action';
  data: string;
}

function sendJson(socket: WebSocket, data: unknown): void {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(data));
  }
}

export async function consoleWsPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.get('/ws/console', { websocket: true }, (socket, request) => {
    // Autenticação via query string
    const url = new URL(request.url, `http://${request.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token || !verifyWsToken(fastify, token)) {
      sendJson(socket, { type: 'error', data: 'Não autorizado' });
      socket.close(4001, 'Unauthorized');
      return;
    }

    // Enviar buffer de logs existente
    sendJson(socket, {
      type: 'buffer',
      data: processManager.getLogBuffer(),
    });

    // Enviar status atual
    sendJson(socket, {
      type: 'status',
      data: processManager.getStatus(),
    });

    // Listeners para eventos do ProcessManager
    const onLog = (event: { line: string; timestamp: string }) => {
      sendJson(socket, {
        type: 'log',
        data: event.line,
        timestamp: event.timestamp,
      });
    };

    const onStatus = (event: { status: string }) => {
      sendJson(socket, {
        type: 'status',
        data: processManager.getStatus(),
      });
    };

    const onPlayer = (event: { action: string; name: string }) => {
      sendJson(socket, {
        type: 'players',
        data: {
          action: event.action,
          name: event.name,
          players: processManager.getPlayers(),
        },
      });
    };

    processManager.on('log', onLog);
    processManager.on('status', onStatus);
    processManager.on('player', onPlayer);

    // Receber mensagens do cliente
    socket.on('message', (raw: RawData) => {
      try {
        const message: IncomingMessage = JSON.parse(raw.toString());

        switch (message.type) {
          case 'command':
            if (typeof message.data === 'string' && message.data.trim()) {
              processManager.sendCommand(message.data.trim());
            }
            break;

          case 'action':
            handleAction(message.data);
            break;
        }
      } catch {
        sendJson(socket, { type: 'error', data: 'Mensagem inválida' });
      }
    });

    // Limpar listeners ao desconectar
    socket.on('close', () => {
      processManager.off('log', onLog);
      processManager.off('status', onStatus);
      processManager.off('player', onPlayer);
    });
  });
}

async function handleAction(action: string): Promise<void> {
  try {
    switch (action) {
      case 'start':
        processManager.start();
        break;
      case 'stop':
        await processManager.stop();
        break;
      case 'restart':
        await processManager.restart();
        break;
    }
  } catch (err) {
    // Erros são logados pelo processManager e aparecem nos logs
    console.error(`Erro na ação ${action}:`, err);
  }
}
