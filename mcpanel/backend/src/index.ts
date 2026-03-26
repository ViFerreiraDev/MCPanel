import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import websocket from '@fastify/websocket';
import multipart from '@fastify/multipart';
import { config } from './config.js';
import { initDatabase } from './database.js';
import { authPlugin } from './modules/auth.js';
import { consoleWsPlugin } from './modules/console-ws.js';
import { serverRoutesPlugin } from './modules/server-routes.js';
import { metricsRoutesPlugin } from './modules/metrics-routes.js';
import { metricsWsPlugin } from './modules/metrics-ws.js';
import { fileManagerPlugin } from './modules/file-manager.js';
import { configEditorPlugin } from './modules/config-editor.js';
import { backupRoutesPlugin } from './modules/backup-routes.js';
import { scheduleBackups, setupPreRestartBackup } from './modules/backup-manager.js';
import { processManager } from './modules/process-manager.js';
import { settingsPlugin, getSetting } from './modules/settings.js';

const fastify = Fastify({
  logger: true,
});

async function main() {
  // Inicializar banco de dados
  initDatabase();

  // Plugins core
  await fastify.register(cors, {
    origin: true,
  });

  await fastify.register(jwt, {
    secret: config.jwtSecret,
  });

  await fastify.register(websocket);
  await fastify.register(multipart, { limits: { fileSize: 500 * 1024 * 1024 } });

  // Health check
  fastify.get('/api/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // Módulos
  await fastify.register(authPlugin);
  await fastify.register(consoleWsPlugin);
  await fastify.register(serverRoutesPlugin);
  await fastify.register(metricsRoutesPlugin);
  await fastify.register(metricsWsPlugin);
  await fastify.register(fileManagerPlugin);
  await fastify.register(configEditorPlugin);
  await fastify.register(backupRoutesPlugin);
  await fastify.register(settingsPlugin);

  // Inicializar backup schedule e hook de pre-restart
  scheduleBackups();
  setupPreRestartBackup();

  // Error handler global
  fastify.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    fastify.log.error(error);
    const statusCode = error.statusCode ?? 500;
    reply.status(statusCode).send({
      error: true,
      message: error.message,
      statusCode,
    });
  });

  // Iniciar servidor
  try {
    await fastify.listen({ port: config.port, host: config.host });
    console.log(`MCPanel backend rodando em http://${config.host}:${config.port}`);

    // Auto-start do servidor Minecraft (lê do banco de dados)
    const autoStart = getSetting('autoStart', 'true');
    if (autoStart === 'true') {
      console.log('[MCPanel] Auto-start habilitado, iniciando servidor Minecraft...');
      try {
        processManager.start();
      } catch (err) {
        console.error('[MCPanel] Erro no auto-start:', err);
      }
    }
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();
