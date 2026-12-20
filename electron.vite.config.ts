import { markdownParserAliases } from './config/build-plugins/markdown-parser-exports'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { defineConfig, type UserConfig } from 'electron-vite'
import { Features } from 'lightningcss'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createInheritedOrcaIdentityFirstGuardPlugin } from './config/build-plugins/inherited-orca-identity-banner'
import { createMainCjsEntryShimPlugin } from './config/build-plugins/main-cjs-entry-shim'
import { createMainChunkBudgetGuardPlugin } from './config/build-plugins/main-chunk-budget-guard'
import { createMainChunkGrouping } from './config/build-plugins/main-chunk-groups'
import { createMainEntryPostBanner } from './config/build-plugins/main-entry-post-banner'
import { createDarkBuildMarkerPlugin } from './config/build-plugins/dark-build-marker'
import {
  createSandboxedScriptBundlesPlugin,
  ONE_BYTE_UNMINIFIED_OUTPUT
} from './config/build-plugins/sandboxed-script-bundles'
import { createMainLocaleSubsetPlugin } from './config/build-plugins/main-locale-subset'
import { createMainEnglishSourceGuardPlugin } from './config/build-plugins/main-english-source-guard'
import { createSucraseUnusedTransformersPlugin } from './config/build-plugins/sucrase-unused-transformers'
import { createKatexWoff2OnlyPlugin } from './config/build-plugins/katex-woff2-only'
import { createRendererCssSupportedFallbacksPlugin } from './config/build-plugins/renderer-css-supported-fallbacks'
import { createMinifyLocaleJsonPlugin } from './config/build-plugins/minify-locale-json'
import { createPdfjsViewerAssetsPlugin } from './config/build-plugins/pdfjs-viewer-assets'

