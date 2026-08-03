FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG NEXT_PUBLIC_API_BASE=http://localhost:8001
ARG NEXT_PUBLIC_ANALYTICS_BASE=http://localhost:8008
ARG NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE=http://localhost:8003
ARG NEXT_PUBLIC_BILLING_BASE=http://localhost:8007
ENV NEXT_PUBLIC_API_BASE=$NEXT_PUBLIC_API_BASE
ENV NEXT_PUBLIC_ANALYTICS_BASE=$NEXT_PUBLIC_ANALYTICS_BASE
ENV NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE=$NEXT_PUBLIC_TICKET_INTELLIGENCE_BASE
ENV NEXT_PUBLIC_BILLING_BASE=$NEXT_PUBLIC_BILLING_BASE
RUN npm run build

# SEC-02 / VULN_MATRIX — runtime as non-root (align with other Node services).
FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/public ./public
RUN chown -R node:node /app
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
