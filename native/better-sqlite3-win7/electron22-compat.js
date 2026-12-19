'use strict'
// Win7 branch: Electron 22 has no `protocol.handle`/`unhandle` (added in Electron 25).
// Map the modern Request/Response-based handler API onto Electron 22's legacy
// registerBufferProtocol/registerStringProtocol callback API.

let _patched = false

function makeFetchRequest(legacyReq) {
  const url = legacyReq.url || ''
  const method = (legacyReq.method || 'GET').toUpperCase()
  const headers = {}
  if (legacyReq.headers) {
    for (const key of Object.keys(legacyReq.headers)) {
      const value = legacyReq.headers[key]
      headers[key] = Array.isArray(value) ? value.join(', ') : String(value)
    }
  }
  // Build a native-ish Request if available (our polyfill), else a minimal object.
  let request
  try {
    const init = { method, headers }
    if (legacyReq.uploadData && legacyReq.uploadData.length) {
      const parts = []
      for (const part of legacyReq.uploadData) {
        if (part.bytes) parts.push(Buffer.from(part.bytes))
        else if (part.file) parts.push(Buffer.from(''))
      }
      if (parts.length) init.body = Buffer.concat(parts)
    }
    request = new Request(url, init)
  } catch {
    request = { url, method, headers }
  }
  Object.defineProperty(request, 'url', { value: url, configurable: true })
  Object.defineProperty(request, 'method', { value: method, configurable: true })
  return request
}

function responseToCallback(response, callback) {
  Promise.resolve(response)
    .then(async (res) => {
      if (res == null) {
        callback({ statusCode: 404, data: Buffer.alloc(0) })
        return
      }
      const statusCode = res.status || 200
      let data = Buffer.alloc(0)
      try {
        if (typeof res.arrayBuffer === 'function') {
          const ab = await res.arrayBuffer()
          data = Buffer.from(ab)
        } else if (typeof res.text === 'function') {
          data = Buffer.from(await res.text())
        }
      } catch {
        data = Buffer.alloc(0)
      }
      const headers = {}
      try {
        if (res.headers && typeof res.headers.forEach === 'function') {
          res.headers.forEach((v, k) => {
            headers[k] = String(v)
          })
        }
      } catch {}
      callback({ statusCode, data, headers })
    })
    .catch(() => callback({ statusCode: 500, data: Buffer.alloc(0) }))
}

function patchProtocol(protocolObj) {
  if (!protocolObj || typeof protocolObj.handle === 'function') return
  if (typeof protocolObj.registerBufferProtocol !== 'function') return
  const handlers = new Map()
  protocolObj.handle = function (scheme, handler) {
    try {
      protocolObj.unregisterProtocol(scheme)
    } catch {}
    handlers.set(scheme, handler)
    protocolObj.registerBufferProtocol(scheme, (legacyReq, callback) => {
      try {
        const req = makeFetchRequest(legacyReq)
        responseToCallback(handler(req), callback)
      } catch {
        callback({ statusCode: 500, data: Buffer.alloc(0) })
      }
    })
  }
  protocolObj.unhandle = function (scheme) {
    handlers.delete(scheme)
    try {
      protocolObj.unregisterProtocol(scheme)
    } catch {}
  }
}

function install() {
  // Idempotent but re-entrant: banner runs in several chunks, and Electron's protocol
  // object may not be fully initialized on the first call. Re-patching is safe because
  // patchProtocol bails out once handle() exists.
  try {
    const electron = require('electron')
    if (electron && electron.protocol) patchProtocol(electron.protocol)
    const sessions = electron && electron.session
    if (sessions) {
      // Patch any session object we can lay hands on, plus future ones from fromPartition/fromSession.
      const patchSession = (s) => {
        if (!s) return s
        try { patchProtocol(s.protocol) } catch {}
        // protocol may be a getter recreated per access; patch on each access too.
        try {
          if (!s.__win7ProtocolPatched) {
            s.__win7ProtocolPatched = true
            const desc = Object.getOwnPropertyDescriptor(s, 'protocol')
            if (desc && typeof desc.get === 'function') {
              Object.defineProperty(s, 'protocol', {
                configurable: true,
                get: () => {
                  const p = desc.get.call(s)
                  patchProtocol(p)
                  return p
                }
              })
            }
          }
        } catch {}
        return s
      }
      for (const fn of ['fromPartition', 'fromSession']) {
        if (typeof sessions[fn] === 'function') {
          const orig = sessions[fn]
          sessions[fn] = function (...args) {
            return patchSession(orig.apply(this, args))
          }
        }
      }
      if (electron.app && typeof electron.app.whenReady === 'function') {
        electron.app.whenReady().then(() => {
          try { patchSession(sessions.defaultSession) } catch {}
        }).catch(() => {})
      }
    }
  } catch {}
}

module.exports = { install, patchProtocol }