// Win7 branch: Electron 22 ships Node 16. Prepend these shims to every main
// chunk so startup code that runs before src/main/index.ts can use them too.
const WIN7_POLYFILL_BANNER = `
if(typeof Promise.withResolvers!=="function")Object.defineProperty(Promise,"withResolvers",{configurable:true,writable:true,value:function(){var a,b,c=new Promise(function(d,e){a=d;b=e});return{promise:c,resolve:a,reject:b}}});
if(typeof Array.prototype.findLast!=="function")Object.defineProperty(Array.prototype,"findLast",{configurable:true,writable:true,value:function(f){for(var i=this.length-1;i>=0;i--)if(f(this[i],i,this))return this[i]}});
if(typeof Array.prototype.findLastIndex!=="function")Object.defineProperty(Array.prototype,"findLastIndex",{configurable:true,writable:true,value:function(f){for(var i=this.length-1;i>=0;i--)if(f(this[i],i,this))return i;return -1}});
if(typeof Array.prototype.toSorted!=="function")Object.defineProperty(Array.prototype,"toSorted",{configurable:true,writable:true,value:function(f){return this.slice().sort(f)}});
if(typeof Array.prototype.toReversed!=="function")Object.defineProperty(Array.prototype,"toReversed",{configurable:true,writable:true,value:function(){return this.slice().reverse()}});
if(typeof Object.groupBy!=="function")Object.defineProperty(Object,"groupBy",{configurable:true,writable:true,value:function(a,f){var r={},i=0;for(var x of a){var k=f(x,i++);(r[k]||(r[k]=[])).push(x)}return r}});
if(typeof Map.groupBy!=="function")Object.defineProperty(Map,"groupBy",{configurable:true,writable:true,value:function(a,f){var r=new Map(),i=0;for(var x of a){var k=f(x,i++);if(!r.has(k))r.set(k,[]);r.get(k).push(x)}return r}});
if(typeof globalThis.structuredClone!=="function")globalThis.structuredClone=function(v){return v===undefined?undefined:JSON.parse(JSON.stringify(v))};
if(typeof URL.parse!=="function")URL.parse=function(u,b){try{return new URL(u,b)}catch(e){return null}};if(typeof URL.canParse!=="function")URL.canParse=function(u,b){try{new URL(u,b);return true}catch(e){return false}};
if(typeof AbortSignal.any!=="function")AbortSignal.any=function(signals){var c=new AbortController();for(var s of signals){if(s.aborted){c.abort(s.reason);break}s.addEventListener("abort",function(){c.abort(s.reason)},{once:true})}return c.signal};if(typeof AbortSignal.aborted!=="function")AbortSignal.aborted=function(r){var c=new AbortController();c.abort(r);return c.signal};
if(typeof process.threadCpuUsage!=="function")process.threadCpuUsage=function(){return{user:0,system:0,userHrTime:[0,0],systemHrTime:[0,0]}};
if(typeof require("node:os").availableParallelism!=="function")require("node:os").availableParallelism=function(){return require("node:os").cpus().length||1};
if(typeof require("node:async_hooks").AsyncLocalStorage.snapshot!=="function")require("node:async_hooks").AsyncLocalStorage.snapshot=function(){return function(f){return f.apply(this,Array.prototype.slice.call(arguments,1))}};
;(function(){var M=require("node:module"),old=M._load;M._load=function(id){if(id==="node:inspector/promises"||id==="inspector/promises"){function Session(){}Session.prototype.connect=function(){};Session.prototype.disconnect=function(){};Session.prototype.post=function(){return Promise.resolve({profile:{head:{id:1,callFrame:{functionName:"",url:"",lineNumber:0,columnNumber:0},children:[],hitCount:0,positionTicks:[]}}})};return{Session:Session}}return old.apply(this,arguments)}})();
;(function(){var F=require("node:fs"),P=require("node:path"),c=[];if(process.resourcesPath)c.push(P.join(process.resourcesPath,"better-sqlite3-win7","node-sqlite-shim.js"));try{if(process.execPath)c.push(P.join(P.dirname(process.execPath),"resources","better-sqlite3-win7","node-sqlite-shim.js"))}catch(e){}c.push(P.join(process.cwd(),"native","better-sqlite3-win7","node-sqlite-shim.js"));c.push(P.join(process.cwd(),"resources","better-sqlite3-win7","node-sqlite-shim.js"));var sp;for(var i=0;i<c.length;i++){try{if(F.existsSync(c[i])){sp=c[i];break}}catch(e){}}if(!sp){try{globalThis.__orcaSqliteLookupFailed=1}catch(e){};return}var s;function L(){return s||(s=require(sp))}try{globalThis.__orcaNodeSqlite=L()}catch(e){}var M=require("node:module"),o=M._load;M._load=function(id){if(id==="node:sqlite"||id==="sqlite")return L();return o.apply(this,arguments)};var g=process.getBuiltinModule;process.getBuiltinModule=function(id){return id==="node:sqlite"||id==="sqlite"?L():g?g.apply(this,arguments):undefined}})();
;(function(){try{var F=require("node:fs"),P=require("node:path"),p;if(process.resourcesPath)p=P.join(process.resourcesPath,"better-sqlite3-win7","electron22-compat.js");if(!p||!F.existsSync(p))p=P.join(process.cwd(),"native","better-sqlite3-win7","electron22-compat.js");if(F.existsSync(p))require(p).install()}catch(e){}})();
if(typeof globalThis.Headers!=="function"){(function(){function Headers(init){var m=new Map();this._m=m;if(init){if(init.rawHeaders){for(var i=0;i<init.rawHeaders.length;i+=2)m.set(String(init.rawHeaders[i]).toLowerCase(),String(init.rawHeaders[i+1]))}else if(typeof init.forEach==="function"){init.forEach(function(v,k){m.set(String(k).toLowerCase(),String(v))})}else if(init instanceof Headers){init.forEach(function(v,k){m.set(k,v)})}else{Object.keys(init).forEach(function(k){m.set(k.toLowerCase(),String(init[k]))})}}}Headers.prototype.append=function(k,v){var key=String(k).toLowerCase(),old=this._m.get(key);this._m.set(key,old?old+", "+v:String(v))};Headers.prototype.set=function(k,v){this._m.set(String(k).toLowerCase(),String(v))};Headers.prototype.get=function(k){return this._m.has(String(k).toLowerCase())?this._m.get(String(k).toLowerCase()):null};Headers.prototype.has=function(k){return this._m.has(String(k).toLowerCase())};Headers.prototype.delete=function(k){this._m.delete(String(k).toLowerCase())};Headers.prototype.forEach=function(f,t){this._m.forEach(function(v,k){f.call(t,v,k,this)},this)};Headers.prototype.entries=function(){return this._m.entries()};Headers.prototype.keys=function(){return this._m.keys()};Headers.prototype.values=function(){return this._m.values()};Headers.prototype[Symbol.iterator]=function(){return this._m[Symbol.iterator]()};Object.defineProperty(Headers.prototype,"rawHeaders",{get:function(){var a=[];this._m.forEach(function(v,k){a.push(k,v)});return a}});globalThis.Headers=Headers})()}
`

