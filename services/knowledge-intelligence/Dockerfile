# syntax=docker/dockerfile:1.7
# knowledge-intelligence — multi-stage (R7).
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

# satellite-kit é dependência `file:` — precisa existir antes do npm ci resolver.
COPY packages/satellite-kit ./packages/satellite-kit
COPY .npmrc ./
COPY services/knowledge-intelligence/package.json services/knowledge-intelligence/package-lock.json ./services/knowledge-intelligence/

WORKDIR /workspace/services/knowledge-intelligence
RUN npm ci --omit=dev

# ---------- estágio 2: runtime ----------
FROM node:24-bookworm-slim AS runtime
WORKDIR /workspace

COPY packages/satellite-kit ./packages/satellite-kit
# O symlink @nexus-one/satellite-kit dentro de node_modules aponta para
# ../../../../packages/satellite-kit — o kit precisa estar no MESMO caminho
# relativo, senão o symlink quebra.
COPY --from=deps /workspace/services/knowledge-intelligence/node_modules ./services/knowledge-intelligence/node_modules
COPY services/knowledge-intelligence/package.json ./services/knowledge-intelligence/
COPY services/knowledge-intelligence/tsconfig.json ./services/knowledge-intelligence/
COPY services/knowledge-intelligence/src ./services/knowledge-intelligence/src

RUN chown -R node:node /workspace
USER node
WORKDIR /workspace/services/knowledge-intelligence

ENV NODE_ENV=production
EXPOSE 8004
CMD ["npx", "tsx", "src/index.ts"]
