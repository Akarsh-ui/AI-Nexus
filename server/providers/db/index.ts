import { env } from '../../config/env.ts';
import type { IDatabaseProvider } from './DatabaseProvider.ts';
import { DevSqliteDatabaseProvider } from './DevSqliteDatabaseProvider.ts';
import { MongoDatabaseProvider } from './MongoDatabaseProvider.ts';

let cachedDbProvider: IDatabaseProvider | null = null;

export function getDatabaseProvider(): IDatabaseProvider {
  if (cachedDbProvider) return cachedDbProvider;

  cachedDbProvider =
    env.dbProvider === 'mongodb'
      ? new MongoDatabaseProvider()
      : new DevSqliteDatabaseProvider();

  return cachedDbProvider;
}

export type {
  AnalyticsData,
  ConversationRecord,
  ConversationSummaryRecord,
  IDatabaseProvider,
  MessageRecord,
  NewMessageInput,
  UserPreferencesRecord,
  UserRecord,
  UserSettingsUpdate,
} from './DatabaseProvider.ts';
