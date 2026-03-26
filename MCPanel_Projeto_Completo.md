# MCPanel — Painel de Administração para Servidor Minecraft

## Visão geral

Painel web self-hosted para gerenciamento de um servidor Minecraft modado (ATM10 / NeoForge), focado em uso pessoal com amigos. O objetivo é ter controle total do servidor pelo browser sem precisar acessar via SSH.

**Stack escolhida:**

- **Backend:** Node.js + TypeScript + Fastify
- **Frontend:** React + TypeScript + Tailwind CSS
- **Comunicação real-time:** WebSocket (via `ws` ou `fastify-websocket`)
- **Banco de dados:** SQLite (via `better-sqlite3`) — configs, logs, histórico de backups
- **Processo do servidor:** Gerenciado via `child_process.spawn`

**Requisitos da VM (GCP):**

- A aplicação roda na mesma VM que o servidor Minecraft
- Porta do painel: `8080` (HTTP) ou `8443` (HTTPS com self-signed)
- Porta do Minecraft: `25565` (padrão)

---

## Arquitetura geral

```
┌─────────────────────────────────────────────────────┐
│                    VM (GCP)                          │
│                                                     │
│  ┌──────────────┐         ┌──────────────────────┐  │
│  │   MCPanel     │         │  Servidor Minecraft  │  │
│  │   (Fastify)   │◄───────►│  (processo Java)     │  │
│  │   :8080       │  stdin/ │  :25565              │  │
│  │               │  stdout │                      │  │
│  └──────┬───────┘         └──────────────────────┘  │
│         │                                           │
│         │ WebSocket + REST API                      │
│         │                                           │
│  ┌──────┴───────┐                                   │
│  │   Frontend    │                                   │
│  │   (React)     │                                   │
│  │   SPA estático│                                   │
│  └──────────────┘                                   │
│                                                     │
│  ┌──────────────┐                                   │
│  │   SQLite DB   │  configs, logs, backups          │
│  └──────────────┘                                   │
└─────────────────────────────────────────────────────┘
```

**Fluxo principal:**

1. O backend spawna o processo Java do servidor Minecraft
2. Captura `stdout` e `stderr` do processo em tempo real
3. Envia os logs para o frontend via WebSocket
4. Comandos digitados no frontend são enviados via WebSocket → backend escreve no `stdin` do processo
5. API REST para operações não real-time (arquivos, configs, backups, métricas)

---

## Estrutura de pastas do projeto

```
mcpanel/
├── backend/
│   ├── src/
│   │   ├── index.ts                 # Entry point, Fastify setup
│   │   ├── config.ts                # Configurações do painel (caminhos, portas)
│   │   ├── modules/
│   │   │   ├── process-manager.ts   # Spawn/stop/restart do processo Java
│   │   │   ├── console-ws.ts        # WebSocket handler para console
│   │   │   ├── file-manager.ts      # API de gerenciamento de arquivos
│   │   │   ├── backup-manager.ts    # Agendamento e execução de backups
│   │   │   ├── metrics-collector.ts # CPU, RAM, disco, TPS, jogadores
│   │   │   ├── config-editor.ts     # Leitura/escrita de server.properties e afins
│   │   │   └── auth.ts              # Autenticação simples (JWT)
│   │   ├── utils/
│   │   │   ├── log-parser.ts        # Parser de logs do Minecraft
│   │   │   ├── properties-parser.ts # Parser de .properties (key=value)
│   │   │   └── safe-path.ts         # Sanitização de caminhos de arquivo
│   │   └── types/
│   │       └── index.ts
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── pages/
│   │   │   ├── Console.tsx          # Terminal com logs + input
│   │   │   ├── Dashboard.tsx        # Métricas (CPU, RAM, jogadores)
│   │   │   ├── Files.tsx            # File browser
│   │   │   ├── Configs.tsx          # Editor visual de configs
│   │   │   ├── Backups.tsx          # Lista e restauração de backups
│   │   │   └── Login.tsx
│   │   ├── components/
│   │   │   ├── Terminal.tsx          # Componente do console
│   │   │   ├── MetricsCard.tsx       # Card de métrica individual
│   │   │   ├── PlayerList.tsx        # Lista de jogadores online
│   │   │   ├── FileTree.tsx          # Árvore de arquivos
│   │   │   ├── ConfigForm.tsx        # Form dinâmico para configs
│   │   │   └── ServerControls.tsx    # Botões start/stop/restart
│   │   ├── hooks/
│   │   │   ├── useWebSocket.ts       # Hook para conexão WS
│   │   │   └── useMetrics.ts         # Polling de métricas
│   │   └── lib/
│   │       └── api.ts                # Client HTTP para API REST
│   ├── package.json
│   └── tsconfig.json
├── data/
│   ├── mcpanel.db                    # SQLite
│   └── backups/                      # Pasta de backups
└── README.md
```

