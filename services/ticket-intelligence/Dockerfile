# Node 24 LTS (Context7 /nodejs/node — Active LTS Krypton)
FROM node:24-bookworm-slim
WORKDIR /workspace
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/ticket-intelligence/package.json services/ticket-intelligence/package-lock.json ./services/ticket-intelligence/
WORKDIR /workspace/services/ticket-intelligence
RUN npm ci
COPY services/ticket-intelligence/tsconfig.json ./
COPY services/ticket-intelligence/src ./src
RUN chown -R node:node /workspace
USER node
ENV NODE_ENV=production
EXPOSE 8003
CMD ["npx", "tsx", "src/index.ts"]
