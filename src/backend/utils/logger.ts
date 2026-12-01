import {redactSecrets} from '../config/env';

type LogLevel = 'info' | 'warn' | 'error';

function formatLog(level: LogLevel, scope: string, message: string, meta?: Record<string, unknown>) {
  const safeMessage = redactSecrets(message);
  const safeMeta = meta
    ? JSON.parse(redactSecrets(JSON.stringify(meta)))
    : undefined;

  const entry = {
    ts: new Date().toISOString(),
    level,
    scope,
    message: safeMessage,
    ...(safeMeta ? {meta: safeMeta} : {}),
  };

  if (level === 'error') {
    console.error(JSON.stringify(entry));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}

export const logger = {
  info: (scope: string, message: string, meta?: Record<string, unknown>) =>
    formatLog('info', scope, message, meta),
  warn: (scope: string, message: string, meta?: Record<string, unknown>) =>
    formatLog('warn', scope, message, meta),
  error: (scope: string, message: string, meta?: Record<string, unknown>) =>
    formatLog('error', scope, message, meta),
};