---

## Fase 1 — Console remoto + controle do processo

**Objetivo:** Ligar, desligar, reiniciar o servidor e ver/enviar comandos pelo browser.

### Backend: ProcessManager

```typescript
// Conceito do process-manager.ts
import { spawn, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';

interface ServerConfig {
  // Caminho para o diretório do servidor Minecraft
  serverDir: string;
  // Comando de inicialização (ex: 'java')
  javaPath: string;
  // Argumentos da JVM e do servidor
  javaArgs: string[];  // Ex: ['-Xmx8G', '-Xms4G', '-jar', 'server.jar', 'nogui']
}

class ProcessManager extends EventEmitter {
  private process: ChildProcess | null = null;
  private status: 'stopped' | 'starting' | 'running' | 'stopping' = 'stopped';
  private logBuffer: string[] = [];       // Últimas N linhas para novos clientes
  private readonly MAX_BUFFER = 500;

  start(config: ServerConfig): void {
    // 1. Spawna o processo Java
    // 2. Captura stdout/stderr → emite evento 'log'
    // 3. Detecta "Done" nos logs → status = 'running'
    // 4. Detecta processo encerrado → status = 'stopped'
  }

  stop(): void {
    // 1. Envia comando 'stop' via stdin (graceful shutdown)
    // 2. Aguarda processo encerrar (timeout de 30s)
    // 3. Se não encerrou, SIGKILL
  }

  restart(): void {
    // 1. stop()
    // 2. Aguarda status 'stopped'
    // 3. start()
  }

  sendCommand(command: string): void {
    // Escreve no stdin do processo
    // Ex: '/say Hello', '/list', '/op Player'
  }

  getStatus(): ServerStatus {
    // Retorna status atual, uptime, PID
  }

  getLogBuffer(): string[] {
    // Retorna últimas N linhas de log
    // Útil quando um novo cliente conecta no WebSocket
  }
}
```

### Backend: WebSocket para console

```typescript
// Conceito do console-ws.ts
// Rota: ws://host:8080/ws/console

// Quando cliente conecta:
// 1. Envia logBuffer inteiro (histórico recente)
// 2. Registra listener no ProcessManager para novos logs
// 3. Cada nova linha de log → envia para todos os clientes conectados

// Quando cliente envia mensagem:
// 1. Trata como comando do servidor
// 2. Chama processManager.sendCommand(message)

// Protocolo simples (JSON):
// Server → Client: { type: 'log', data: 'linha de log', timestamp: '...' }
// Server → Client: { type: 'status', data: 'running' | 'stopped' | ... }
// Client → Server: { type: 'command', data: '/say hello' }
// Client → Server: { type: 'action', data: 'start' | 'stop' | 'restart' }
```

### Frontend: Página de console

```
┌──────────────────────────────────────────────────┐
│  MCPanel          Console │ Dashboard │ Arquivos  │
├──────────────────────────────────────────────────┤
│                                                  │
│  ● Servidor ONLINE    [Reiniciar] [Parar]        │
│  Uptime: 2h 34m    Jogadores: 3/20               │
│                                                  │
│  ┌────────────────────────────────────────────┐  │
│  │ [15:32:01] Server started on port 25565    │  │
│  │ [15:32:05] Player1 joined the game         │  │
│  │ [15:32:08] Player2 joined the game         │  │
│  │ [15:33:12] Player3 joined the game         │  │
│  │ [15:35:44] <Player1> oi galera              │  │
│  │ [15:36:01] <Player2> eae                    │  │
│  │                                            │  │
│  │                                            │  │
│  │                                            │  │
│  └────────────────────────────────────────────┘  │
│                                                  │
│  > /say Servidor reiniciando em 5 minutos  [⏎]   │
│                                                  │
└──────────────────────────────────────────────────┘
```

