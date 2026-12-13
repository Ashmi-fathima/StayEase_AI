
import * as amqp from "amqplib";
import { Server } from "socket.io";
import { responseCache } from "./cache";

const RABBITMQ_URL = process.env.RABBITMQ_URL;
const QUEUE_NAME = "stayease.events";

export async function startEventConsumer(io: Server): Promise<void> {
  if (!RABBITMQ_URL) {
    throw new Error("RABBITMQ_URL is missing from environment variables");
  }

  const connection = await amqp.connect(RABBITMQ_URL);
  const channel = await connection.createChannel();

  await channel.assertQueue(QUEUE_NAME, {
    durable: true,
  });

  channel.prefetch(1);

  await channel.consume(QUEUE_NAME, (message) => {
    if (!message) return;

    try {
      const event = JSON.parse(message.content.toString());

      responseCache.clear();

      if (event.eventName === "room:updated") {
        io.emit("room:updated", { room: event.eventData.room, timestamp: event.timestamp });
      }

      if (event.eventName === "booking:created") {
        io.emit("booking:created", {
          booking: event.eventData.booking,
          timestamp: event.timestamp,
        });
      }

      channel.ack(message);
    } catch (error) {
      console.error("Event consumer error:", error);
      channel.nack(message, false, false);
    }
  });

  console.log("RabbitMQ event consumer started");
}
