# syntax=docker/dockerfile:1.7
# customer-experience — multi-stage (R7).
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
COPY services/customer-experience/package.json services/customer-experience/package-lock.json ./services/customer-experience/

WORKDIR /workspace/services/customer-experience
RUN npm ci --omit=dev

# ---------- estágio 2: runtime ----------
FROM node:24-bookworm-slim AS runtime
WORKDIR /workspace

COPY packages/satellite-kit ./packages/satellite-kit
# O symlink @nexus-one/satellite-kit dentro de node_modules aponta para
# ../../../../packages/satellite-kit — o kit precisa estar no MESMO caminho
# relativo, senão o symlink quebra.
COPY --from=deps /workspace/services/customer-experience/node_modules ./services/customer-experience/node_modules
COPY services/customer-experience/package.json ./services/customer-experience/
COPY services/customer-experience/tsconfig.json ./services/customer-experience/
COPY services/customer-experience/src ./services/customer-experience/src

RUN mkdir -p /data \
  && chown -R node:node /workspace /data
USER node
WORKDIR /workspace/services/customer-experience

ENV NODE_ENV=production
ENV DATABASE_PATH=/data/cx-accounts.json
EXPOSE 8002
CMD ["npx", "tsx", "src/index.ts"]
