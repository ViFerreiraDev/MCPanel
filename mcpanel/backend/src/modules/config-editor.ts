import type { FastifyInstance } from 'fastify';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { verifyAuth } from './auth.js';
import { processManager } from './process-manager.js';
import { parseProperties, serializeProperties } from '../utils/properties-parser.js';
import type { ConfigField } from '../types/index.js';

// Importar schemas
import serverPropertiesSchema from './schemas/server-properties.json' with { type: 'json' };

// Allowlist de arquivos de configuração editáveis
const CONFIG_FILES: Record<string, {
  filename: string;
  format: 'properties' | 'json';
  schema: ConfigField[] | null;
  description: string;
}> = {
  'server.properties': {
    filename: 'server.properties',
    format: 'properties',
    schema: serverPropertiesSchema as ConfigField[],
    description: 'Configuração principal do servidor',
  },
  'ops.json': {
    filename: 'ops.json',
    format: 'json',
    schema: null,
    description: 'Lista de operadores',
  },
  'whitelist.json': {
    filename: 'whitelist.json',
    format: 'json',
    schema: null,
    description: 'Whitelist de jogadores',
  },
  'banned-players.json': {
    filename: 'banned-players.json',
    format: 'json',
    schema: null,
    description: 'Jogadores banidos',
  },
  'banned-ips.json': {
    filename: 'banned-ips.json',
    format: 'json',
    schema: null,
    description: 'IPs banidos',
  },
  'eula.txt': {
    filename: 'eula.txt',
    format: 'properties',
    schema: [{
      key: 'eula',
      label: 'Aceitar EULA',
      description: 'Você precisa aceitar o EULA da Mojang para rodar o servidor.',
      type: 'boolean',
      default: false,
      requiresRestart: true,
    }],
    description: 'Aceite do EULA da Mojang',
  },
};

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function configEditorPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.addHook('onRequest', verifyAuth);

  // Listar configs disponíveis
  fastify.get('/api/config/list', async () => {
    const available: Array<{ file: string; description: string; exists: boolean }> = [];

    for (const [key, cfg] of Object.entries(CONFIG_FILES)) {
      const filePath = path.join(config.serverDir, cfg.filename);
      const exists = await fileExists(filePath);
      available.push({ file: key, description: cfg.description, exists });
    }

    return available;
  });

  // Ler config com schema + valores atuais
  fastify.get<{
    Params: { file: string };
  }>('/api/config/:file', async (request, reply) => {
    const fileName = request.params.file;
    const cfg = CONFIG_FILES[fileName];

    if (!cfg) {
      reply.status(404);
      return { error: true, message: 'Arquivo de configuração não encontrado' };
    }

    const filePath = path.join(config.serverDir, cfg.filename);

    if (!(await fileExists(filePath))) {
      return { values: {}, schema: cfg.schema ?? [], format: cfg.format };
    }

    const content = await fs.readFile(filePath, 'utf-8');

    if (cfg.format === 'properties') {
      const values = parseProperties(content);
      return { values, schema: cfg.schema ?? [], format: cfg.format };
    }

    // JSON
    try {
      const values = JSON.parse(content);
      return { values, schema: cfg.schema ?? [], format: cfg.format };
    } catch {
      reply.status(500);
      return { error: true, message: 'Erro ao parsear JSON' };
    }
  });

  // Salvar config
  fastify.put<{
    Params: { file: string };
    Body: { values: Record<string, unknown>; restart?: boolean };
  }>('/api/config/:file', async (request, reply) => {
    const fileName = request.params.file;
    const cfg = CONFIG_FILES[fileName];

    if (!cfg) {
      reply.status(404);
      return { error: true, message: 'Arquivo de configuração não encontrado' };
    }

    const filePath = path.join(config.serverDir, cfg.filename);
    const { values, restart } = request.body;

    if (cfg.format === 'properties') {
      // Ler conteúdo original para preservar comentários
      let originalContent = '';
      if (await fileExists(filePath)) {
        originalContent = await fs.readFile(filePath, 'utf-8');
      }

      const stringValues: Record<string, string> = {};
      for (const [key, val] of Object.entries(values)) {
        stringValues[key] = String(val);
      }

      const newContent = serializeProperties(stringValues, originalContent);
      await fs.writeFile(filePath, newContent, 'utf-8');
    } else {
      // JSON
      await fs.writeFile(filePath, JSON.stringify(values, null, 2) + '\n', 'utf-8');
    }

    // Restart se solicitado
    if (restart && processManager.status === 'running') {
      // Aviso aos jogadores
      try {
        processManager.sendCommand('say Servidor reiniciando para aplicar configurações em 10 segundos...');
      } catch {
        // Ignorar se não conseguir enviar
      }

      // Aguardar 10s antes de reiniciar
      setTimeout(async () => {
        try {
          await processManager.restart();
        } catch (err) {
          console.error('Erro ao reiniciar após salvar config:', err);
        }
      }, 10_000);

      return { success: true, message: 'Configuração salva. Servidor reiniciando em 10 segundos...' };
    }

    return { success: true, message: 'Configuração salva' };
  });

  // Retorna apenas o schema
  fastify.get<{
    Params: { file: string };
  }>('/api/config/:file/schema', async (request, reply) => {
    const fileName = request.params.file;
    const cfg = CONFIG_FILES[fileName];

    if (!cfg) {
      reply.status(404);
      return { error: true, message: 'Arquivo de configuração não encontrado' };
    }

    return { schema: cfg.schema ?? [], format: cfg.format };
  });
}
