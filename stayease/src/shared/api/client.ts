import { io } from "socket.io-client";

export const API_URL =
  "https://fluffy-halibut-7vrq64vwjvxq3pp5-4000.app.github.dev/api";

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return response.json();
}

// Socket.IO real-time connection
export const socket = io(
  API_URL.replace(/\/api$/, ""),
  {
    transports: ["websocket", "polling"],
    autoConnect: true,
  }
);