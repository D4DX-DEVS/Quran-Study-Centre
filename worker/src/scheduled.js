// Cron entry point (see [triggers] in wrangler.toml).
import { sweepHallTickets } from "./controllers/hallTicket.js";

export async function runScheduled() {
  await sweepHallTickets();
}
