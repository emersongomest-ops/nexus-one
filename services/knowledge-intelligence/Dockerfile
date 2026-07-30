FROM node:24-bookworm-slim
WORKDIR /workspace
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/knowledge-intelligence/package.json ./services/knowledge-intelligence/
WORKDIR /workspace/services/knowledge-intelligence
RUN npm install --omit=dev \
  && npm install -D tsx typescript @types/node
COPY services/knowledge-intelligence/src ./src
COPY services/knowledge-intelligence/tsconfig.json ./
RUN chown -R node:node /workspace
USER node
ENV NODE_ENV=production
EXPOSE 8004
CMD ["npx", "tsx", "src/index.ts"]
