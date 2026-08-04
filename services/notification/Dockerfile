# Node 24 — monorepo context (satellite-kit file: dep)
FROM node:24-bookworm-slim
WORKDIR /workspace
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/notification/package.json ./services/notification/
WORKDIR /workspace/services/notification
# npm 11+ parks native installs behind allowScripts; force better-sqlite3 rebuild
# (R4/R6: exit 134 / assertion in Statement::~Statement without rebuild).
RUN npm install --omit=dev \
  && npm install -D tsx typescript @types/node @types/amqplib @types/better-sqlite3 \
  && npm_config_build_from_source=true npm rebuild better-sqlite3
COPY services/notification/src ./src
RUN mkdir -p /workspace/services/notification/data \
  && chown -R node:node /workspace
USER node
ENV DATABASE_PATH=/workspace/services/notification/data/notification.sqlite
ENV ALLOW_TEST_ENDPOINTS=1
EXPOSE 8010
CMD ["npx", "tsx", "src/index.ts"]
