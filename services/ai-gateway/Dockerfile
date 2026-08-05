# syntax=docker/dockerfile:1.7
# ai-gateway — multi-stage (R7).
#
# Antes: single-stage. A imagem final carregava o toolchain de build
# (python3+make+g++) que só serve para compilar módulo nativo, e TODAS as
# devDependencies — porque `tsx`, necessário em runtime, estava em
# devDependencies e impedia `--omit=dev`. Medido no ticket-intelligence
# (mesma forma): node_modules 99MB -> 47MB.
#
# `tsx` foi promovido a dependency: neste desenho ele É runtime (o CMD transpila
# TypeScript no boot). Compilar para dist/ reduziria mais — ver DOCKER-07.

# ---------- estágio 1: dependências (descartado) ----------
FROM node:24-bookworm-slim AS deps
WORKDIR /workspace

# Toolchain nativo existe SÓ aqui. O binário compilado viaja dentro de
# node_modules para o runtime, que fica sem compilador.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

# satellite-kit é dependência `file:` — precisa existir antes do npm ci resolver.
COPY packages/satellite-kit ./packages/satellite-kit
COPY .npmrc ./
COPY services/ai-gateway/package.json services/ai-gateway/package-lock.json ./services/ai-gateway/

WORKDIR /workspace/services/ai-gateway
# `ignore-scripts=true` (.npmrc da raiz) impede better-sqlite3 de compilar seu
# binário. A liberação é explícita e por pacote auditado.
#
# O `--ignore-scripts=false` NÃO é redundante: sem ele o npm responde
# "rebuilt dependencies successfully" e não gera o .node — falha silenciosa que
# só aparece no boot do container. Comprovado neste repo.
RUN npm ci --omit=dev \
  && npm rebuild better-sqlite3 --ignore-scripts=false \
  && test -f node_modules/better-sqlite3/build/Release/better_sqlite3.node

# ---------- estágio 2: runtime ----------
FROM node:24-bookworm-slim AS runtime
WORKDIR /workspace

COPY packages/satellite-kit ./packages/satellite-kit
# O symlink @nexus-one/satellite-kit dentro de node_modules aponta para
# ../../../../packages/satellite-kit — o kit precisa estar no MESMO caminho
# relativo, senão o symlink quebra.
COPY --from=deps /workspace/services/ai-gateway/node_modules ./services/ai-gateway/node_modules
COPY services/ai-gateway/package.json ./services/ai-gateway/
COPY services/ai-gateway/tsconfig.json ./services/ai-gateway/
COPY services/ai-gateway/src ./services/ai-gateway/src

RUN mkdir -p /workspace/services/ai-gateway/data \
  && chown -R node:node /workspace /workspace/services/ai-gateway/data
USER node
WORKDIR /workspace/services/ai-gateway

ENV NODE_ENV=production
ENV DATABASE_PATH=/workspace/services/ai-gateway/data/ai-gateway.sqlite
EXPOSE 8005
CMD ["npx", "tsx", "src/index.ts"]
