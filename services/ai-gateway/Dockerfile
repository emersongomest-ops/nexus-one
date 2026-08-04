FROM node:24-bookworm-slim
WORKDIR /workspace
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/ai-gateway/package.json ./services/ai-gateway/
WORKDIR /workspace/services/ai-gateway
# npm 11+ parks native installs behind allowScripts; force better-sqlite3 rebuild
# so the image is not shipped with a missing/broken .node binary (exit 134 on boot).
RUN npm install --omit=dev \
  && npm install -D tsx typescript @types/node @types/better-sqlite3 \
  && npm rebuild better-sqlite3 --build-from-source
COPY services/ai-gateway/src ./src
COPY services/ai-gateway/tsconfig.json ./
RUN mkdir -p /workspace/services/ai-gateway/data \
  && chown -R node:node /workspace
USER node
ENV NODE_ENV=production
ENV DATABASE_PATH=/workspace/services/ai-gateway/data/ai-gateway.sqlite
EXPOSE 8005
CMD ["npx", "tsx", "src/index.ts"]
