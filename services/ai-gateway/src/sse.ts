import type { FastifyReply } from 'fastify';

export function writeSse(
  reply: FastifyReply,
  event: string,
  data: unknown,
): void {
  reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function beginSse(reply: FastifyReply, correlationId: string): void {
  reply.hijack();
  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Correlation-Id': correlationId,
    'X-Content-Type-Options': 'nosniff',
  });
}
