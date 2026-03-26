import path from 'node:path';

const HIDDEN_PATTERNS = [
  /\.env$/i,
  /\.env\./i,
  /credentials/i,
  /\.pem$/i,
  /\.key$/i,
  /\.secret$/i,
];

const READ_ONLY_PATTERNS = [
  /^server\.jar$/i,
  /^forge.*\.jar$/i,
  /^neoforge.*\.jar$/i,
];

/**
 * Resolve um caminho relativo dentro do diretório do servidor,
 * garantindo que não escape da raiz permitida.
 */
export function resolveSafePath(serverDir: string, requestedPath: string): string {
  // Bloquear null bytes (tentativa de bypass)
  if (requestedPath.includes('\0')) {
    throw createPathError('Caminho contém caracteres inválidos');
  }

  // Normalizar o diretório raiz
  const normalizedRoot = path.normalize(serverDir);

  // Resolver o caminho solicitado em relação à raiz
  const resolved = path.resolve(normalizedRoot, requestedPath);
  const normalizedResolved = path.normalize(resolved);

  // Verificar se o caminho resolvido está dentro da raiz
  // Precisa ser igual à raiz ou começar com raiz + separador
  if (
    normalizedResolved !== normalizedRoot &&
    !normalizedResolved.startsWith(normalizedRoot + path.sep)
  ) {
    throw createPathError('Acesso negado: caminho fora do diretório do servidor');
  }

  return normalizedResolved;
}

/**
 * Verifica se um arquivo deve ser oculto no file browser.
 */
export function isHidden(fileName: string): boolean {
  return HIDDEN_PATTERNS.some((pattern) => pattern.test(fileName));
}

/**
 * Verifica se um arquivo é read-only (não deveria ser editável).
 */
export function isReadOnly(fileName: string): boolean {
  return READ_ONLY_PATTERNS.some((pattern) => pattern.test(fileName));
}

/**
 * Extrai o caminho relativo dentro do serverDir.
 */
export function toRelativePath(serverDir: string, absolutePath: string): string {
  return path.relative(serverDir, absolutePath).replace(/\\/g, '/');
}

function createPathError(message: string): Error & { statusCode: number } {
  return Object.assign(new Error(message), { statusCode: 403 });
}
