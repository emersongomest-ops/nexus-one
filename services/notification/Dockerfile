FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev fastify pino && npm install -D tsx typescript @types/node
COPY src ./src
EXPOSE 8010
CMD ["npx", "tsx", "src/index.ts"]
