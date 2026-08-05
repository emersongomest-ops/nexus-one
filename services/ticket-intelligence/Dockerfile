# syntax=docker/dockerfile:1.7
# Node 24 LTS (Context7 /nodejs/node — Active LTS Krypton)
#
# Multi-stage (R7). A versão anterior era single-stage e a imagem final carregava:
#   - python3 + make + g++ (~250MB) instalados só para compilar better-sqlite3 e
#     NUNCA removidos;
#   - todas as devDependencies, porque `tsx` (necessário em runtime) estava em
#     devDependencies e impedia o uso de `--omit=dev`.
#
# Medido neste repo: node_modules 99MB -> 47MB só ao dropar devDeps, além do
# toolchain de build que agora fica no estágio descartado.
#
# `tsx` foi promovido a dependency porque neste desenho ele É runtime (o CMD
# transpila TypeScript no boot). Compilar para dist/ e rodar `node dist/index.js`
# reduziria mais, mas exige compilar também o satellite-kit, que hoje exporta
# `./src/index.ts` cru — ver DOCKER-06 no backlog.

# ---------- estágio 1: dependências (descartado da imagem final) ----------
FROM node:24-bookworm-slim AS deps
WORKDIR /workspace

# Toolchain nativo só existe aqui. better-sqlite3 é compilado neste estágio e o
# binário resultante viaja dentro de node_modules para o runtime.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

# satellite-kit é dependência `file:` — precisa existir antes do npm ci resolver.
COPY packages/satellite-kit ./packages/satellite-kit
# .npmrc da raiz: ignore-scripts=true (ver comentários lá) + engine-strict.
COPY .npmrc ./
COPY services/ticket-intelligence/package.json services/ticket-intelligence/package-lock.json ./services/ticket-intelligence/

WORKDIR /workspace/services/ticket-intelligence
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
# ../../../../packages/satellite-kit — por isso o kit é copiado no MESMO caminho
# relativo acima, senão o symlink quebra.
COPY --from=deps /workspace/services/ticket-intelligence/node_modules ./services/ticket-intelligence/node_modules
COPY services/ticket-intelligence/package.json ./services/ticket-intelligence/
COPY services/ticket-intelligence/tsconfig.json ./services/ticket-intelligence/
COPY services/ticket-intelligence/src ./services/ticket-intelligence/src

RUN chown -R node:node /workspace
USER node
WORKDIR /workspace/services/ticket-intelligence

ENV NODE_ENV=production
EXPOSE 8003
CMD ["npx", "tsx", "src/index.ts"]