### Detalhes de implementação

**Detecção de estado do servidor via logs:**

| Padrão no log | Significado |
|---|---|
| `Done (X.XXXs)! For help, type "help"` | Servidor pronto → status `running` |
| `Stopping server` | Servidor parando → status `stopping` |
| `joined the game` | Jogador entrou → atualizar lista |
| `left the game` | Jogador saiu → atualizar lista |
| `Can't keep up!` | Alerta de TPS baixo → emitir aviso |

**Segurança básica:**

- Autenticação JWT simples com login/senha configurável
- O WebSocket exige token JWT na query string ou no primeiro frame
- Rate limiting nos comandos (evitar flood)

### Endpoints da Fase 1

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/api/auth/login` | Login → retorna JWT |
| `GET` | `/api/server/status` | Status atual (running/stopped/starting) |
| `POST` | `/api/server/start` | Inicia o servidor |
| `POST` | `/api/server/stop` | Para o servidor (graceful) |
| `POST` | `/api/server/restart` | Reinicia o servidor |
| `WS` | `/ws/console` | Console em tempo real |

---

## Fase 2 — Monitoramento (CPU, RAM, jogadores)

**Objetivo:** Dashboard com métricas do sistema e do servidor.

### Métricas coletadas

**Métricas do sistema (via `systeminformation` ou `os` nativo):**

- CPU: uso percentual geral
- RAM: usada / total / percentual
- Disco: espaço usado / disponível na partição do servidor

**Métricas do processo Java:**

- RAM usada pelo processo (RSS)
- CPU usada pelo processo
- PID e uptime

**Métricas do Minecraft (via parsing de logs + RCON):**

- Jogadores online: lista de nomes, quantidade atual / máximo
- TPS (ticks per second): extraído via comando `/forge tps` ou logs de warning

### RCON (Remote Console)

O Minecraft tem um protocolo RCON nativo. Habilitando no `server.properties`:

```properties
enable-rcon=true
rcon.port=25575
rcon.password=senhaSegura123
```

Com RCON, o backend pode consultar diretamente:

- `/list` → jogadores online
- `/forge tps` → TPS atual (em servidores Forge/NeoForge)

Existem libs Node.js prontas para RCON: `rcon-client`, `minecraft-server-util`.

**Vantagem sobre parsing de logs:** RCON dá resposta direta e confiável. Parsing de logs é frágil porque o formato pode mudar entre versões.

### Endpoints da Fase 2

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/metrics/system` | CPU, RAM, disco |
| `GET` | `/api/metrics/process` | RAM e CPU do processo Java |
| `GET` | `/api/metrics/players` | Lista de jogadores online |
| `GET` | `/api/metrics/tps` | TPS atual do servidor |
| `WS` | `/ws/metrics` | Stream de métricas (a cada 5s) |

### Frontend: Dashboard

```
┌──────────────────────────────────────────────────┐
│  MCPanel          Console │ Dashboard │ Arquivos  │
├──────────────────────────────────────────────────┤
│                                                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐         │
│  │ CPU      │ │ RAM      │ │ Disco    │         │
│  │   34%    │ │ 6.2/16GB │ │ 45/100GB │         │
│  │ ████░░░░ │ │ ██████░░ │ │ ████░░░░ │         │
│  └──────────┘ └──────────┘ └──────────┘         │
│                                                  │
│  ┌──────────┐ ┌──────────────────────────────┐  │
│  │ TPS      │ │ Jogadores online (3/20)      │  │
│  │  19.8    │ │                              │  │
│  │ ████████ │ │  ● Player1   ● Player2       │  │
│  │          │ │  ● Player3                    │  │
│  └──────────┘ └──────────────────────────────┘  │
│                                                  │
│  ┌────────────────────────────────────────────┐  │
│  │ Processo Java                              │  │
│  │ PID: 12345   Uptime: 2h 34m               │  │
│  │ RAM: 5.8 GB   CPU: 28%                    │  │
│  └────────────────────────────────────────────┘  │
│                                                  │
└──────────────────────────────────────────────────┘
```

