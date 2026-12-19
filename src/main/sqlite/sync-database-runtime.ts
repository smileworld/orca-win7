import type { backup, DatabaseSync } from 'node:sqlite'
import { hasNodeSqliteReaderApi } from './node-sqlite-reader-api'

const AGGREGATE_STAR = /\(\s*\*\s*\)/g
const PRAGMA_STATEMENT = /^\s*PRAGMA\b/i
const CACHEABLE_READ_ONLY_PRAGMA =
  /^\s*PRAGMA\s+(?:[A-Za-z_][A-Za-z0-9_]*\.)?(?:data_version|schema_version|user_version|freelist_count|page_count|journal_mode)\s*;?\s*$/i

// Reused wildcard rows can retain stale column names after DDL; mutating PRAGMAs are one-shot.
export function isStatementCacheable(sql: string): boolean {
  if (PRAGMA_STATEMENT.test(sql)) {
    return CACHEABLE_READ_ONLY_PRAGMA.test(sql)
  }
  return !sql.replace(AGGREGATE_STAR, '').includes('*')
}

export function loadNodeSqlite(): unknown {
  // Win7 branch: Electron 22 ships Node 16, which has no native `node:sqlite` and no
  // `process.getBuiltinModule`. The Win7 banner installs a better-sqlite3 shim and
  // exposes it on globalThis.__orcaNodeSqlite as the authoritative source, because the
  // process.getBuiltinModule / Module._load patches can be clobbered when several chunks
  // re-patch them at different times. Read the global first, then require(), then the
  // native getBuiltinModule. On stock Node 22+ none of the Win7 hooks exist and the
  // native getBuiltinModule path is used unchanged, so this is behaviour-preserving.
  const g = globalThis as unknown as { __orcaNodeSqlite?: unknown }
  if (g.__orcaNodeSqlite !== undefined && g.__orcaNodeSqlite !== null) {
    return g.__orcaNodeSqlite
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const viaRequire = require('node:sqlite')
    if (viaRequire !== undefined && viaRequire !== null) {
      return viaRequire
    }
  } catch {
    // Fall through to getBuiltinModule (stock older runtimes where require throws).
  }
  return typeof process.getBuiltinModule === 'function'
    ? process.getBuiltinModule('node:sqlite')
    : undefined
}

function hasFunctionProperty<K extends string>(
  value: unknown,
  key: K
): value is Record<K, (...args: never[]) => unknown> {
  return (
    typeof value === 'object' && value !== null && typeof Reflect.get(value, key) === 'function'
  )
}

function hasDatabaseSync(value: unknown): value is { DatabaseSync: typeof DatabaseSync } {
  return hasFunctionProperty(value, 'DatabaseSync')
}

// Node 18 SSH companions import this module without opening SQLite.
export function loadDatabaseSync(): typeof DatabaseSync {
  const sqlite = loadNodeSqlite()
  if (!hasDatabaseSync(sqlite)) {
    throw new Error('node:sqlite is unavailable in this Node.js runtime')
  }
  return sqlite.DatabaseSync
}

export function hasBackup(value: unknown): value is { backup: typeof backup } {
  return hasFunctionProperty(value, 'backup')
}

export function isSqliteAvailable(): boolean {
  try {
    return hasNodeSqliteReaderApi(loadNodeSqlite())
  } catch {
    return false
  }
}

type BunGcHost = { gc: (sync?: boolean) => void }

function hasBunGcHost(value: unknown): value is { Bun: BunGcHost } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'Bun' in value &&
    hasFunctionProperty(value.Bun, 'gc')
  )
}

export function runBunSyncGc(): void {
  const root: unknown = globalThis
  if (hasBunGcHost(root)) {
    root.Bun.gc(true)
  }
}
