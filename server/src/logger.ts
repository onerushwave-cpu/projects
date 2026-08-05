type Level = 'debug' | 'info' | 'warn' | 'error'

const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 }
const threshold = LEVELS[(process.env.LOG_LEVEL as Level) ?? 'info'] ?? LEVELS.info

/** Anything that looks like a phone number gets partially masked in logs. */
function maskPhones(input: string): string {
  return input.replace(/(\+?\d{1,3})?(\d{3})[\s.-]?(\d{3})[\s.-]?(\d{4})/g, (_m, cc, a) => `${cc ?? ''}${a}•••••••`)
}

function emit(level: Level, scope: string, msg: string, extra?: Record<string, unknown>) {
  if (LEVELS[level] < threshold) return
  const line = {
    t: new Date().toISOString(),
    level,
    scope,
    msg: maskPhones(msg),
    ...(extra ?? {}),
  }
  const out = level === 'error' || level === 'warn' ? process.stderr : process.stdout
  out.write(JSON.stringify(line) + '\n')
}

export function logger(scope: string) {
  return {
    debug: (msg: string, extra?: Record<string, unknown>) => emit('debug', scope, msg, extra),
    info: (msg: string, extra?: Record<string, unknown>) => emit('info', scope, msg, extra),
    warn: (msg: string, extra?: Record<string, unknown>) => emit('warn', scope, msg, extra),
    error: (msg: string, extra?: Record<string, unknown>) => emit('error', scope, msg, extra),
    child: (sub: string) => logger(`${scope}:${sub}`),
  }
}

export type Logger = ReturnType<typeof logger>
