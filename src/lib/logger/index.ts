import { prisma } from "../db/client";

export type LogLevel = "info" | "warn" | "error";

/**
 * Logs to console immediately (so `npx tsx` runs are observable live) and
 * persists to AnalysisLog so the dashboard can show run history/logs without
 * needing to tail a file (section 27: logs visible in UI or accessible
 * locally).
 */
export class RunLogger {
  constructor(private readonly analysisRunId: string) {}

  async info(message: string): Promise<void> {
    await this.log("info", message);
  }

  async warn(message: string): Promise<void> {
    await this.log("warn", message);
  }

  async error(message: string): Promise<void> {
    await this.log("error", message);
  }

  private async log(level: LogLevel, message: string): Promise<void> {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [${level.toUpperCase()}] ${message}`);
    await prisma.analysisLog.create({
      data: { analysisRunId: this.analysisRunId, level, message },
    });
  }
}
