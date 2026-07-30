FROM node:24-bookworm-slim
WORKDIR /workspace
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/workflow-engine/package.json ./services/workflow-engine/
WORKDIR /workspace/services/workflow-engine
RUN npm install --omit=dev \
  && npm install -D tsx typescript @types/node
COPY services/workflow-engine/src ./src
COPY services/workflow-engine/tsconfig.json ./
RUN chown -R node:node /workspace
USER node
ENV NODE_ENV=production
EXPOSE 8006
CMD ["npx", "tsx", "src/index.ts"]
