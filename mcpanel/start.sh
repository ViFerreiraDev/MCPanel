#!/bin/bash

# ============================================
# MCPanel - Configuração do Servidor
# ============================================

# Caminho para a PASTA do servidor Minecraft (onde está o server.jar)
export MCPANEL_SERVER_DIR="/home/viniciusferreira_gcp/server-iplan"

# Caminho do Java
export MCPANEL_JAVA_PATH="java"

# Argumentos da JVM (formato NeoForge: @arquivo lê args do arquivo)
export MCPANEL_JAVA_ARGS="@user_jvm_args.txt @libraries/net/neoforged/neoforge/21.1.219/unix_args.txt nogui"

# Credenciais do painel
export MCPANEL_ADMIN_USER="admin"
export MCPANEL_ADMIN_PASSWORD="MCPanel2026"

# JWT secret
export MCPANEL_JWT_SECRET="mcpanel-jwt-gcp-vm-$(hostname)-2026-secret"

# RCON
export MCPANEL_RCON_PASSWORD="McPanel_Rcon2026"
export MCPANEL_RCON_PORT="25575"

# Auto-start do servidor Minecraft quando o painel iniciar (true/false)
export MCPANEL_AUTO_START="false"

# Porta do painel
export MCPANEL_PORT="8080"

# Iniciar
npm run dev