// [orca-win7] Node 16 lacks http.Server.closeAllConnections()/closeIdleConnections() (Node 18.2+).
// Orca runtime pairing calls server.closeAllConnections() in widenWebSocketBind stop(); without
// this shim that throws TypeError and pairing fails at reason=network_exposure_failed. Only the
// main-process entry/backend/agent chunks need it; keeping it off workers preserves their byte budget.
const WIN7_HTTP_COMPAT_BANNER = `
(function(){try{var e=require("node:http"),c=e.Server&&e.Server.prototype;c&&(typeof c.closeAllConnections!="function"&&(c.closeAllConnections=function(){var o=this._connections!==void 0?this._connections:this.connections||0;try{if(typeof this.getConnections=="function"&&o===0)return}catch{}var n=this._sockets;if(n&&typeof n.forEach=="function")n.forEach(function(t){try{t.destroy()}catch{}});else if(n&&typeof n=="object")Object.keys(n).forEach(function(t){try{var i=n[t];i&&i.destroy&&i.destroy()}catch{}});else if(this._handle&&this._handle.close&&this.close)try{this.close()}catch{}}),typeof c.closeIdleConnections!="function"&&(c.closeIdleConnections=function(){var o=this._sockets;o&&typeof o.forEach=="function"&&o.forEach(function(n){try{n&&!n.localPort&&n.destroy&&n.destroy()}catch{}})})),typeof e.closeAllConnections!="function"&&(e.closeAllConnections=function(o){try{o&&o.closeAllConnections&&o.closeAllConnections()}catch{}}),typeof e.closeIdleConnections!="function"&&(e.closeIdleConnections=function(o){try{o&&o.closeIdleConnections&&o.closeIdleConnections()}catch{}})}catch{}})();
`
// Win7 branch: Electron 22 ships Chromium 108, which lacks several ES2023/ES2024 helpers the
// renderer uses. Inject these into every renderer/worker chunk so the UI does not throw at load.
const WIN7_RENDERER_POLYFILL_BANNER = `
if(typeof Promise.withResolvers!=="function")Promise.withResolvers=function(){var a,b,c=new Promise(function(d,e){a=d;b=e});return{promise:c,resolve:a,reject:b}};
if(typeof Array.prototype.findLast!=="function")Array.prototype.findLast=function(f){for(var i=this.length-1;i>=0;i--)if(f(this[i],i,this))return this[i]};
if(typeof Array.prototype.findLastIndex!=="function")Array.prototype.findLastIndex=function(f){for(var i=this.length-1;i>=0;i--)if(f(this[i],i,this))return i;return -1};
if(typeof Array.prototype.toSorted!=="function")Array.prototype.toSorted=function(f){return this.slice().sort(f)};
if(typeof Array.prototype.toReversed!=="function")Array.prototype.toReversed=function(){return this.slice().reverse()};
if(typeof Object.groupBy!=="function")Object.groupBy=function(a,f){var r={},i=0;for(var x of a){var k=f(x,i++);(r[k]||(r[k]=[])).push(x)}return r};
if(typeof Map.groupBy!=="function")Map.groupBy=function(a,f){var r=new Map(),i=0;for(var x of a){var k=f(x,i++);if(!r.has(k))r.set(k,[]);r.get(k).push(x)}return r};
if(typeof URL.parse!=="function")URL.parse=function(u,b){try{return new URL(u,b)}catch(e){return null}};
if(typeof URL.canParse!=="function")URL.canParse=function(u,b){try{new URL(u,b);return true}catch(e){return false}};
if(typeof AbortSignal.any!=="function")AbortSignal.any=function(signals){var c=new AbortController();for(var s of signals){if(s.aborted){c.abort(s.reason);break}s.addEventListener("abort",function(){c.abort(s.reason)},{once:true})}return c.signal};
`

