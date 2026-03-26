#!/bin/bash

# ============================================
# MCPanel - Configuração do Servidor
# ============================================

# Caminho para a PASTA do servidor Minecraft (onde está o server.jar)
export MCPANEL_SERVER_DIR="/home/minecraft/server"

# Caminho do Java (se não estiver no PATH, coloque o caminho completo)
export MCPANEL_JAVA_PATH="java"

# Argumentos da JVM + jar (separados por espaço)
export MCPANEL_JAVA_ARGS="-Xmx8G -Xms4G -jar server.jar nogui"

# Credenciais do painel (MUDE ISSO!)
export MCPANEL_ADMIN_USER="admin"
export MCPANEL_ADMIN_PASSWORD="suaSenhaAqui"

# JWT secret (MUDE ISSO! Use algo aleatório)
export MCPANEL_JWT_SECRET="mude-este-secret-para-algo-aleatorio-123"

# RCON (opcional - habilite no server.properties para ter TPS e lista de players confiável)
export MCPANEL_RCON_PASSWORD="senhaDoRcon"
export MCPANEL_RCON_PORT="25575"

# Porta do painel
export MCPANEL_PORT="8080"

# Iniciar
npm run dev
