import { appendFile } from 'node:fs/promises';
import { config } from './config.ts';

export async function audit(event: string, data: Record<string, unknown>): Promise<void> {
  const line = JSON.stringify({ at: new Date().toISOString(), event, ...data });
  await appendFile(config.auditLogPath, line + '\n', 'utf8');
}
