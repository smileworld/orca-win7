# Orca IDE — Windows 7 Port (`win7` branch)

This branch ports [Orca IDE](https://orca.dev/) v1.4.314 to **Windows 7 SP1 x64**. Upstream Orca
requires Windows 10/11 (Electron 45 / Node 24); this branch downgrades the runtime to the last
Windows-7-compatible Electron and shims the newer Node/Chromium APIs the app relies on.

> This is an unofficial, community-maintained port. It is not affiliated with or supported by
> the Orca team.

## What changed

| Area | Upstream | Win7 branch |
|---|---|---|
| Electron | 45.6.1 | **22.3.27** (last Electron supporting Win7; Node 16.17.1, Chromium 108, ABI 110) |
| React / renderer | React 19 | unchanged (Chromium API gaps polyfilled) |
| `node:sqlite` | Node 22 built-in | locally compiled `better-sqlite3` + a `node:sqlite` shim |
| Native helpers | Rust / Windows addons | skipped; JS-only fallback |
| PowerShell shell scripts | `-in` operator (PS 3.0+) | PS 2.0 compatible (`-contains`) **and** requires PowerShell 5.1 at runtime |
| `http.Server.closeAllConnections()` | Node 18.2+ built-in | polyfilled on Node 16 so "Share this computer / Create link" pairing works |

### Key files

- `electron.vite.config.ts` — `WIN7_POLYFILL_BANNER`, `WIN7_HTTP_COMPAT_BANNER`,
  `WIN7_FETCH_POLYFILL_BANNER`, `WIN7_RENDERER_POLYFILL_BANNER`. Injected via `output.banner`:
  `WIN7_HTTP_COMPAT_BANNER` adds `http.Server.prototype.closeAllConnections()` /
  `closeIdleConnections()` (Node 18.2+ APIs missing on Node 16) to main-process `packed-backend-*`,
  `main-lazy-*` and entry chunks only — worker chunks are excluded to preserve their byte budget.
  Without it, Orca's `ensureNetworkExposure()` → `widenWebSocketBind()` → `zMo().stop()` throws
  `TypeError: t.closeAllConnections is not a function` and "Share this computer → Create link"
  returns `available:false, reason:network_exposure_failed` before any port bind. The base banner:
  `Promise.withResolvers`, `Array.findLast*`, `toSorted`/`toReversed`, `Object.groupBy`,
  `Map.groupBy`, `structuredClone`, `URL.parse`, `AbortSignal.any`, `Headers`/`Request`/`Response`,
  `zlib.zstd*`, `os.availableParallelism`, `process.threadCpuUsage`, `AsyncLocalStorage.snapshot`,
  a `node:inspector/promises` stub, and a `node:sqlite` loader hook with `process.execPath` fallback.
- `native/better-sqlite3-win7/` — compiled `better_sqlite3.node` (Electron 22 ABI 110), the
  `node-sqlite-shim.js` (`DatabaseSync`/`StatementSync`/`backup` → better-sqlite3, with PRAGMA
  write-statement handling), and `electron22-compat.js` (`protocol.handle` → `registerBufferProtocol`).
- `config/electron-builder.config.cjs` — the `ORCA_WIN7=1` branch skips native rebuilds and
  before/after hooks, reuses the local Electron dist, embeds `node_modules`, and ships the sqlite
  shim under `resources/better-sqlite3-win7`.
- `src/main/sqlite/sync-database-runtime.ts` — `loadNodeSqlite()` resolves the shim via
  `globalThis.__orcaNodeSqlite` → `require('node:sqlite')` → `process.getBuiltinModule`.
- `src/main/startup/main-process-ipc-bootstrap.ts` — `app:prepareTerminalStartupRestoration` treats
  structured-session restoration as best-effort so a `RangeError` cannot boot the UI into
  degraded no-save mode.
- `src/renderer/src/startup/startup-degraded-recovery.ts` — `ORCA_WIN7_SUPPRESS_STARTUP_TOAST`
  suppresses the sticky "Session restore failed" toast in source. This was previously a manual
  patch on the compiled bundle that was lost on every rebuild; it is now reproducible.
- `config/build-plugins/main-chunk-budget-guard.ts` — watchdog worker closure budget raised to
  108 KB to accommodate the injected banner.
- `src/shared/shell/launch/agents/{codex,claude}-shell-function.ts` — PowerShell `-in` replaced
  with `-contains` for PS 2.0 compatibility.

## Prerequisites on the target Windows 7 machine

1. **Windows 7 SP1 x64** (the compiled `better_sqlite3.node` is x64 / ABI 110).
2. **PowerShell 5.1** — required because Orca's generated Codex/Claude shell functions use
   `-in` (and other PS 3.0+ syntax). Install via WMF 5.1 (`Win7AndW2K8R2-KB3191566-x64`).
   PS 2.0 will fail with `必须在“-”运算符的右侧提供值表达式`.
3. **.NET Framework 4.5.2+** (needed for WMF 5.1 and better-sqlite3).

## Building

```bash
pnpm install --config.engine-strict=false
# Build renderer/main/preload only (no native rebuild), then package:
pnpm run build:win7
```

The NSIS installer is produced in `dist/`. If native rebuild hooks fail on your host, the
`ORCA_WIN7=1` branch already disables them; you can also build the electron-vite output alone
with `ORCA_WIN7=1 pnpm run build:electron-vite`.

## Known limitations (non-fatal)

- **Daemon-backed persistent terminals unavailable** — the native helper is skipped, so Orca
  falls back to local PTYs. Terminals do not survive app quit.
- **External SQLite readers** (e.g. Codex/Cursor session stores opened by another process) may
  not see data due to the shim.
- Some network-facing features that depend on modern `fetch`/`URL` APIs degrade gracefully.

## Runtime verification checklist

After install, launch Orca and confirm in stderr diagnostics:

- `[startup] app-ready` present
- no `node:sqlite is unavailable`, no `ProfileStateRecoveryRequiredError`
- no `Session restore failed` toast, no `Cannot find package 'node-pty'`
- terminal opens (`conhost.exe` / `cmd.exe` processes appear)

Pairing / "Share this computer" check — via the runtime RPC (named pipe from
`%APPDATA%\orca\orca-runtime.json`), call `pairing.createOffer` with
`{ scope: 'runtime', rotate: true }` and the `authToken` from that file. Expect
`ok:true, result.available:true` and a `pairingUrl` / `endpoint` (e.g. `ws://<LAN-IP>:6768`);
`reason:network_exposure_failed` means the `closeAllConnections` shim did not load.

PowerShell check:

```powershell
$PSVersionTable.PSVersion.ToString()   # expect 5.1.x
$c = 'Application'; $c -in @('Application','ExternalScript')  # expect True
```
