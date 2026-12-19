// Win7 port: Electron 22 ships Node 16, which lacks several built-ins used by
// Orca's main process. These shims restore the small subset actually used.
// Keep this import first in src/main/index.ts.

type Deferred<T> = {
  promise: Promise<T>
  resolve: (value: T | PromiseLike<T>) => void
  reject: (reason?: unknown) => void
}

if (typeof Promise.withResolvers !== 'function') {
  Object.defineProperty(Promise, 'withResolvers', {
    configurable: true,
    writable: true,
    value: function withResolvers<T>(): Deferred<T> {
      let resolve!: Deferred<T>['resolve']
      let reject!: Deferred<T>['reject']
      const promise = new Promise<T>((res, rej) => {
        resolve = res
        reject = rej
      })
      return { promise, resolve, reject }
    }
  })
}

if (typeof Array.prototype.findLast !== 'function') {
  Object.defineProperty(Array.prototype, 'findLast', {
    configurable: true,
    writable: true,
    value: function findLast<T>(
      this: T[],
      predicate: (value: T, index: number, array: T[]) => unknown
    ): T | undefined {
      for (let i = this.length - 1; i >= 0; i -= 1) {
        if (predicate(this[i], i, this)) return this[i]
      }
      return undefined
    }
  })
}

if (typeof Array.prototype.findLastIndex !== 'function') {
  Object.defineProperty(Array.prototype, 'findLastIndex', {
    configurable: true,
    writable: true,
    value: function findLastIndex<T>(
      this: T[],
      predicate: (value: T, index: number, array: T[]) => unknown
    ): number {
      for (let i = this.length - 1; i >= 0; i -= 1) {
        if (predicate(this[i], i, this)) return i
      }
      return -1
    }
  })
}

if (typeof Array.prototype.toSorted !== 'function') {
  Object.defineProperty(Array.prototype, 'toSorted', {
    configurable: true,
    writable: true,
    value: function toSorted<T>(
      this: T[],
      compareFn?: (a: T, b: T) => number
    ): T[] {
      return this.slice().sort(compareFn)
    }
  })
}

if (typeof Array.prototype.toReversed !== 'function') {
  Object.defineProperty(Array.prototype, 'toReversed', {
    configurable: true,
    writable: true,
    value: function toReversed<T>(this: T[]): T[] {
      return this.slice().reverse()
    }
  })
}

if (typeof Object.groupBy !== 'function') {
  Object.defineProperty(Object, 'groupBy', {
    configurable: true,
    writable: true,
    value: function groupBy<T, K extends PropertyKey>(
      items: Iterable<T>,
      callback: (item: T, index: number) => K
    ): Partial<Record<K, T[]>> {
      const result: Partial<Record<K, T[]>> = {}
      let index = 0
      for (const item of items) {
        const key = callback(item, index++)
        ;(result[key] ??= []).push(item)
      }
      return result
    }
  })
}

if (typeof process.threadCpuUsage !== 'function') {
  process.threadCpuUsage = () => ({
    user: 0,
    system: 0,
    userHrTime: [0, 0],
    systemHrTime: [0, 0]
  })
}

import { AsyncLocalStorage } from 'node:async_hooks'
if (typeof AsyncLocalStorage.snapshot !== 'function') {
  AsyncLocalStorage.snapshot = function snapshot() {
    return function run<T>(fn: (...args: unknown[]) => T, ...args: unknown[]): T {
      return fn(...args)
    }
  } as typeof AsyncLocalStorage.snapshot
}
