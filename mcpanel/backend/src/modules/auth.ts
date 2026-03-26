import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { config } from '../config.js';

// Rate limiting simples para login
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutos

function getClientIp(request: FastifyRequest): string {
  const forwarded = request.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') return forwarded.split(',')[0].trim();
  return request.ip;
}

function checkRateLimit(ip: string): void {
  const record = loginAttempts.get(ip);
  if (!record) return;

  if (record.lockedUntil > Date.now()) {
    const remainingSec = Math.ceil((record.lockedUntil - Date.now()) / 1000);
    throw Object.assign(
      new Error(`Muitas tentativas. Tente novamente em ${remainingSec}s.`),
      { statusCode: 429 },
    );
  }

  // Reset se o lock expirou
  if (record.lockedUntil <= Date.now() && record.count >= MAX_ATTEMPTS) {
    loginAttempts.delete(ip);
  }
}

function recordFailedAttempt(ip: string): void {
  const record = loginAttempts.get(ip) ?? { count: 0, lockedUntil: 0 };
  record.count += 1;

  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCK_DURATION_MS;
  }

  loginAttempts.set(ip, record);
}

function recordSuccessfulLogin(ip: string): void {
  loginAttempts.delete(ip);
}

export async function authPlugin(fastify: FastifyInstance): Promise<void> {
  // Rota de login
  fastify.post<{
    Body: { username: string; password: string };
  }>('/api/auth/login', {
    schema: {
      body: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string' },
          password: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const ip = getClientIp(request);
    checkRateLimit(ip);

    const { username, password } = request.body;

    if (username !== config.adminUser || password !== config.adminPassword) {
      recordFailedAttempt(ip);
      reply.status(401);
      return { error: true, message: 'Usuário ou senha inválidos' };
    }

    recordSuccessfulLogin(ip);

    const token = fastify.jwt.sign(
      { user: username },
      { expiresIn: '24h' },
    );

    return { token };
  });
}

export async function verifyAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    reply.status(401).send({ error: true, message: 'Token inválido ou expirado' });
  }
}

export function verifyWsToken(fastify: FastifyInstance, token: string): boolean {
  try {
    fastify.jwt.verify(token);
    return true;
  } catch {
    return false;
  }
}
