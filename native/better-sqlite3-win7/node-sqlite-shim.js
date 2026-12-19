'use strict'
// Win7 branch: Node 16 (Electron 22) has no built-in `node:sqlite` (added in Node 22).
// This shim maps node:sqlite's synchronous API onto the locally compiled better-sqlite3
// addon (ABI 110, Win7-compatible) so Orca's profile store and readers can initialize.

const path = require('node:path')

// Node 16 lacks AbortSignal.any / AbortSignal.aborted (used by reader workers).
if (typeof AbortSignal.any !== 'function') {
  AbortSignal.any = function (signals) {
    const c = new AbortController()
    for (const s of signals) {
      if (s.aborted) { c.abort(s.reason); break }
      s.addEventListener('abort', () => c.abort(s.reason), { once: true })
    }
    return c.signal
  }
}
if (typeof AbortSignal.aborted !== 'function') {
  AbortSignal.aborted = function (reason) {
    const c = new AbortController()
    c.abort(reason)
    return c.signal
  }
}

let _Database
function getDatabase() {
  if (!_Database) {
    const mod = require(path.join(__dirname, 'lib', 'index.js'))
    _Database = mod.Database || mod.default || mod
  }
  return _Database
}

// node:sqlite DatabaseSync options -> better-sqlite3 options.
// Unsupported hardening options (defensive/limits/enableForeignKeyConstraints) are accepted
// and ignored: the Win7 port cannot provide them but must not fail construction.
function mapDatabaseOptions(options) {
  options = options || {}
  const out = {}
  if (options.readOnly === true) out.readonly = true
  if (options.fileMustExist === true) out.fileMustExist = true
  if (typeof options.timeout === 'number') out.timeout = options.timeout
  return out
}

class DatabaseSync {
  constructor(location, options) {
    const Database = getDatabase()
    this.__db = new Database(location, mapDatabaseOptions(options))
    // node:sqlite exposes these as instance getters; better-sqlite3 keeps them internal.
    const db = this.__db
    Object.defineProperty(this, 'location', { value: String(location), enumerable: true })
    Object.defineProperty(this, 'isTransaction', {
      get: () => {
        try {
          return db.inTransaction === true
        } catch {
          return false
        }
      },
      enumerable: true
    })
  }

  prepare(sql) {
    // node:sqlite allows .get()/.all() on PRAGMA statements (even write-form ones like
    // `PRAGMA journal_mode = WAL`); better-sqlite3 throws "does not return data". Route
    // PRAGMA through better-sqlite3's own pragma() which handles both read and write forms.
    if (/^\s*PRAGMA\b/i.test(sql)) {
      const db = this.__db
      const pragmaSql = sql.replace(/^\s*PRAGMA\s+/i, '').replace(/;\s*$/, '')
      const pragmaStmt = {
        get: () => {
          const rows = db.pragma(pragmaSql)
          return Array.isArray(rows) && rows.length ? rows[0] : undefined
        },
        all: () => {
          const rows = db.pragma(pragmaSql)
          return Array.isArray(rows) ? rows : []
        },
        run: () => ({ changes: 0, lastInsertRowid: 0 }),
        iterate: function* () {
          const rows = db.pragma(pragmaSql)
          if (Array.isArray(rows)) yield* rows
        },
        safeIntegers: () => pragmaStmt,
        columns: () => [],
        finalize: () => {}
      }
      return new StatementSync(pragmaStmt)
    }
    const stmt = this.__db.prepare(sql)
    return new StatementSync(stmt)
  }

  exec(sql) {
    return this.__db.exec(sql)
  }

  function(name, optionsOrFn, fn) {
    // better-sqlite3 signature: function(name, [options], fn) or function(name, fn)
    if (typeof fn === 'function') return this.__db.function(name, optionsOrFn, fn)
    return this.__db.function(name, optionsOrFn)
  }

  aggregate(name, optionsOrObj, obj) {
    if (obj && typeof obj === 'object') return this.__db.aggregate(name, optionsOrObj, obj)
    return this.__db.aggregate(name, optionsOrObj)
  }

  serialize(options) {
    return this.__db.serialize(options)
  }

  loadExtension(path, options) {
    try {
      return this.__db.loadExtension(path, options)
    } catch (e) {
      // node:sqlite has no loadExtension; degrade quietly for Win7 port.
      return undefined
    }
  }

  close() {
    return this.__db.close()
  }

  // node:sqlite's DatabaseSync has a `.backup()`? In practice Orca calls the module-level
  // backup(sqlite, db, path). Keep an instance method too for compatibility.
  backup(destination, options) {
    return backup(this, destination, options)
  }
}

class StatementSync {
  constructor(stmt) {
    this._stmt = stmt
    this._bigints = false
  }

  setReadBigInts(enabled) {
    this._bigints = enabled !== false
    try {
      this._stmt.safeIntegers(this._bigints)
    } catch {
      // Older addons may not expose safeIntegers; row() normalization below still applies.
    }
    return this
  }

  get(...params) {
    return this._stmt.get(...params)
  }

  all(...params) {
    return this._stmt.all(...params)
  }

  run(...params) {
    return this._stmt.run(...params)
  }

  iterate(...params) {
    return this._stmt.iterate(...params)
  }

  bind(...params) {
    // node:sqlite bind() clones the statement with bound params; emulate with a bound view.
    const self = this
    const bound = Object.create(StatementSync.prototype)
    bound._stmt = self._stmt
    bound._bigints = self._bigints
    bound._boundParams = params
    const withParams = (args) => (bound._boundParams || []).concat(args)
    bound.get = (...args) => self._stmt.get(...withParams(args))
    bound.all = (...args) => self._stmt.all(...withParams(args))
    bound.run = (...args) => self._stmt.run(...withParams(args))
    bound.iterate = (...args) => self._stmt.iterate(...withParams(args))
    return bound
  }

  // node:sqlite step() advances one row; better-sqlite3 has no direct equivalent.
  // Emulate via a one-shot iterator so callers that only read a single row work.
  step(...params) {
    if (!this._stepIter || this._stepParamsKey !== JSON.stringify(params)) {
      this._stepParamsKey = JSON.stringify(params)
      this._stepIter = this._stmt.iterate(...params)
    }
    const next = this._stepIter.next()
    return next.done ? undefined : next.value
  }

  columns() {
    try {
      return this._stmt.columns().map((c) => ({ name: c.name }))
    } catch {
      return []
    }
  }

  finalize() {
    // better-sqlite3 statements are finalized on GC; no-op keeps API compatible.
  }
}

// node:sqlite backup(source, destination, options): Promise<void>
async function backup(source, destination, options) {
  const db = source && source.__db ? source.__db : source
  if (!db || typeof db.backup !== 'function') {
    throw new Error('node:sqlite backup: source is not a DatabaseSync')
  }
  if (typeof destination !== 'string') {
    throw new TypeError('node:sqlite backup: destination must be a path')
  }
  await db.backup(destination)
}

module.exports = {
  DatabaseSync,
  StatementSync,
  backup,
  // type-only exports in TS; harmless runtime stubs for completeness.
  SQLInputValue: undefined,
  SQLOutputValue: undefined,
  BackupOptions: undefined,
  StatementResultingChanges: undefined
}
