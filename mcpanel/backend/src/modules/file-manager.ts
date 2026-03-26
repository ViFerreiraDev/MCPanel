import type { FastifyInstance } from 'fastify';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import archiver from 'archiver';
import { config } from '../config.js';
import { verifyAuth } from './auth.js';
import { resolveSafePath, isHidden, isReadOnly, toRelativePath } from '../utils/safe-path.js';
import type { FileEntry } from '../types/index.js';

const MAX_TEXT_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_SEARCH_RESULTS = 100;

export async function fileManagerPlugin(fastify: FastifyInstance): Promise<void> {
  fastify.addHook('onRequest', verifyAuth);

  // Listar arquivos de um diretório
  fastify.get<{
    Querystring: { path?: string };
  }>('/api/files/list', async (request) => {
    const requestedPath = (request.query.path || '.').replace(/\\/g, '/');
    const safePath = resolveSafePath(config.serverDir, requestedPath);

    const entries = await fs.readdir(safePath, { withFileTypes: true });

    const files: FileEntry[] = [];
    for (const entry of entries) {
      if (isHidden(entry.name)) continue;

      const fullPath = path.join(safePath, entry.name);
      try {
        const stat = await fs.stat(fullPath);
        files.push({
          name: entry.name,
          path: toRelativePath(config.serverDir, fullPath),
          isDirectory: entry.isDirectory(),
          size: stat.size,
          modifiedAt: stat.mtime.toISOString(),
        });
      } catch {
        // Ignorar arquivos inacessíveis
      }
    }

    // Ordenar: diretórios primeiro, depois alfabeticamente
    files.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return files;
  });

  // Ler conteúdo de arquivo texto
  fastify.get<{
    Querystring: { path: string };
  }>('/api/files/read', async (request, reply) => {
    const requestedPath = request.query.path;
    if (!requestedPath) {
      reply.status(400);
      return { error: true, message: 'Parâmetro path é obrigatório' };
    }

    const safePath = resolveSafePath(config.serverDir, requestedPath);
    const stat = await fs.stat(safePath);

    if (stat.isDirectory()) {
      reply.status(400);
      return { error: true, message: 'Caminho aponta para um diretório' };
    }

    if (stat.size > MAX_TEXT_FILE_SIZE) {
      reply.status(400);
      return { error: true, message: `Arquivo muito grande (max ${MAX_TEXT_FILE_SIZE / 1024 / 1024}MB)` };
    }

    const content = await fs.readFile(safePath, 'utf-8');
    return {
      content,
      path: toRelativePath(config.serverDir, safePath),
      size: stat.size,
    };
  });

  // Salvar conteúdo de arquivo texto
  fastify.put<{
    Body: { path: string; content: string };
  }>('/api/files/write', async (request, reply) => {
    const { path: filePath, content } = request.body;
    const safePath = resolveSafePath(config.serverDir, filePath);
    const fileName = path.basename(safePath);

    if (isReadOnly(fileName)) {
      reply.status(403);
      return { error: true, message: `Arquivo ${fileName} é protegido (read-only)` };
    }

    await fs.writeFile(safePath, content, 'utf-8');
    return { success: true };
  });

  // Upload de arquivo (multipart)
  fastify.post<{
    Querystring: { path?: string };
  }>('/api/files/upload', async (request, reply) => {
    const destDir = request.query.path || '.';
    const safeDirPath = resolveSafePath(config.serverDir, destDir);

    const data = await request.file();
    if (!data) {
      reply.status(400);
      return { error: true, message: 'Nenhum arquivo enviado' };
    }

    const destPath = path.join(safeDirPath, data.filename);
    // Validar que o destino está dentro da raiz
    resolveSafePath(config.serverDir, path.relative(config.serverDir, destPath));

    const chunks: Buffer[] = [];
    for await (const chunk of data.file) {
      chunks.push(chunk as Buffer);
    }
    await fs.writeFile(destPath, Buffer.concat(chunks));

    return {
      success: true,
      path: toRelativePath(config.serverDir, destPath),
    };
  });

  // Download de arquivo ou pasta (zip)
  fastify.get<{
    Querystring: { path: string };
  }>('/api/files/download', async (request, reply) => {
    const requestedPath = request.query.path;
    if (!requestedPath) {
      reply.status(400);
      return { error: true, message: 'Parâmetro path é obrigatório' };
    }

    const safePath = resolveSafePath(config.serverDir, requestedPath);
    const stat = await fs.stat(safePath);

    if (stat.isDirectory()) {
      // Criar zip da pasta
      const dirName = path.basename(safePath);
      reply.header('Content-Type', 'application/zip');
      reply.header('Content-Disposition', `attachment; filename="${dirName}.zip"`);

      const archive = archiver('zip', { zlib: { level: 6 } });
      archive.directory(safePath, dirName);
      archive.finalize();

      return reply.send(archive);
    }

    // Arquivo individual
    const fileName = path.basename(safePath);
    reply.header('Content-Type', 'application/octet-stream');
    reply.header('Content-Disposition', `attachment; filename="${fileName}"`);
    reply.header('Content-Length', stat.size);

    return reply.send(createReadStream(safePath));
  });

  // Criar diretório
  fastify.post<{
    Body: { path: string };
  }>('/api/files/mkdir', async (request) => {
    const safePath = resolveSafePath(config.serverDir, request.body.path);
    await fs.mkdir(safePath, { recursive: true });
    return { success: true };
  });

  // Renomear arquivo/pasta
  fastify.post<{
    Body: { oldPath: string; newPath: string };
  }>('/api/files/rename', async (request, reply) => {
    const safeOld = resolveSafePath(config.serverDir, request.body.oldPath);
    const safeNew = resolveSafePath(config.serverDir, request.body.newPath);

    const oldName = path.basename(safeOld);
    if (isReadOnly(oldName)) {
      reply.status(403);
      return { error: true, message: `Arquivo ${oldName} é protegido` };
    }

    await fs.rename(safeOld, safeNew);
    return { success: true };
  });

  // Deletar arquivo/pasta
  fastify.delete<{
    Body: { path: string };
  }>('/api/files/delete', async (request, reply) => {
    const safePath = resolveSafePath(config.serverDir, request.body.path);
    const fileName = path.basename(safePath);

    if (isReadOnly(fileName)) {
      reply.status(403);
      return { error: true, message: `Arquivo ${fileName} é protegido` };
    }

    await fs.rm(safePath, { recursive: true });
    return { success: true };
  });

  // Busca por nome de arquivo
  fastify.get<{
    Querystring: { q: string; path?: string };
  }>('/api/files/search', async (request, reply) => {
    const query = request.query.q;
    if (!query) {
      reply.status(400);
      return { error: true, message: 'Parâmetro q é obrigatório' };
    }

    const basePath = request.query.path || '.';
    const safePath = resolveSafePath(config.serverDir, basePath);
    const results: FileEntry[] = [];
    const lowerQuery = query.toLowerCase();

    await searchDir(safePath, lowerQuery, results);
    return results;
  });
}

async function searchDir(
  dir: string,
  query: string,
  results: FileEntry[],
): Promise<void> {
  if (results.length >= MAX_SEARCH_RESULTS) return;

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      if (results.length >= MAX_SEARCH_RESULTS) return;
      if (isHidden(entry.name)) continue;

      const fullPath = path.join(dir, entry.name);

      if (entry.name.toLowerCase().includes(query)) {
        try {
          const stat = await fs.stat(fullPath);
          results.push({
            name: entry.name,
            path: toRelativePath(config.serverDir, fullPath),
            isDirectory: entry.isDirectory(),
            size: stat.size,
            modifiedAt: stat.mtime.toISOString(),
          });
        } catch {
          // Ignorar
        }
      }

      if (entry.isDirectory()) {
        await searchDir(fullPath, query, results);
      }
    }
  } catch {
    // Ignorar diretórios inacessíveis
  }
}
