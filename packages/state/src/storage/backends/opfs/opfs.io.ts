/**
 * @fileoverview OPFS file I/O adapter implementations.
 *
 * ## Overview
 * This module provides two concrete implementations of {@link IFileIOAdapter}
 * and their corresponding factories:
 *
 * - `SyncFileIOAdapter` / {@link SyncIOAdapterFactory}
 *   Wraps `FileSystemSyncAccessHandle`. Available **only in Worker contexts**
 *   (SharedWorker, DedicatedWorker, ServiceWorker). Synchronous at the OS
 *   level - no promise scheduling on every byte transfer. This is the
 *   preferred IO path when the backend runs in a SharedWorker.
 *
 * - `AsyncFileIOAdapter` / {@link AsyncIOAdapterFactory}
 *   Wraps `FileSystemWritableFileStream`. Available in all contexts including
 *   the main UI thread. Fully async. Used as the fallback when sync handles
 *   are unavailable.
 *
 * ## Context detection
 * {@link detectIOAdapterFactory} probes the runtime environment and returns
 * the most capable factory. The test for "Worker context" is:
 * ```
 * typeof window === 'undefined'                       // not the main thread
 * && typeof FileSystemFileHandle !== 'undefined'      // OPFS available
 * && 'createSyncAccessHandle' in FileSystemFileHandle.prototype
 * ```
 *
 * ## Quirks
 * ### ArrayBuffer vs SharedArrayBuffer
 * `FileSystemSyncAccessHandle.write()` and `FileSystemWritableFileStream.write()`
 * both require `ArrayBufferView<ArrayBuffer>` - they reject views backed by a
 * `SharedArrayBuffer`. `encodeString()` produces a `Uint8Array` whose `.buffer`
 * may be a `SharedArrayBuffer` in certain environments (e.g., when
 * `crossOriginIsolated` is true and the runtime uses shared memory for
 * TextEncoder output). Both adapters defensively copy the buffer to a plain
 * `ArrayBuffer` before writing:
 * ```ts
 * const plain = data.buffer instanceof ArrayBuffer
 *   ? data.buffer
 *   : (data.buffer.slice(0) as unknown) as ArrayBuffer
 * ```
 *
 * ### Exclusive lock (sync adapter)
 * A `FileSystemSyncAccessHandle` holds an **exclusive lock** on the file
 * for its entire lifetime. `SyncFileIOAdapter.close` must always be
 * called after use. The backend achieves this by calling `close()` in a
 * `finally` block in every helper that opens an adapter.
 *
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/FileSystemSyncAccessHandle | MDN: FileSystemSyncAccessHandle}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/FileSystemWritableFileStream | MDN: FileSystemWritableFileStream}
 */

import { MANIFEST_FILENAME, WAL_FILENAME } from './opfs.const';
import type {
  IFileIOAdapter,
  IOPFSSyncAccessHandle,
  IIOAdapterFactory,
  TOPFSExecutionContext,
  IOPFSFileHandleWithSync,
  TManifest,
  TManifestWire,
  IWALFile,
} from './opfs.types';
import { encodeString, decodeBytes } from './opfs.utils';

// ─────────────────────────────────────────────────────────────────────────────
// Sync adapter - Worker context only
// ─────────────────────────────────────────────────────────────────────────────

/**
 * IO adapter backed by `FileSystemSyncAccessHandle`.
 *
 * @remarks
 * ### When to use
 * Use inside a SharedWorker or DedicatedWorker where synchronous filesystem
 * access is permitted. This is the preferred adapter because:
 * - Reads and writes are synchronous at the OS level (no event-loop re-entry).
 * - No async scheduling overhead between operations in a hot path.
 *
 * ### Locking
 * Acquiring a `FileSystemSyncAccessHandle` takes an exclusive lock on the
 * file. No other tab, worker, or context can open a second sync handle until
 * this one is closed. Always call {@link close} after each use.
 *
 * ### Usage
 * Obtain via {@link SyncIOAdapterFactory.open}, not directly.
 */
class SyncFileIOAdapter implements IFileIOAdapter {
  /**
   * @summary Makes a `object`.
   */
  constructor(private readonly _handle: IOPFSSyncAccessHandle) {}