// Win7 branch: Node 16 has no global Request/Response/Blob. The bundled agent SDK declares
// `class extends global.Request` and `new global.Response(...)` at module load, so those must be
// constructible and extendable before the chunk evaluates. Only backend/agent chunks need these;
// injecting them into every worker would blow the small worker byte budgets, so banner() below
// prepends this segment selectively.
const WIN7_FETCH_POLYFILL_BANNER = `
if(typeof globalThis.Blob!=="function"){try{globalThis.Blob=require("node:buffer").Blob}catch(e){function B(a,o){this._a=a||[];this.type=(o&&o.type)||"";this.size=this._a.length}B.prototype.arrayBuffer=function(){return Promise.resolve(new ArrayBuffer(0))};B.prototype.text=function(){return Promise.resolve("")};globalThis.Blob=B}}
if(typeof globalThis.Request!=="function"){globalThis.Request=function Request(input,init){init=init||{};var u=typeof input==="string"?input:(input&&input.url)||String(input);this.url=u;this.method=String(init.method||(input&&input.method)||"GET").toUpperCase();this.headers=typeof globalThis.Headers==="function"?new globalThis.Headers(init.headers||(input&&input.headers)):(init.headers||{});this.body=init.body||null;this.signal=init.signal||null;this.duplex=init.duplex;this.bodyUsed=false};globalThis.Request.prototype.clone=function(){return new globalThis.Request(this.url,{method:this.method,headers:this.headers,body:this.body,signal:this.signal})};globalThis.Request.prototype.arrayBuffer=function(){return Promise.resolve(new ArrayBuffer(0))};globalThis.Request.prototype.text=function(){return Promise.resolve("")};globalThis.Request.prototype.json=function(){return Promise.resolve({})};globalThis.Request.prototype.formData=function(){return Promise.resolve(null)};globalThis.Request.prototype.blob=function(){return Promise.resolve(null)}}
if(typeof globalThis.Response!=="function"){globalThis.Response=function Response(body,init){init=init||{};this.status=init.status||200;this.statusText=init.statusText||"";this.headers=typeof globalThis.Headers==="function"?new globalThis.Headers(init.headers):(init.headers||{});this.body=body||null;this.url=init.url||"";this.redirected=Boolean(init.redirected);this.type=init.type||"default";this.bodyUsed=false};Object.defineProperty(globalThis.Response.prototype,"ok",{get:function(){return this.status>=200&&this.status<300}});globalThis.Response.prototype.clone=function(){return new globalThis.Response(this.body,{status:this.status,statusText:this.statusText,headers:this.headers})};globalThis.Response.prototype.arrayBuffer=function(){return Promise.resolve(new ArrayBuffer(0))};globalThis.Response.prototype.text=function(){return Promise.resolve("")};globalThis.Response.prototype.json=function(){return Promise.resolve({})};globalThis.Response.prototype.formData=function(){return Promise.resolve(null)};globalThis.Response.prototype.blob=function(){return Promise.resolve(null)};globalThis.Response.error=function(){return new globalThis.Response(null,{status:0})};globalThis.Response.redirect=function(u,s){return new globalThis.Response(null,{status:s||302,headers:{location:u}})};globalThis.Response.json=function(d,i){return new globalThis.Response(JSON.stringify(d),{status:200,headers:{"content-type":"application/json"}})}}
// Win7 branch: Node 16 zlib has no zstdCompress/zstdDecompress (added in Node 22). The agent SDK
// calls util.promisify(zlib.zstdCompress) at module load, so undefined throws ERR_INVALID_ARG_TYPE.
// Provide no-op pass-throughs: cached payloads stay uncompressed but remain readable (z1: prefix).
;(function(){try{var Z=require("node:zlib");if(typeof Z.zstdCompress!=="function")Z.zstdCompress=function(input,opts,cb){if(typeof opts==="function"){cb=opts;opts=undefined}var out=Buffer.isBuffer(input)?input:Buffer.from(input);cb(null,out)};if(typeof Z.zstdDecompress!=="function")Z.zstdDecompress=function(input,opts,cb){if(typeof opts==="function"){cb=opts;opts=undefined}var out=Buffer.isBuffer(input)?input:Buffer.from(input);cb(null,out)}}catch(e){}})();
`
import { createInlinedWasmAssetsPlugin } from './config/build-plugins/inlined-wasm-assets'
import { createPierreHighlightsCoreAliasPlugin } from './config/build-plugins/pierre-highlights-core-alias'
import { createPierreDiffsShikiStubPlugin } from './config/build-plugins/pierre-diffs-shiki-stub'
import { createProcessHostDevRebuildPlugin } from './config/build-plugins/process-host-dev-rebuild'
import { createViteCacheRetentionPlugin } from './config/build-plugins/vite-cache-retention'
import { MAIN_BUILD_ENTRY_POINTS } from './config/build-plugins/main-build-entry-points'
import { createPlainNodeEntryGuardPlugin } from './config/build-plugins/plain-node-entry-guard'
import { createDevServeConfig } from './config/build-plugins/dev-serve-config'
import {
  ignoreIneffectiveDynamicImport,
  RENDERER_CHUNK_SIZE_WARNING_LIMIT_KB
} from './config/build-plugins/rollup-warning-filter'
import { reactPluginOptions } from './config/build-plugins/react-compiler'
import { BUNDLED_MAIN_DEPENDENCIES } from './config/build-plugins/bundled-main-dependencies'
import { resolveBuildSourceCommit } from './config/scripts/build-identity/build-source-commit.mjs'

