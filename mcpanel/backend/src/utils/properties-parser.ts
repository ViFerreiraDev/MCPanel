/**
 * Parser e serializer de arquivos .properties (formato key=value).
 * Preserva comentários e ordem original das chaves ao serializar.
 */

export function parseProperties(content: string): Record<string, string> {
  const result: Record<string, string> = {};

  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();

    // Ignorar linhas vazias e comentários
    if (!line || line.startsWith('#') || line.startsWith('!')) {
      continue;
    }

    // Encontrar o primeiro separador (= ou :)
    const sepIndex = findSeparator(line);
    if (sepIndex === -1) continue;

    const key = line.substring(0, sepIndex).trim();
    const value = line.substring(sepIndex + 1).trim();
    result[key] = value;
  }

  return result;
}

export function serializeProperties(
  data: Record<string, string>,
  originalContent: string,
): string {
  const lines = originalContent.split('\n');
  const updatedKeys = new Set<string>();
  const result: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();

    // Preservar linhas vazias e comentários
    if (!line || line.startsWith('#') || line.startsWith('!')) {
      result.push(rawLine);
      continue;
    }

    const sepIndex = findSeparator(line);
    if (sepIndex === -1) {
      result.push(rawLine);
      continue;
    }

    const key = line.substring(0, sepIndex).trim();

    if (key in data) {
      result.push(`${key}=${data[key]}`);
      updatedKeys.add(key);
    } else {
      // Chave removida — preservar mesmo assim para não perder dados
      result.push(rawLine);
    }
  }

  // Adicionar chaves novas que não existiam no arquivo original
  for (const [key, value] of Object.entries(data)) {
    if (!updatedKeys.has(key)) {
      result.push(`${key}=${value}`);
    }
  }

  return result.join('\n');
}

/**
 * Encontra o índice do primeiro separador (= ou :) fora de escaping.
 */
function findSeparator(line: string): number {
  for (let i = 0; i < line.length; i++) {
    if (i > 0 && line[i - 1] === '\\') continue;
    if (line[i] === '=' || line[i] === ':') return i;
  }
  return -1;
}