---

## Fase 3 — Gerenciamento de arquivos

**Objetivo:** Navegar, editar, fazer upload e download de arquivos do servidor pelo browser.

### Funcionalidades

- Listar diretórios e arquivos (árvore navegável)
- Visualizar/editar arquivos de texto (configs, logs, scripts)
- Upload de arquivos (mods, datapacks, world saves)
- Download de arquivos e pastas (como .zip)
- Criar pastas, renomear, deletar
- Busca por nome de arquivo

### Segurança CRÍTICA

O file manager é o ponto mais sensível do painel. Regras obrigatórias:

```typescript
// safe-path.ts — Sanitização de caminhos
import path from 'path';

const SERVER_ROOT = '/home/minecraft/server'; // Raiz permitida

function resolveSafePath(requestedPath: string): string {
  // 1. Resolve o caminho absoluto
  const resolved = path.resolve(SERVER_ROOT, requestedPath);

  // 2. Verifica se está dentro da raiz permitida
  if (!resolved.startsWith(SERVER_ROOT)) {
    throw new Error('Acesso negado: caminho fora do diretório do servidor');
  }

  // 3. Bloqueia path traversal (../, ..\\)
  // O path.resolve já cuida disso, mas vale a checagem extra

  return resolved;
}
```

**Arquivos protegidos (read-only ou ocultos):**

- `server.jar` — não deveria ser editável pelo browser
- `.env`, credenciais — ocultar do file browser
- Arquivos do painel MCPanel — não expostos

