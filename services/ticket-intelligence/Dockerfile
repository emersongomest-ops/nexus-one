# Node 24 LTS (Context7 /nodejs/node — Active LTS Krypton)
FROM node:24-bookworm-slim

WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

RUN chown -R node:node /app
USER node
ENV NODE_ENV=production
EXPOSE 8003
CMD ["npx", "tsx", "src/index.ts"]