// Official CI alone injects ORCA_BUILD_IDENTITY (stable|rc) and ORCA_POSTHOG_WRITE_KEY secrets; other builds substitute literal null.
// Compile-time substitution gates telemetry at module load without runtime env fallback; declarations live in src/types/build-constants.d.ts.
const orcaBuildIdentity = process.env.ORCA_BUILD_IDENTITY
const ORCA_BUILD_IDENTITY_LITERAL =
  orcaBuildIdentity === 'stable' || orcaBuildIdentity === 'rc'
    ? JSON.stringify(orcaBuildIdentity)
    : 'null'
const orcaPostHogWriteKey = process.env.ORCA_POSTHOG_WRITE_KEY
const ORCA_POSTHOG_WRITE_KEY_LITERAL =
  typeof orcaPostHogWriteKey === 'string' && orcaPostHogWriteKey.length > 0
    ? JSON.stringify(orcaPostHogWriteKey)
    : 'null'
const orcaDiagnosticsTokenUrl = process.env.ORCA_DIAGNOSTICS_TOKEN_URL
const ORCA_DIAGNOSTICS_TOKEN_URL_LITERAL =
  typeof orcaDiagnosticsTokenUrl === 'string' && orcaDiagnosticsTokenUrl.length > 0
    ? JSON.stringify(orcaDiagnosticsTokenUrl)
    : 'null'

const { darkBuildDefines }: { darkBuildDefines: () => Record<string, string> } = createRequire(
  import.meta.url
)('./config/dark-build-switches.cjs')
const DARK_BUILD_DEFINES = darkBuildDefines()

// Pin official skill installs to the bundled commit on every channel; main installs, renderer prints the command.
const ORCA_BUILD_COMMIT_LITERAL = JSON.stringify(resolveBuildSourceCommit())