### Endpoints da Fase 3

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/files/list?path=` | Lista arquivos e diretórios |
| `GET` | `/api/files/read?path=` | Lê conteúdo de arquivo texto |
| `PUT` | `/api/files/write` | Salva conteúdo de arquivo texto |
| `POST` | `/api/files/upload` | Upload de arquivo (multipart) |
| `GET` | `/api/files/download?path=` | Download de arquivo ou pasta (.zip) |
| `POST` | `/api/files/mkdir` | Criar diretório |
| `POST` | `/api/files/rename` | Renomear arquivo/pasta |
| `DELETE` | `/api/files/delete` | Deletar arquivo/pasta |
| `GET` | `/api/files/search?q=` | Busca por nome |

---

## Fase 4 — Editor visual de configurações

**Objetivo:** Interface amigável para editar as configurações do servidor, sem precisar saber o nome exato das propriedades.

### Arquivos de configuração alvo

| Arquivo | Formato | Descrição |
|---|---|---|
| `server.properties` | `key=value` | Config principal do Minecraft |
| `ops.json` | JSON | Lista de operadores |
| `whitelist.json` | JSON | Whitelist de jogadores |
| `banned-players.json` | JSON | Lista de bans |
| `banned-ips.json` | JSON | IPs banidos |
| `eula.txt` | `key=value` | Aceite do EULA |
| `config/*.toml` | TOML | Configs de mods (Forge/NeoForge) |

### Abordagem: Schema-driven

Definir um schema JSON para cada arquivo de configuração, descrevendo:

```typescript
interface ConfigField {
  key: string;              // Nome da propriedade (ex: 'view-distance')
  label: string;            // Nome amigável (ex: 'Distância de visualização')
  description: string;      // Explicação do que faz
  type: 'number' | 'string' | 'boolean' | 'select';
  default: any;             // Valor padrão
  options?: string[];       // Para tipo 'select' (ex: gamemode)
  min?: number;             // Para tipo 'number'
  max?: number;
  requiresRestart: boolean; // Se precisa reiniciar para aplicar
}
```

**Exemplo de schema para server.properties:**

```json
[
  {
    "key": "view-distance",
    "label": "Distância de visualização",
    "description": "Quantidade de chunks carregados ao redor do jogador. Valores altos consomem mais RAM.",
    "type": "number",
    "default": 10,
    "min": 2,
    "max": 32,
    "requiresRestart": true
  },
  {
    "key": "gamemode",
    "label": "Modo de jogo padrão",
    "description": "Modo de jogo para novos jogadores que entram no servidor.",
    "type": "select",
    "default": "survival",
    "options": ["survival", "creative", "adventure", "spectator"],
    "requiresRestart": false
  },
  {
    "key": "difficulty",
    "label": "Dificuldade",
    "type": "select",
    "default": "normal",
    "options": ["peaceful", "easy", "normal", "hard"],
    "requiresRestart": false
  },
  {
    "key": "max-players",
    "label": "Máximo de jogadores",
    "description": "Limite de jogadores simultâneos.",
    "type": "number",
    "default": 20,
    "min": 1,
    "max": 100,
    "requiresRestart": true
  },
  {
    "key": "pvp",
    "label": "PvP ativado",
    "description": "Permite que jogadores causem dano uns aos outros.",
    "type": "boolean",
    "default": true,
    "requiresRestart": false
  },
  {
    "key": "enable-command-block",
    "label": "Command blocks",
    "description": "Habilita o uso de command blocks no servidor.",
    "type": "boolean",
    "default": false,
    "requiresRestart": true
  },
  {
    "key": "motd",
    "label": "Mensagem do servidor",
    "description": "Texto exibido na lista de servidores do cliente.",
    "type": "string",
    "default": "A Minecraft Server",
    "requiresRestart": false
  }
]
```

### Frontend: Editor de configs

```
┌──────────────────────────────────────────────────┐
│  MCPanel      Console │ Dashboard │ Configs       │
├──────────────────────────────────────────────────┤
│                                                  │
│  server.properties │ ops.json │ whitelist.json    │
│                                                  │
│  ┌────────────────────────────────────────────┐  │
│  │                                            │  │
│  │  Distância de visualização         [10]▼   │  │
│  │  Chunks ao redor do jogador  ⚠ Requer     │  │
│  │                                 restart    │  │
│  │                                            │  │
│  │  Modo de jogo padrão     [survival    ]▼   │  │
│  │  Modo para novos jogadores                 │  │
│  │                                            │  │
│  │  Dificuldade             [normal      ]▼   │  │
│  │                                            │  │
│  │  PvP ativado                    [●    ]    │  │
│  │  Jogadores podem se atacar                 │  │
│  │                                            │  │
│  │  Máximo de jogadores            [20]▼      │  │
│  │                          ⚠ Requer restart  │  │
│  │                                            │  │
│  │  Mensagem do servidor                      │  │
│  │  [ATM10 com os amigos              ]       │  │
│  │                                            │  │
│  └────────────────────────────────────────────┘  │
│                                                  │
│  3 alterações com ⚠ requerem restart             │
│                                                  │
│  [Salvar]  [Salvar e reiniciar servidor]         │
│                                                  │
└──────────────────────────────────────────────────┘
```

**Lógica do botão "Salvar e reiniciar":**

1. Salva as alterações no arquivo
2. Envia `/say Servidor reiniciando para aplicar configurações...` no console
3. Aguarda 10 segundos (para jogadores se prepararem)
4. Executa restart do servidor

### Endpoints da Fase 4

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/config/list` | Lista arquivos de config disponíveis |
| `GET` | `/api/config/:file` | Lê config com schema + valores atuais |
| `PUT` | `/api/config/:file` | Salva alterações na config |
| `GET` | `/api/config/:file/schema` | Retorna schema do arquivo |

---

## Fase 5 — Backups automáticos

**Objetivo:** Agendar backups automáticos e permitir restauração pelo painel.

### Estratégia de backup

- **Tipo:** Zip da pasta `world/` (e opcionalmente toda a pasta do servidor)
- **Agendamento:** Cron-like configurável (ex: a cada 6 horas)
- **Retenção:** Manter últimos N backups, deletar os mais antigos
- **Backup pré-restart:** Antes de todo restart, fazer backup automático

### Cuidados com backup de mundo Minecraft

**IMPORTANTE:** Não fazer backup enquanto o servidor está salvando chunks. Sequência segura:

1. Enviar `/save-off` (desabilita salvamento automático)
2. Enviar `/save-all` (força salvar tudo agora)
3. Aguardar mensagem de confirmação no log
4. Executar o zip
5. Enviar `/save-on` (reabilita salvamento)

### Endpoints da Fase 5

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/backups/list` | Lista backups existentes |
| `POST` | `/api/backups/create` | Cria backup manual agora |
| `POST` | `/api/backups/restore/:id` | Restaura um backup (para o server antes) |
| `DELETE` | `/api/backups/:id` | Deleta um backup |
| `GET` | `/api/backups/config` | Configuração de agendamento |
| `PUT` | `/api/backups/config` | Atualiza agendamento |

---

## Fase 6 (futura) — Gerenciamento de jogadores

> **Nota: Esta fase não será implementada agora.** Fica documentada para referência futura.

### O que envolveria

- **Parsing de NBT:** Ler arquivos `.dat` de `world/playerdata/` usando libs como `prismarine-nbt` (Node.js)
- **Visualização de inventário:** Mapear item IDs para nomes/ícones — complexo em modpacks com milhares de items
- **Dados disponíveis por jogador:**
  - Inventário completo (main, armor, offhand, ender chest)
  - Posição (x, y, z) e dimensão
  - HP, hunger, XP level
  - Estatísticas (stats JSON files)
- **Ações administrativas via RCON:**
  - `/ban`, `/kick`, `/op`, `/deop`
  - `/give`, `/clear` (modificar inventário indiretamente)
  - `/tp` (teleportar jogadores)
  - `/gamemode` (mudar modo de jogo individual)
- **Desafio principal:** A quantidade de items modados (ATM10 tem milhares) torna a visualização de inventário um projeto por si só — seria necessário extrair o registro de items do servidor ou manter um mapeamento manual.

---

## Resumo das fases e estimativas

| Fase | Escopo | Estimativa |
|---|---|---|
| **1** | Console remoto + start/stop/restart | 1-2 semanas |
| **2** | Dashboard de métricas (CPU, RAM, TPS, jogadores) | 1-2 semanas |
| **3** | File manager (navegar, editar, upload, download) | 1-2 semanas |
| **4** | Editor visual de configurações (server.properties etc.) | 1 semana |
| **5** | Backups automáticos com agendamento | 1 semana |
| **6** | Gerenciamento de jogadores e inventários | Futuro |

### Ordem recomendada de implementação

1. **Fase 1** → Fundação do projeto. Sem isso nada funciona.
2. **Fase 2** → Complementa a Fase 1 com informações úteis no dashboard.
3. **Fase 4** → Antes do file manager genérico, porque o editor visual de configs é mais útil no dia a dia.
4. **Fase 3** → File manager para operações mais avançadas.
5. **Fase 5** → Backups, essencial antes de usar em produção com amigos.
6. **Fase 6** → Quando (e se) quiser ir mais fundo.

---

## Dependências principais (npm)

### Backend

| Pacote | Uso |
|---|---|
| `fastify` | Framework HTTP |
| `@fastify/websocket` | WebSocket nativo do Fastify |
| `@fastify/static` | Servir o frontend como SPA |
| `@fastify/cors` | CORS para desenvolvimento |
| `@fastify/jwt` | Autenticação JWT |
| `better-sqlite3` | Banco SQLite |
| `systeminformation` | Métricas de CPU, RAM, disco |
| `rcon-client` | Comunicação RCON com Minecraft |
| `archiver` | Criar ZIPs (backups e downloads) |
| `chokidar` | Watch de mudanças em arquivos (opcional) |
| `node-cron` | Agendamento de backups |

### Frontend

| Pacote | Uso |
|---|---|
| `react` + `react-dom` | UI |
| `react-router-dom` | Navegação SPA |
| `tailwindcss` | Estilização |
| `@tanstack/react-query` | Cache e fetching de dados |
| `xterm` + `xterm-addon-fit` | Terminal no browser (para o console) |
| `lucide-react` | Ícones |
| `recharts` | Gráficos de métricas (opcional) |

---

## Como rodar em desenvolvimento

```bash
# Terminal 1 — Backend
cd backend
npm install
npm run dev    # tsx watch src/index.ts

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev    # vite dev server com proxy para o backend

# O Vite faz proxy de /api e /ws para o backend (porta 8080)
```

## Como fazer deploy na VM

```bash
# Build do frontend
cd frontend && npm run build

# O backend serve o build estático do frontend
# via @fastify/static apontando para frontend/dist/

# Rodar com PM2 ou systemd
cd backend && npm run build
pm2 start dist/index.js --name mcpanel
# ou criar um serviço systemd
```
