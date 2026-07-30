FROM node:24-bookworm-slim
WORKDIR /workspace
COPY packages/satellite-kit ./packages/satellite-kit
COPY services/customer-experience/package.json ./services/customer-experience/
WORKDIR /workspace/services/customer-experience
RUN npm install --omit=dev \
  && npm install -D tsx typescript @types/node
COPY services/customer-experience/src ./src
COPY services/customer-experience/tsconfig.json ./
RUN mkdir -p /data && chown -R node:node /workspace /data
USER node
ENV NODE_ENV=production
ENV DATABASE_PATH=/data/cx-accounts.json
EXPOSE 8002
CMD ["npx", "tsx", "src/index.ts"]
