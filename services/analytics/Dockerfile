FROM node:24-bookworm-slim
WORKDIR /workspace
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/analytics/package.json services/analytics/package-lock.json ./services/analytics/
WORKDIR /workspace/services/analytics
RUN npm ci
COPY services/analytics/tsconfig.json ./
COPY services/analytics/src ./src
RUN chown -R node:node /workspace
USER node
ENV NODE_ENV=production
EXPOSE 8008
CMD ["npx", "tsx", "src/index.ts"]
