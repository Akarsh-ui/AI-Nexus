import { getDatabaseProvider } from '../providers/db/index.ts';

export async function connectDatabase(): Promise<boolean> {
  return getDatabaseProvider().connect();
}

export function isDatabaseConnected(): boolean {
  return getDatabaseProvider().isConnected();
}

export function getDatabaseError(): string | null {
  return getDatabaseProvider().getError();
}