  async readAll(): Promise<Uint8Array> {
    const size = this._handle.getSize();
    const buffer = new ArrayBuffer(size);
    const view = new DataView(buffer);
    this._handle.read(view, { at: 0 });
    return new Uint8Array(buffer);
  }

  async writeAll(data: Uint8Array): Promise<void> {
    // Truncate first - guarantees no stale bytes beyond the new content length
    this._handle.truncate(0);
    // Copy to plain ArrayBuffer if needed (guards against SharedArrayBuffer)
    const plain = data.buffer instanceof ArrayBuffer ? data : new Uint8Array(data.buffer.slice(0));
    this._handle.write(plain, { at: 0 });
    // flush() persists bytes to disk synchronously
    this._handle.flush();
  }

  async truncate(): Promise<void> {
    this._handle.truncate(0);
    this._handle.flush();
  }

  async close(): Promise<void> {
    // Releases the exclusive lock on the file
    this._handle.close();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Async adapter - main thread (and Worker fallback)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * IO adapter backed by `FileSystemWritableFileStream`.
 *
 * @remarks
 * ### When to use
 * Use on the main UI thread (where `createSyncAccessHandle` is unavailable)
 * or in any context where the sync adapter cannot be obtained.
 *
 * ### No persistent handle
 * Unlike the sync adapter, this class does not hold a persistent handle
 * between operations. Each {@link AsyncFileIOAdapter.writeAll} and {@link AsyncFileIOAdapter.truncate} call opens
 * a fresh `FileSystemWritableFileStream` and closes it before returning.
 * This means:
 * - No exclusive lock is held between calls (safe for concurrent readers).
 * - Each write incurs the overhead of opening and closing a stream.
 *
 * ### Usage
 * Obtain via {@link AsyncIOAdapterFactory.open}, not directly.
 */
class AsyncFileIOAdapter implements IFileIOAdapter {
  /**
   * @summary Makes a `object`.
   */
  constructor(private readonly _handle: FileSystemFileHandle) {}

  async readAll(): Promise<Uint8Array> {
    // getFile() returns a snapshot - safe to call multiple times
    const file = await this._handle.getFile();
    const buffer = await file.arrayBuffer();
    return new Uint8Array(buffer);
  }

  async writeAll(data: Uint8Array): Promise<void> {
    // keepExistingData: false truncates the file before writing
    const writable = await this._handle.createWritable({ keepExistingData: false });
    // Copy to plain ArrayBuffer if needed (guards against SharedArrayBuffer)
    const plain =
      data.buffer instanceof ArrayBuffer
        ? data.buffer
        : (data.buffer.slice(0) as unknown as ArrayBuffer);
    await writable.write(plain);
    await writable.close();
  }

  async truncate(): Promise<void> {
    const writable = await this._handle.createWritable({ keepExistingData: false });
    await writable.truncate(0);
    await writable.close();
  }

  /** No-op - async adapter holds no persistent handle between calls. */
  async close(): Promise<void> {}
}

// ─────────────────────────────────────────────────────────────────────────────
// Factories
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Creates `SyncFileIOAdapter` instances.
 *
 * @remarks
 * Only instantiate this inside a Worker context. On the main thread,
 * `createSyncAccessHandle()` throws `InvalidStateError`.
 *
 * @example
 * ```ts
 * // Inside a SharedWorker
 * const factory = new SyncIOAdapterFactory()
 * const handle  = await rootDir.getFileHandle('data', { create: true })
 * const io      = await factory.open(handle)
 * await io.writeAll(bytes)
 * await io.close()
 * ```
 */
export class SyncIOAdapterFactory implements IIOAdapterFactory {
  /**
   * @summary The context of the factory: `worker`.
   */
  readonly context: TOPFSExecutionContext = 'worker';

  /**
   * @summary Makes a `SyncIOAdapterFactory`.
   * @param lockTimeoutMs - Maximum time to wait for the file's exclusive sync
   * handle (see `IOPFSBackendConfig.lockTimeoutMs`). Defaults to 5000.
   */
  constructor(private readonly lockTimeoutMs: number = 5_000) {}

  /**
   * @summary Opens a sync access handle on a file, and waits at most `lockTimeoutMs` for its lock.
   * @example
   * Opening
   * ```ts
   * const io = await factory.open(handle);
   * ```
   * @param {FileSystemFileHandle} handle The file.
   * @returns {Promise<IFileIOAdapter>} The adapter. Close it to release the lock.
   * @throws {DOMException} `TimeoutError` when the file's lock is not acquired
   * within `lockTimeoutMs`. A handle that arrives after the timeout is closed,
   * so the lock is not leaked.
   */
  async open(handle: FileSystemFileHandle): Promise<IFileIOAdapter> {
    const pending = (handle as IOPFSFileHandleWithSync).createSyncAccessHandle();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new DOMException(
              `[OPFS] Timed out after ${this.lockTimeoutMs} ms waiting for the file lock.`,
              'TimeoutError',
            ),
          ),
        this.lockTimeoutMs,
      );
    });
    try {
      const syncHandle = await Promise.race([pending, timeout]);
      return new SyncFileIOAdapter(syncHandle);
    } catch (error) {
      // Release a handle that is acquired after we gave up waiting.
      pending.then((late) => late.close()).catch(() => {});
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Creates `AsyncFileIOAdapter` instances.
 *
 * @remarks
 * Safe to use in any context - main thread, SharedWorker, DedicatedWorker.
 * Falls back automatically when sync handles are not available.
 *
 * @example
 * ```ts
 * // Main thread or worker fallback
 * const factory = new AsyncIOAdapterFactory()
 * const handle  = await rootDir.getFileHandle('data', { create: true })
 * const io      = await factory.open(handle)
 * await io.writeAll(bytes)
 * // close() is a no-op for the async adapter
 * await io.close()
 * ```
 */
export class AsyncIOAdapterFactory implements IIOAdapterFactory {
  /**
   * @summary The context of the factory: `main-thread`.
   */
  readonly context: TOPFSExecutionContext = 'main-thread';

  /**
   * @summary Opens an adapter that uses writable streams.
   * @example
   * Opening
   * ```ts
   * const io = await factory.open(handle);
   * ```
   * @param {FileSystemFileHandle} handle The file.
   * @returns {Promise<IFileIOAdapter>} The adapter.
   */
  async open(handle: FileSystemFileHandle): Promise<IFileIOAdapter> {
    return new AsyncFileIOAdapter(handle);
  }
}

/**
 * Detect the current execution context and return the most capable
 * {@link IIOAdapterFactory}.
 *
 * @remarks
 * Detection criteria for Worker context (sync adapter):
 * 1. `typeof window === 'undefined'` - not the main thread.
 * 2. `typeof FileSystemFileHandle !== 'undefined'` - OPFS is available.
 * 3. `'createSyncAccessHandle' in FileSystemFileHandle.prototype` - sync handles exist.
 *
 * If any condition fails, the async factory is returned as the safe default.
 *
 * @example
 * ```ts
 * // Automatically picks the right factory for the current context
 * const factory = detectIOAdapterFactory()
 * console.log(factory.context) // 'worker' or 'main-thread'
 * ```
 */
export function detectIOAdapterFactory(lockTimeoutMs?: number): IIOAdapterFactory {
  const isWorker =
    typeof window === 'undefined' &&
    typeof FileSystemFileHandle !== 'undefined' &&
    'createSyncAccessHandle' in FileSystemFileHandle.prototype;

  return isWorker ? new SyncIOAdapterFactory(lockTimeoutMs) : new AsyncIOAdapterFactory();
}

/**
 * @summary Tells if this context has the StorageManager API (`navigator.storage`).
 * @returns {boolean} `true` if `navigator.storage` exists.
 * @internal
 */
export function hasStorageManager(): boolean {
  return typeof navigator !== 'undefined' && 'storage' in navigator;
}

/**
 * @summary Gets the OPFS root directory of the origin.
 * @returns {Promise<FileSystemDirectoryHandle>} `navigator.storage.getDirectory()`.
 * @throws {DOMException} If the origin has no OPFS access (for example, `SecurityError`).
 * @internal
 */
export function opfsRoot(): Promise<FileSystemDirectoryHandle> {
  return navigator.storage.getDirectory();
}

/**
 * Read and deserialize `_manifest.json` from the OPFS root directory.
 *
 * @remarks
 * Returns an empty `Map` when the file does not exist yet, is empty, or
 * contains malformed JSON. The backend treats an empty manifest as a fresh
 * store - the WAL replay step in {@link OPFSBackend.initialize} runs before
 * this function is called in the main boot sequence, so a corrupt manifest
 * after a crash is recovered via WAL replay before this reads it.
 *
 * Adapter is always closed in a `finally` block, releasing any exclusive lock.
 *
 * @param dir     - The OPFS root directory handle.
 * @param factory - IO adapter factory for the current execution context.
 * @returns       The deserialized in-memory manifest.
 */
export async function readManifest(
  dir: FileSystemDirectoryHandle,
  factory: IIOAdapterFactory,
): Promise<TManifest> {
  let adapter: IFileIOAdapter | null = null;
  try {
    const handle = await dir.getFileHandle(MANIFEST_FILENAME, { create: true });
    adapter = await factory.open(handle);
    const bytes = await adapter.readAll();
    if (bytes.byteLength === 0) return new Map();
    const wire = JSON.parse(decodeBytes(bytes)) as TManifestWire;
    return new Map(wire);
  } catch {
    // Corrupt or unreadable manifest - start fresh; WAL replay handles recovery
    return new Map();
  } finally {
    await adapter?.close();
  }
}

/**
 * Serialize and write the in-memory manifest to `_manifest.json`.
 *
 * @remarks
 * Called after every successful mutation (non-transactional) and after
 * every successful transaction commit. The manifest file is fully replaced
 * on each write - no partial updates.
 *
 * `Map` is serialized as a `TManifestWire` array because `JSON.stringify(map)`
 * produces `{}`.
 *
 * @param dir      - The OPFS root directory handle.
 * @param factory  - IO adapter factory.
 * @param manifest - The current in-memory manifest to persist.
 */
export async function writeManifest(
  dir: FileSystemDirectoryHandle,
  factory: IIOAdapterFactory,
  manifest: TManifest,
): Promise<void> {
  const wire: TManifestWire = [...manifest.entries()];
  const bytes: Uint8Array = encodeString(JSON.stringify(wire));
  let adapter: IFileIOAdapter | null = null;
  try {
    const handle = await dir.getFileHandle(MANIFEST_FILENAME, { create: true });
    adapter = await factory.open(handle);
    await adapter.writeAll(bytes);
  } finally {
    await adapter?.close();
  }
}

/**
 * Read and deserialize `_wal.json` from the OPFS root directory.
 *
 * @remarks
 * Returns `null` when the WAL file does not exist, is empty, or is
 * malformed. A `null` return means "no pending ops to replay" - the backend
 * treats this as a clean state.
 *
 * A non-null return during {@link OPFSBackend.initialize} indicates the
 * previous session crashed mid-commit. The returned ops are replayed by
 * `OPFSBackend._replayWALIfPresent`.
 *
 * @param dir     - The OPFS root directory handle.
 * @param factory - IO adapter factory.
 * @returns       The WAL file contents, or `null` if absent/empty.
 */
export async function readWAL(
  dir: FileSystemDirectoryHandle,
  factory: IIOAdapterFactory,
): Promise<IWALFile | null> {
  let adapter: IFileIOAdapter | null = null;
  try {
    const handle = await dir.getFileHandle(WAL_FILENAME, { create: true });
    adapter = await factory.open(handle);
    const bytes = await adapter.readAll();
    if (bytes.byteLength === 0) return null;
    return JSON.parse(decodeBytes(bytes)) as IWALFile;
  } catch {
    return null;
  } finally {
    await adapter?.close();
  }
}

/**
 * Serialize and write a {@link IWALFile} to `_wal.json`.
 *
 * @remarks
 * This is always the **first** step of a transaction commit. Writing the WAL
 * before touching any data file ensures that if the process dies at any
 * subsequent step, the ops can be replayed on next boot.
 *
 * @param dir     - The OPFS root directory handle.
 * @param factory - IO adapter factory.
 * @param wal     - The WAL contents to persist.
 */
export async function writeWAL(
  dir: FileSystemDirectoryHandle,
  factory: IIOAdapterFactory,
  wal: IWALFile,
): Promise<void> {
  const bytes = encodeString(JSON.stringify(wal));
  let adapter: IFileIOAdapter | null = null;
  try {
    const handle = await dir.getFileHandle(WAL_FILENAME, { create: true });
    adapter = await factory.open(handle);
    await adapter.writeAll(bytes);
  } finally {
    await adapter?.close();
  }
}

/**
 * Truncate `_wal.json` to zero bytes, signalling a completed commit.
 *
 * @remarks
 * Called as the **last** step of a successful transaction commit, after the
 * manifest has been fully rewritten. A truncated WAL means "nothing to
 * replay" - the store is in a consistent state.
 *
 * @param dir     - The OPFS root directory handle.
 * @param factory - IO adapter factory.
 */
export async function clearWAL(
  dir: FileSystemDirectoryHandle,
  factory: IIOAdapterFactory,
): Promise<void> {
  let adapter: IFileIOAdapter | null = null;
  try {
    const handle = await dir.getFileHandle(WAL_FILENAME, { create: true });
    adapter = await factory.open(handle);
    await adapter.truncate();
  } finally {
    await adapter?.close();
  }
}

/**
 * Open (or optionally create) the data file for `filePath` inside `rootDir`.
 *
 * @remarks
 * Creates any missing intermediate subdirectories when `create` is `true`.
 * This is always safe to call before a write, and should be called with
 * `create: false` before a read so that a missing file throws rather than
 * silently creating an empty file.
 *
 * @param rootDir  - The OPFS backend root directory handle.
 * @param filePath - Relative path returned by {@link keyToFilePath}.
 * @param create   - When `true`, intermediate directories and the file are
 *   created if absent. Defaults to `false`.
 * @returns        A handle to the data file.
 * @throws         If `create` is `false` and the file (or any intermediate
 *   directory) does not exist.
 */
export async function openDataFile(
  rootDir: FileSystemDirectoryHandle,
  filePath: string,
  create: boolean = false,
): Promise<FileSystemFileHandle> {
  const parts = filePath.split('/');
  const fileName = parts.pop()!;

  let dir: FileSystemDirectoryHandle = rootDir;
  for (const segment of parts) {
    dir = await dir.getDirectoryHandle(segment, { create });
  }
  return dir.getFileHandle(fileName, { create });
}

/**
 * Delete the data file at `filePath` and prune any empty parent directories.
 *
 * @remarks
 * Silently ignores missing files (`DOMException: NotFoundError`) to make
 * delete operations idempotent - safe to call during WAL replay.
 *
 * ### Directory pruning
 * After removing the file, walks back up the directory hierarchy and removes
 * any directory that is now empty. This prevents accumulating ghost
 * directories after many deletes. The pruning is best-effort - if any step
 * fails (e.g., the directory is non-empty or a race removes it first), the
 * walk stops silently.
 *
 * @param rootDir  - The OPFS backend root directory handle.
 * @param filePath - Relative path of the file to delete.
 */
export async function deleteDataFile(
  rootDir: FileSystemDirectoryHandle,
  filePath: string,
): Promise<void> {
  try {
    const parts = filePath.split('/');
    const fileName = parts.pop()!;
    const dirStack: FileSystemDirectoryHandle[] = [rootDir];
    let dir = rootDir;

    for (const segment of parts) {
      dir = await dir.getDirectoryHandle(segment);
      dirStack.push(dir);
    }

    await dir.removeEntry(fileName);

    // Prune empty parent directories bottom-up (best-effort)
    for (let i = dirStack.length - 1; i >= 1; i--) {
      const parent = dirStack[i - 1];
      const childName = parts[i - 1];
      try {
        const child = await parent.getDirectoryHandle(childName);
        // Peek at the first entry - if there is one, directory is non-empty
        for await (const _ of child.keys()) {
          return; // Non-empty; stop pruning
        }
        await parent.removeEntry(childName);
      } catch {
        return; // Directory gone or unreadable; stop pruning
      }
    }
  } catch {
    // File didn't exist or couldn't be deleted - idempotent, ignore
  }
}
