/**
 * @fileoverview
 * @summary The errors of `@webkrnl/storage`.
 * @author MathAid
 */

/**
 * @summary A value failed validation with the schema of its collection.
 * @example
 * Catching it
 * ```ts
 * try { await prefs.set('main', { theme: 'blue' }); } catch (error) { if (error instanceof StorageValidationError) showError(error.issues); }
 * ```
 * @public
 */
export class StorageValidationError extends Error {
  /**
   * @summary The name of the error: `StorageValidationError`.
   */
  override readonly name = 'StorageValidationError';

  /**
   * @summary Makes the error.
   * @param {string} collection The collection.
   * @param {string} key The key.
   * @param {unknown} issues The error of the schema.
   */
  constructor(
    collection: string,
    key: string,
    /**
     * @summary The error of the schema, for example a `ZodError`.
     */
    readonly issues: unknown,
  ) {
    super(`[storage] The value for "${collection}:${key}" does not match the schema.`, {
      cause: issues,
    });
  }
}

/**
 * @summary An entry cannot be read: its tag is wrong, or it does not decrypt or parse.
 * @example
 * Detecting it
 * ```ts
 * try { await decode(envelope, spec, keys); } catch (error) { if (error instanceof CorruptEntryError) remove(); }
 * ```
 * @public
 */
export class CorruptEntryError extends Error {
  /**
   * @summary The name of the error: `CorruptEntryError`.
   */
  override readonly name = 'CorruptEntryError';
}

/**
 * @summary Storage and Crypto use different keys, so `crypto.forget()` would not erase the data of Storage.
 * @example
 * Catching it
 * ```ts
 * try { await vault.set('pin', '1234'); } catch (error) { if (error instanceof KeyMismatchError) fixKeyOptions(); }
 * ```
 * @public
 */
export class KeyMismatchError extends Error {
  /**
   * @summary The name of the error: `KeyMismatchError`.
   */
  override readonly name = 'KeyMismatchError';
}

/**
 * @summary A storage backend was used before `initialize()`.
 * @example
 * Example 1
 * ```ts
 * backend.read(key); // before await backend.initialize(): throws BackendNotReadyError
 * ```
 * @public
 */
export class BackendNotReadyError extends Error {
  /**
   * @summary The name of the error class: `'BackendNotReadyError'`.
   */
  override readonly name = 'BackendNotReadyError';
}

/**
 * @summary A backend has no active transaction with the given id.
 * @example
 * Example 1
 * ```ts
 * await backend.commit('tx-gone'); // throws UnknownTransactionError
 * ```
 * @public
 */
export class UnknownTransactionError extends Error {
  /**
   * @summary The name of the error class: `'UnknownTransactionError'`.
   */
  override readonly name = 'UnknownTransactionError';
}

/**
 * @summary A transaction was used after it committed or rolled back.
 * @example
 * Example 1
 * ```ts
 * await tx.commit(); tx.write(key, value); // throws TransactionSettledError
 * ```
 * @public
 */
export class TransactionSettledError extends Error {
  /**
   * @summary The name of the error class: `'TransactionSettledError'`.
   */
  override readonly name = 'TransactionSettledError';

  /**
   * @summary Creates the error for one transaction.
   * @param {string} kind The class of the transaction, for example `IDBTransaction`.
   * @param {string} id The id of the transaction.
   */
  constructor(kind: string, id: string) {
    super(
      `[${kind}:${id}] Transaction is already settled. Create a new transaction for further operations.`,
    );
  }
}

/**
 * @summary A backend cannot give the transaction strength that was asked for.
 * @example
 * Example 1
 * ```ts
 * await opfs.begin('serializable'); // throws TransactionStrengthError: OPFS gives "compensating"
 * ```
 * @public
 */
export class TransactionStrengthError extends Error {
  /**
   * @summary The name of the error class: `'TransactionStrengthError'`.
   */
  override readonly name = 'TransactionStrengthError';
}

/**
 * @summary A transaction failed in the middle of its commit. The write-ahead log stays for crash recovery.
 * @example
 * Example 1
 * ```ts
 * // The next start replays the write-ahead log of the failed commit.
 * ```
 * @public
 */
export class TransactionCommitError extends Error {
  /**
   * @summary The name of the error class: `'TransactionCommitError'`.
   */
  override readonly name = 'TransactionCommitError';
}

/**
 * @summary A canonical key, or one of its segments, is not valid.
 * @example
 * Example 1
 * ```ts
 * buildCanonicalKey({ domain: '', ... }); // throws CanonicalKeyError
 * ```
 * @public
 */
export class CanonicalKeyError extends Error {
  /**
   * @summary The name of the error class: `'CanonicalKeyError'`.
   */
  override readonly name = 'CanonicalKeyError';
}

/**
 * @summary A collection definition is not valid, or a collection or an index is not known.
 * @example
 * Example 1
 * ```ts
 * commands.collection({ name: 'my notes' }); // throws CollectionDefinitionError
 * ```
 * @public
 */
export class CollectionDefinitionError extends Error {
  /**
   * @summary The name of the error class: `'CollectionDefinitionError'`.
   */
  override readonly name = 'CollectionDefinitionError';
}

/**
 * @summary The Storage coordinator cannot run: it is not set up, it has no backend, it cannot open the keys, or the page forbids portable functions.
 * @example
 * Example 1
 * ```ts
 * await coordinator.handle(request); // before setup: throws StorageSetupError
 * ```
 * @public
 */
export class StorageSetupError extends Error {
  /**
   * @summary The name of the error class: `'StorageSetupError'`.
   */
  override readonly name = 'StorageSetupError';
}

/**
 * @summary The Storage coordinator got a request with an operation that it does not know.
 * @example
 * Example 1
 * ```ts
 * await coordinator.handle({ op: 'sned' }); // throws StorageOperationError
 * ```
 * @public
 */
export class StorageOperationError extends Error {
  /**
   * @summary The name of the error class: `'StorageOperationError'`.
   */
  override readonly name = 'StorageOperationError';
}

/**
 * @summary A value cannot be stored: it does not serialize to text, or an index returned a value of the wrong type.
 * @description It extends `TypeError`, so code that catches a `TypeError` still works.
 * @example
 * Example 1
 * ```ts
 * await notes.set('n1', { at: 1n }); // throws StorageValueError
 * ```
 * @public
 */
export class StorageValueError extends TypeError {
  /**
   * @summary The name of the error class: `'StorageValueError'`.
   */
  override readonly name = 'StorageValueError';
}