function createStartupDiagnosticsBanner(chunkName: string): string {
  return `
;(() => {
  const env = typeof process !== 'undefined' ? process.env : undefined
  const mode = env?.ORCA_STARTUP_DIAGNOSTICS
  if (mode !== '1' && mode !== 'trace') {
    return
  }
  const safeJson = (value) => {
    try {
      return JSON.stringify(value)
    } catch {
      return '"<unserializable>"'
    }
  }
  let diagnosticFileDescriptor
  let closeSync, openSync, writeSync
  try {
    const fs = require('node:fs')
    closeSync = fs.closeSync
    openSync = fs.openSync
    writeSync = fs.writeSync
  } catch {
    closeSync = undefined
    openSync = undefined
    writeSync = undefined
  }
  const diagnosticFile = env?.ORCA_STARTUP_DIAGNOSTICS_FILE
  if (typeof diagnosticFile === 'string' && diagnosticFile.length > 0 && typeof openSync === 'function') {
    try {
      diagnosticFileDescriptor = openSync(diagnosticFile, 'a', 0o600)
    } catch {
      diagnosticFileDescriptor = undefined
    }
  }
  const writeLine = (message) => {
    try {
      const line = message.endsWith('\\n') ? message : message + '\\n'
      if (typeof writeSync === 'function') {
        writeSync(2, line)
        if (typeof diagnosticFileDescriptor === 'number') {
          writeSync(diagnosticFileDescriptor, line)
        }
      }
    } catch {
      // Diagnostics must never affect startup.
    }
  }
  const chunkName = ${JSON.stringify(chunkName)}
  writeLine('[bootstrap] bundle-enter chunk=' + safeJson(chunkName) + ' pid=' + process.pid + ' ppid=' + process.ppid + ' execPath=' + safeJson(process.execPath) + ' argv=' + safeJson(process.argv) + ' electronRunAsNode=' + safeJson(env?.ELECTRON_RUN_AS_NODE ?? null))
  if (!globalThis.__ORCA_BOOTSTRAP_EXIT_LOG_INSTALLED__) {
    globalThis.__ORCA_BOOTSTRAP_EXIT_LOG_INSTALLED__ = true
    process.once('exit', (code) => {
      writeLine('[bootstrap] process-exit code=' + code)
      if (typeof closeSync === 'function' && typeof diagnosticFileDescriptor === 'number') {
        try {
          closeSync(diagnosticFileDescriptor)
        } catch {
          // Diagnostics must never affect shutdown.
        }
      }
    })
    process.on('uncaughtExceptionMonitor', (error, origin) => {
      const message = error && typeof error === 'object' && 'stack' in error ? error.stack : error
      writeLine('[bootstrap] uncaught-exception origin=' + safeJson(origin) + ' error=' + safeJson(String(message)))
    })
    process.on('unhandledRejection', (reason) => {
      const message = reason && typeof reason === 'object' && 'stack' in reason ? reason.stack : reason
      writeLine('[bootstrap] unhandled-rejection error=' + safeJson(String(message)))
    })
  }
  if (mode === 'trace' && !globalThis.__ORCA_BOOTSTRAP_REQUIRE_TRACE_INSTALLED__) {
    globalThis.__ORCA_BOOTSTRAP_REQUIRE_TRACE_INSTALLED__ = true
    try {
      const Module = require('node:module')
      const originalLoad = Module._load
      const parsedTraceLimit = Number(env?.ORCA_STARTUP_DIAGNOSTICS_TRACE_LIMIT ?? 20000)
      const traceLimit = Number.isFinite(parsedTraceLimit) && parsedTraceLimit > 0 ? parsedTraceLimit : 20000
      let traceLineCount = 0
      let traceLimitReported = false
      const writeTraceLine = (message) => {
        if (traceLineCount >= traceLimit) {
          if (!traceLimitReported) {
            traceLimitReported = true
            writeLine('[bootstrap] require-trace-limit-reached limit=' + safeJson(traceLimit))
          }
          return
        }
        traceLineCount += 1
        writeLine(message)
      }
      Module._load = function (request, parent, isMain) {
        const parentName = parent && parent.filename ? parent.filename : null
        writeTraceLine('[bootstrap] require-start request=' + safeJson(request) + ' parent=' + safeJson(parentName) + ' isMain=' + safeJson(Boolean(isMain)))
        try {
          const result = Reflect.apply(originalLoad, this, arguments)
          writeTraceLine('[bootstrap] require-ok request=' + safeJson(request))
          return result
        } catch (error) {
          const message = error && typeof error === 'object' && 'stack' in error ? error.stack : error
          writeTraceLine('[bootstrap] require-error request=' + safeJson(request) + ' error=' + safeJson(String(message)))
          throw error
        }
      }
    } catch (error) {
      writeLine('[bootstrap] require-trace-install-error error=' + safeJson(String(error)))
    }
  }
})();
`
}

// Dev-only unminified main bundle exposes function names in V8 profiles; releases and pnpm build never read this flag.
const MAIN_MINIFY: 'oxc' | false = process.env.ORCA_UNMINIFIED_MAIN === '1' ? false : 'oxc'
const mainChunkGrouping = createMainChunkGrouping()

