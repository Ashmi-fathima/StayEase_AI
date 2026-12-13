
import pool from "./db";
import { publishEvent } from "./rabbitmq";

let isProcessing = false;

export async function processOutboxEvents(): Promise<void> {
  if (isProcessing) return;

  isProcessing = true;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT id, event_type, payload
       FROM outbox_events
       WHERE published_at IS NULL
       ORDER BY id
       LIMIT 20
       FOR UPDATE SKIP LOCKED`
    );

    for (const event of result.rows) {
      await publishEvent(event.event_type, event.payload);

      await client.query(
        `UPDATE outbox_events
         SET published_at = NOW()
         WHERE id = $1`,
        [event.id]
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Outbox publisher error:", error);
  } finally {
    client.release();
    isProcessing = false;
  }
}

export function startOutboxPublisher(): void {
  console.log("Outbox publisher started");

  setInterval(() => {
    void processOutboxEvents();
  }, 2000);

  void processOutboxEvents();
}
