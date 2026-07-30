FROM node:24-bookworm-slim
WORKDIR /workspace
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/ai-gateway/package.json ./services/ai-gateway/
WORKDIR /workspace/services/ai-gateway
RUN npm install --omit=dev \
  && npm install -D tsx typescript @types/node
COPY services/ai-gateway/src ./src
COPY services/ai-gateway/tsconfig.json ./
RUN chown -R node:node /workspace
USER node
ENV NODE_ENV=production
EXPOSE 8005
CMD ["npx", "tsx", "src/index.ts"]
