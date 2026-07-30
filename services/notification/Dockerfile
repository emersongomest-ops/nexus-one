FROM node:24-bookworm-slim
WORKDIR /app
USER root
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json ./
RUN npm install --omit=dev \
  && npm install -D tsx typescript @types/node @types/amqplib @types/better-sqlite3
COPY src ./src
RUN mkdir -p /app/data && chown -R node:node /app
USER node
ENV DATABASE_PATH=/app/data/notification.sqlite
ENV ALLOW_TEST_ENDPOINTS=1
EXPOSE 8010
CMD ["npx", "tsx", "src/index.ts"]
