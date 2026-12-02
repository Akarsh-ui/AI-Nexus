import { AlertTriangle, Database, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

export function ConfigBanner() {
  const { health } = useAuth();

  if (!health) return null;
  const dbIssue = !health.dbConnected;
  const aiIssue = !health.aiConfigured;

  if (!dbIssue && !aiIssue) return null;

  return (
    <div
      role="alert"
      className="relative z-30 mx-auto max-w-7xl px-4 sm:px-6 pt-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl px-4 py-3 border border-amber-500/35 bg-amber-500/10 dark:bg-amber-950/40 backdrop-blur-md text-amber-950 dark:text-amber-100 text-xs sm:text-sm">
        <div className="flex items-start sm:items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5 sm:mt-0" />
          <div className="space-y-0.5">
            <p className="font-semibold">Environment Configuration Required</p>
            <p className="text-amber-900/80 dark:text-amber-200/80">
              {dbIssue && (
                <span className="inline-flex items-center gap-1 mr-3">
                  <Database className="w-3.5 h-3.5" />
                  <span>
                    {health.dbProvider === 'mongodb' && !health.mongoConfigured
                      ? 'MONGODB_URI is not set in local mode (required for user accounts and chat history).'
                      : 'Database connection is currently unavailable.'}
                  </span>
                </span>
              )}
              {aiIssue && (
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>GEMINI_API_KEY is not set (required for AI responses).</span>
                </span>
              )}
            </p>
          </div>
        </div>
        <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/25 whitespace-nowrap shrink-0 self-start sm:self-center">
          Configure in .env or Secrets
        </span>
      </div>
    </div>
  );
}
