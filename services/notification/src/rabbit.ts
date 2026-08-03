import amqp, { type Channel, type ChannelModel, type ConsumeMessage } from 'amqplib';

export const QUEUE = 'nexus.notifications';
export const EXCHANGE = 'nexus.notifications';

export type NotificationMessage = {
  outbox_id: string;
  channel: string;
  template: string;
  correlation_id: string;
  /** ADR-NX-041 — optional email recipient (validated at enqueue). */
  to?: string;
  subject?: string;
  body?: string;
};

export class RabbitBus {
  private conn: ChannelModel | null = null;
  private ch: Channel | null = null;

  constructor(private readonly url: string) {}

  get connected(): boolean {
    return Boolean(this.ch);
  }

  async connect(): Promise<void> {
    if (this.ch) return;
    this.conn = await amqp.connect(this.url);
    this.ch = await this.conn.createChannel();
    await this.ch.assertExchange(EXCHANGE, 'topic', { durable: true });
    await this.ch.assertQueue(QUEUE, { durable: true });
    await this.ch.bindQueue(QUEUE, EXCHANGE, 'notify.#');
    this.conn.on('close', () => {
      this.ch = null;
      this.conn = null;
    });
  }

  async publish(msg: NotificationMessage): Promise<void> {
    if (!this.ch) throw new Error('Rabbit not connected');
    const ok = this.ch.publish(
      EXCHANGE,
      `notify.${msg.channel}`,
      Buffer.from(JSON.stringify(msg)),
      {
        contentType: 'application/json',
        persistent: true,
        correlationId: msg.correlation_id,
        messageId: msg.outbox_id,
      },
    );
    if (!ok) throw new Error('Rabbit publish buffer full');
  }

  async consume(
    handler: (msg: NotificationMessage, raw: ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    if (!this.ch) throw new Error('Rabbit not connected');
    await this.ch.consume(QUEUE, async (raw) => {
      if (!raw || !this.ch) return;
      try {
        const body = JSON.parse(raw.content.toString()) as NotificationMessage;
        await handler(body, raw);
        this.ch.ack(raw);
      } catch {
        this.ch.nack(raw, false, false);
      }
    });
  }

  async close(): Promise<void> {
    try {
      await this.ch?.close();
      await this.conn?.close();
    } catch {
      /* ignore */
    }
    this.ch = null;
    this.conn = null;
  }
}
