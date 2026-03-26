import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface PanelConfig {
  port: number;
  host: string;
  jwtSecret: string;
  adminUser: string;
  adminPassword: string;
  serverDir: string;
  javaPath: string;
  javaArgs: string[];
  rconPort: number;
  rconPassword: string;
  dataDir: string;
  maxLogBuffer: number;
  metricsIntervalMs: number;
  backupDir: string;
  autoStart: boolean;
}

function getJavaArgs(): string[] {
  const raw = process.env.MCPANEL_JAVA_ARGS;
  if (raw) {
    return raw.split(' ').filter(Boolean);
  }
  return ['-Xmx8G', '-Xms4G', '-jar', 'server.jar', 'nogui'];
}

const dataDir = process.env.MCPANEL_DATA_DIR || path.resolve(__dirname, '../../data');

export const config: PanelConfig = {
  port: parseInt(process.env.MCPANEL_PORT || '8080', 10),
  host: process.env.MCPANEL_HOST || '0.0.0.0',
  jwtSecret: process.env.MCPANEL_JWT_SECRET || 'mcpanel-dev-secret-change-me',
  adminUser: process.env.MCPANEL_ADMIN_USER || 'admin',
  adminPassword: process.env.MCPANEL_ADMIN_PASSWORD || 'admin',
  serverDir: process.env.MCPANEL_SERVER_DIR || '/home/minecraft/server',
  javaPath: process.env.MCPANEL_JAVA_PATH || 'java',
  javaArgs: getJavaArgs(),
  rconPort: parseInt(process.env.MCPANEL_RCON_PORT || '25575', 10),
  rconPassword: process.env.MCPANEL_RCON_PASSWORD || '',
  dataDir,
  maxLogBuffer: parseInt(process.env.MCPANEL_MAX_LOG_BUFFER || '500', 10),
  metricsIntervalMs: parseInt(process.env.MCPANEL_METRICS_INTERVAL || '5000', 10),
  backupDir: process.env.MCPANEL_BACKUP_DIR || path.join(dataDir, 'backups'),
  autoStart: process.env.MCPANEL_AUTO_START !== 'false',
};