export const electronViteConfig: UserConfig = {
  main: {
    // A Vite `pre` plugin: Rollup-level plugins only see ids Vite's resolver leaves unresolved.
    plugins: [createSucraseUnusedTransformersPlugin()],
    build: {
      // Use Rolldown’s in-process oxc minifier; esbuild mode depends on an undeclared hoisted package.
      minify: MAIN_MINIFY,
      // Hidden maps omit sourceMappingURL because packaging strips them; release CI uploads maps for crash decoding.
      sourcemap: 'hidden',
      // Local builds and PR fixtures skip hidden maps unless opted in; official releases always retain them.
      ...(orcaBuildIdentity !== 'stable' &&
      orcaBuildIdentity !== 'rc' &&
      process.env.ORCA_MAIN_SOURCEMAPS !== '1'
        ? { sourcemap: false }
        : {}),
      // Forked daemon-entry.js must be unpacked; its Node resolver cannot reach app.asar, and startup-critical JS must survive partial Windows resource copies.
      externalizeDeps: {
        exclude: [...BUNDLED_MAIN_DEPENDENCIES]
      },
      rollupOptions: {
        input: MAIN_BUILD_ENTRY_POINTS,
        onwarn: ignoreIneffectiveDynamicImport,
        // CLI builds replace exported entries; keep their internals separate without moving startup paths.
        preserveEntrySignatures: 'exports-only',
        // Electron and sidecar launchers require stable CommonJS paths despite Rolldown’s SSR ESM default.
        output: {
          // V8 stores a whole script as UTF-16 when any char is above U+00FF; escaping keeps sources one-byte (half the memory).
          charset: 'ascii',
          // Win7 branch: inject the lightweight Request/Response/Blob shims only into chunks whose
          // modules declare `class extends global.Request`. Keeping them off worker chunks preserves
          // the tight worker byte budgets; `index`/backend/agent chunks get the full banner.
          banner: (chunk) => {
            const name = chunk.name || ''
            const file = chunk.fileName || ''
            const needsFetch =
              file === 'index.js' ||
              name === 'index' ||
              name === 'backend-entry' ||
              file.includes('backend-entry') ||
              file.includes('packed-backend-lazy-') ||
              file.includes('agents') ||
              name.includes('agents')
            // [orca-win7] closeAllConnections() is called by the pairing/network-exposure code in
            // packed-backend-* chunks (e.g. packed-backend-Qmcc7FNc.js), not only the lazy ones.
            // Inject the HTTP compat shim into all main-process backend chunks; worker chunks
            // (packed-worker-*, main-thread-hang-watchdog-entry, node-workers-*) never match and
            // keep their tight static-closure byte budget.
            const needsHttpCompat =
              needsFetch ||
              file.includes('packed-backend-') ||
              file.includes('main-lazy-') ||
              file === 'main-runtime.js'
            return (
              (needsFetch ? WIN7_POLYFILL_BANNER + WIN7_FETCH_POLYFILL_BANNER : WIN7_POLYFILL_BANNER) +
              (needsHttpCompat ? WIN7_HTTP_COMPAT_BANNER : '')
            )
          },
          format: 'cjs',
          entryFileNames: '[name].js',
          chunkFileNames: mainChunkGrouping.chunkFileNames,
          codeSplitting: mainChunkGrouping.codeSplitting,
          postBanner: (chunk) => createMainEntryPostBanner(chunk, createStartupDiagnosticsBanner)
        },
        plugins: [
          mainChunkGrouping.plugin,
          createMainChunkBudgetGuardPlugin(),
          createPlainNodeEntryGuardPlugin(),
          createInheritedOrcaIdentityFirstGuardPlugin(),
          createMainCjsEntryShimPlugin(),
          createProcessHostDevRebuildPlugin(),
          createDarkBuildMarkerPlugin(),
          createSandboxedScriptBundlesPlugin(),
          createMainLocaleSubsetPlugin(),
          createMainEnglishSourceGuardPlugin()
        ]
      }
    },
    define: {
      ORCA_BUILD_IDENTITY: ORCA_BUILD_IDENTITY_LITERAL,
      ORCA_POSTHOG_WRITE_KEY: ORCA_POSTHOG_WRITE_KEY_LITERAL,
      ORCA_DIAGNOSTICS_TOKEN_URL: ORCA_DIAGNOSTICS_TOKEN_URL_LITERAL,
      ORCA_BUILD_COMMIT: ORCA_BUILD_COMMIT_LITERAL,
      ...DARK_BUILD_DEFINES
    },
    resolve: {
      // Cloud contracts can resolve Zod from a separate install; bundle only the root copy.
      dedupe: ['zod'],
      // @xterm/headless declares exports:null; point Vite directly at its published CJS main to permit inlining.
      alias: {
        '@xterm/headless': resolve('node_modules/@xterm/headless/lib-headless/xterm-headless.js'),
        '@xterm/addon-serialize': resolve(
          'node_modules/@xterm/addon-serialize/lib/addon-serialize.js'
        )
      }
    }
  },
  preload: {
    define: DARK_BUILD_DEFINES,
    build: {
      minify: MAIN_MINIFY,
      externalizeDeps: false,
      rollupOptions: { output: ONE_BYTE_UNMINIFIED_OUTPUT }
    }
  },
  renderer: {
    // Lowering :dir() to :lang() breaks direction set by markup in Markdown previews.
    css: { lightningcss: { exclude: Features.DirSelector } },
    // Shared node_modules installs must not share dependency optimization state across worktrees.
    cacheDir: resolve('.cache/vite/renderer'),
    define: {
      ORCA_BUILD_COMMIT: ORCA_BUILD_COMMIT_LITERAL,
      ...DARK_BUILD_DEFINES
    },
    resolve: {
      alias: {
        ...markdownParserAliases,
        // Pin the browser-safe UMD entry so an unpatched package.json cannot bundle lib/addon-ligatures.mjs (which imports node:diagnostics_channel).
        '@xterm/addon-ligatures': resolve(
          'node_modules/@xterm/addon-ligatures/lib/addon-ligatures.js'
        ),
        '@renderer': resolve('src/renderer/src'),
        '@': resolve('src/renderer/src')
      }
    },
    plugins: [
      react(reactPluginOptions()),
      tailwindcss(),
      createRendererCssSupportedFallbacksPlugin(),
      createKatexWoff2OnlyPlugin(),
      createMinifyLocaleJsonPlugin(),
      createPdfjsViewerAssetsPlugin(),
      // The 6.5 KB emitter stays inlined: a .wasm loader needs a top-level await, which splits every renderer chunk.
      createInlinedWasmAssetsPlugin({ keepInlined: ['pierre-highlights-emitter'] }),
      createPierreHighlightsCoreAliasPlugin(),
      createPierreDiffsShikiStubPlugin(),
      createViteCacheRetentionPlugin()
    ],
    worker: {
      format: 'es',
      plugins: () => [createInlinedWasmAssetsPlugin(), createPierreDiffsShikiStubPlugin()],
      rollupOptions: {
        output: { charset: 'ascii', banner: WIN7_RENDERER_POLYFILL_BANNER }
      }
    },
    build: {
      manifest: true,
      reportCompressedSize: false,
      chunkSizeWarningLimit: RENDERER_CHUNK_SIZE_WARNING_LIMIT_KB,
      modulePreload: { polyfill: true },
      minify: 'oxc',
      target: 'es2022',
      // Match Tailwind CSS v4's browser floor so Lightning CSS minify does not re-emit lab() fallbacks.
      cssTarget: ['chrome111', 'safari16.4', 'firefox128'],
      // Give pop-out dashboard its own HTML/React root with shared preload API; retain index or overriding input drops electron-vite’s default entry.
      rollupOptions: {
        // Shared chunks must not import HTML entries that mount another React root.
        preserveEntrySignatures: 'strict',
        onwarn: ignoreIneffectiveDynamicImport,
        output: { charset: 'ascii', banner: WIN7_RENDERER_POLYFILL_BANNER },
        input: {
          index: resolve('src/renderer/index.html'),
          popout: resolve('src/renderer/popout.html'),
          space: resolve('src/renderer/space.html'),
          web: resolve('src/renderer/web-index.html')
        }
      }
    }
  }
}

export default defineConfig(({ command }) =>
  command === 'serve' ? createDevServeConfig(electronViteConfig) : electronViteConfig
)
