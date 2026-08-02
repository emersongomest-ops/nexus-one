FROM node:24-bookworm-slim
WORKDIR /workspace
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/workflow-engine/package.json ./services/workflow-engine/
WORKDIR /workspace/services/workflow-engine
RUN npm install --omit=dev \
  && npm install -D tsx typescript @types/node @types/better-sqlite3
COPY services/workflow-engine/src ./src
COPY services/workflow-engine/tsconfig.json ./
RUN mkdir -p /data \
  && chown -R node:node /workspace /data
USER node
ENV NODE_ENV=production
ENV DATABASE_PATH=/data/workflow-engine.sqlite
EXPOSE 8006
CMD ["npx", "tsx", "src/index.ts"]
