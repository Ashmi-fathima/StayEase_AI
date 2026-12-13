
import * as amqp from "amqplib";

const RABBITMQ_URL = process.env.RABBITMQ_URL;
const QUEUE_NAME = "stayease.events";

let connection: amqp.ChannelModel | null = null;
let channel: amqp.ConfirmChannel | null = null;

export async function connectRabbitMQ(): Promise<void> {
  if (!RABBITMQ_URL) {
    throw new Error("RABBITMQ_URL is missing from environment variables");
  }

  try {
    const newConnection = await amqp.connect(RABBITMQ_URL);
    const newChannel = await newConnection.createConfirmChannel();

    await newChannel.assertQueue(QUEUE_NAME, {
      durable: true,
    });

    connection = newConnection;
    channel = newChannel;

    console.log("RabbitMQ connected successfully");
  } catch (error) {
    console.error("RabbitMQ connection failed:", error);
    throw error;
  }
}

export async function publishEvent(
  eventName: string,
  eventData: unknown
): Promise<void> {
  const activeChannel = channel;

  if (!activeChannel) {
    throw new Error("RabbitMQ channel is not connected");
  }

  const message = {
    eventName,
    eventData,
    timestamp: new Date().toISOString(),
  };

  activeChannel.sendToQueue(
    QUEUE_NAME,
    Buffer.from(JSON.stringify(message)),
    {
      persistent: true,
      contentType: "application/json",
    }
  );

  await activeChannel.waitForConfirms();
}

export async function closeRabbitMQ(): Promise<void> {
  try {
    const activeChannel = channel;
    const activeConnection = connection;

    channel = null;
    connection = null;

    if (activeChannel) {
      await activeChannel.close();
    }

    if (activeConnection) {
      await activeConnection.close();
    }

    console.log("RabbitMQ connection closed");
  } catch (error) {
    console.error("Error closing RabbitMQ connection:", error);
  }
}
