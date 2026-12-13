import type { Server } from "socket.io";

const samples: { at: number; status: number; ms: number }[] = [];
const active = new Set<string>();
export const alerts: { type: string; message: string; at: string }[] = [];

export function recordRequest(status: number, ms: number) {
  samples.push({ at: Date.now(), status, ms });
}

export function windowStats() {
  while (samples.length && samples[0].at < Date.now() - 60000) samples.shift();
  const n = samples.length;
  return {
    requestsLastMinute: n,
    errorRate: n ? samples.filter((s) => s.status >= 500).length / n : 0,
    averageLatencyMs: n ? Math.round(samples.reduce((a, s) => a + s.ms, 0) / n) : 0,
  };
}

function setAlert(io: Server, type: string, firing: boolean, message: string) {
  if (firing === active.has(type)) return;
  firing ? active.add(type) : active.delete(type);
  const alert = { type, message: firing ? message : "Resolved: " + type, at: new Date().toISOString() };
  alerts.unshift(alert);
  alerts.length = Math.min(alerts.length, 50);
  console.error("[ALERT] " + alert.message);
  io.emit("system:alert", alert);
}

export function startMonitor(io: Server, checks: Record<string, () => Promise<unknown>>) {
  const latencyLimit = Number(process.env.ALERT_LATENCY_MS) || 1000;
  setInterval(async () => {
    const s = windowStats();
    setAlert(io, "error-rate", s.errorRate > 0.1, "High error rate");
    setAlert(io, "latency", s.averageLatencyMs > latencyLimit, "High latency: " + s.averageLatencyMs + "ms");
    for (const [name, check] of Object.entries(checks)) {
      const down = await check().then(() => false, () => true);
      setAlert(io, name + "-down", down, name + " is unreachable");
    }
  }, 10000);
}
