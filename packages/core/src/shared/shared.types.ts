import type { CIRCUIT_STATUSES, TEXT_DIRECTIONS } from './shared.const';
import type { t_backoffStrategyCtor, t_functionCtor, t_jsTypesCtor } from './shared.utils';

/**
 * @summary Prettifies  the input type for better readability in IDEs and documentation.
 * @description
 * This utility type takes an input type `TInput` and returns a new type that is a
 * simplified version of `TInput`. If the input type is an object, it creates a new
 * object type with the same keys and value types, effectively "flattening" the type
 * structure. If the input type is not an object, it simply returns the input type
 * as-is.
 *
 * @template TInput The type, expected to be an object, to simplify.
 */
export type TSimplify<TInput> = TInput extends object
  ? {
      [K in keyof TInput]: TInput[K];
    } & {}
  : TInput;

/**
 * @summary Represents the primitive types in a JavaScript runtime.
 *
 * @description
 * These are the same types that can be returned by the `typeof`
 * operator in JavaScript. This type is useful for type-checking and ensuring that
 * values conform to expected primitive types.
 */
export type TType = TItemOf<ReturnType<typeof t_jsTypesCtor>>;

/**
 * @summary Generates unique ids. The kernel's default is `crypto.randomUUID`.
 *
 * @example
 * Deterministic ids for tests
 * ```ts
 * let n = 0;
 * const ids: TIdFactory = () => `id-${++n}`;
 * ```
 *
 * @public
 */
export type TIdFactory = () => string;

/**
 * @summary How the wait between retries grows.
 * @description
 * - `exponential`: doubles each attempt. The general-purpose default.
 * - `multiplicative-exponential`: grows by `multiplier` each attempt.
 * - `linear`: grows by `multiplier` milliseconds each attempt.
 * - `exponential-jitter`: a random wait up to the exponential one; spreads out many clients.
 * - `decorrelated-jitter`: a random wait up to three times the previous one; smoothest for large fleets.
 *
 * @public
 */
export type TBackoffStrategy = TItemOf<ReturnType<typeof t_backoffStrategyCtor>>;

/**
 * @summary The input of {@linkcode computeBackoff}.
 *
 * @description
 * `base` is the starting wait and `attempts` the number of failures so far.
 * `strategy` picks the formula (default `exponential`). `multiplier` feeds the
 * multiplicative and linear formulas (default `1.5`). `previousWait` seeds
 * decorrelated jitter. `maxCapMs` caps the result (default: the larger of 30 s
 * and 100 times `base`). `random` replaces the randomness source, for tests.
 *
 * @example
 * Example 1: The common case
 * ```ts
 * const options: IBackoffOptions = { base: 200, attempts: 2 };
 * ```
 *
 * @example
 * Example 2: Deterministic jitter in a test
 * ```ts
 * const options: IBackoffOptions = { base: 100, attempts: 3, strategy: 'exponential-jitter', random: () => 0.5 };
 * ```
 *
 * @public
 */
export interface IBackoffOptions {
  /**
   * @summary The first wait, in milliseconds.
   * @description All strategies scale this value.
   */
  readonly base: number;
  /**
   * @summary The number of failures until now.
   * @description Use 1 for the first retry. The wait grows with this number.
   */
  readonly attempts: number;
  /**
   * @summary The formula that computes the wait.
   * @description The default is `exponential`.
   */
  readonly strategy?: TBackoffStrategy;
  /**
   * @summary The growth factor of `multiplicative-exponential`, or the step of `linear`.
   * @description For `linear`, the value is in milliseconds for each attempt. The default is `1.5`.
   */
  readonly multiplier?: number;
  /**
   * @summary The previous wait, for `decorrelated-jitter`.
   * @description The default is `base`.
   */
  readonly previousWait?: number;
  /**
   * @summary The longest wait to return, in milliseconds.
   * @description The default is the larger of 30000 and `base * 100`.
   */
  readonly maxCapMs?: number;
  /**
   * @summary Returns a random number from 0 (included) to 1 (not included).
   * @description The default uses `crypto.getRandomValues`. Tests give a fixed value.
   */
  readonly random?: () => number;
}

// Functions
/**
 * @summary Represents an abstract or concrete class constructor with a specified instance type and constructor parameters.
 *
 * @description
 * Describes a constructable class type whose instances are assignable to `T` and whose constructor
 * accepts arguments described by `TParams`.
 *
 * `TConstructor` uses TypeScript's construct signature (`new`) to model class constructors without
 * requiring a concrete implementation. The `abstract` modifier allows both abstract and non-abstract
 * classes to satisfy the type, making it suitable for APIs that accept classes as dependencies,
 * extension points, factories, or runtime type references.
 *
 * Unlike the built-in `Constructor` patterns commonly expressed using `new (...args: any[]) => T`,
 * this definition explicitly supports abstract classes. Consequently, values of this type can be
 * inspected, stored, passed around, and used as type-level references, but cannot necessarily be
 * instantiated directly.
 *
 * The default generic arguments provide a permissive instance type (`unknown`) and a parameterless
 * constructor signature (`[]`).
 *
 * **Common use cases:**
 * - Dependency injection containers and service registries.
 * - Factory and object creation abstractions.
 * - Plugin architectures and extensible class hierarchies.
 * - Generic class decorators and metadata registries.
 * - Runtime class references and type-safe constructor mappings.
 *
 * @template T - The instance type produced by the constructor. Defaults to `unknown`.
 * @template TParams - A tuple describing the constructor's positional parameters and their types.
 * Defaults to an empty tuple (`[]`).
 *
 * @example
 * // Dependency injection: describing service constructors.
 *
 * interface ILogger {
 *   log(message: string): void;
 * }
 *
 * class ConsoleLogger implements ILogger {
 *   log(message: string): void {
 *     console.log(message);
 *   }
 * }
 *
 * const loggerClass: TConstructor<ILogger> = ConsoleLogger;
 *
 * @example
 * // Factory pattern: preserving constructor argument types.
 *
 * class User {
 *   constructor(
 *     public readonly id: string,
 *     public readonly name: string
 *   ) {}
 * }
 *
 * const UserConstructor: TConstructor<User, [id: string, name: string]> = User;
 *
 * function createInstance<T, P extends unknown[]>(
 *   Constructor: TConstructor<T, P>,
 *   ...args: P
 * ): T {
 *   return new Constructor(...args);
 * }
 *
 * const user = createInstance(UserConstructor, "usr_001", "Ada");
 *
 * @example
 * // Plugin architecture: accepting abstract and concrete class references.
 *
 * abstract class Plugin {
 *   abstract initialize(): void;
 * }
 *
 * class AuthenticationPlugin extends Plugin {
 *   initialize(): void {
 *     // Initialize authentication facilities.
 *   }
 * }
 *
 * function registerPlugin<T extends Plugin>(
 *   PluginClass: TConstructor<T>
 * ): void {
 *   // Register the class for later discovery or instantiation.
 * }
 *
 * registerPlugin(AuthenticationPlugin);
 *
 * @example
 * // Class-based strategy registration.
 *
 * interface PaymentStrategy {
 *   pay(amount: number): Promise<void>;
 * }
 *
 * class CardPayment implements PaymentStrategy {
 *   constructor(private readonly token: string) {}
 *
 *   async pay(amount: number): Promise<void> {
 *     // Process card payment.
 *   }
 * }
 *
 * type PaymentStrategyConstructor =
 *   TConstructor<PaymentStrategy, [token: string]>;
 *
 * const strategies: Map<string, PaymentStrategyConstructor> = new Map([
 *   ["card", CardPayment]
 * ]);
 *
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/functions.html#construct-signatures | TypeScript Construct Signatures}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/classes.html | TypeScript Classes}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/generics.html | TypeScript Generics}
 */
export type TConstructor<T = unknown, TParams extends unknown[] = []> = abstract new (
  ...args: TParams
) => T;
/**
 * @summary Represents a generic function type with specified parameters and return type.
 *
 * @template TParams The types of the parameters that the function accepts. Defaults to an
 * empty array (no parameters).
 */
export type TFunction<TParams extends unknown[] = [], TReturn = void> = ReturnType<
  typeof t_functionCtor<TParams, TReturn>
>;
/**
 * @summary Represents a predicate function type that returns a `boolean` value.
 * @description
 * Extends the generic function type `TFunction` but specifically returns a `boolean`. This is
 * useful for defining functions that perform checks or validations and return `true` or
 * `false` based on certain conditions.
 *
 * @template TParams The types of the parameters that the predicate function accepts. Defaults to an
 * empty array (no parameters).
 * @template TReturn the return type which must be either `boolean` (default) or a promise of `boolean`
 */
export type TPredicate<
  TParams extends unknown[] = [],
  TReturn extends boolean | Promise<boolean> = boolean,
> = TFunction<TParams, TReturn>;
/**
 * @summary Represents a consumer function type that does not return a value.
 * @description
 * Extends the generic function type `TFunction` but specifically returns `void`. This is
 * useful for defining functions that perform actions or side effects without returning any value.
 *
 * @template TParams The types of the parameters that the consumer function accepts. Defaults to an
 * empty array (no parameters).
 * @template TReturn the return type which must be either `void` (default) or a promise of `void`
 */
export type TConsumer<
  TParams extends unknown[] = [],
  TReturn extends void | Promise<void> = void,
> = TFunction<TParams, TReturn>;
/**
 * @summary Represents a getter function type that returns a value of type `TReturn`.
 * @description
 * A getter function is a function that retrieves or computes a value without taking any parameters.
 * This type is useful for defining functions that provide access to certain properties or computed values.
 *
 * @example
 * ```ts
 * interface UserData {
 *   getName: TGetter<string>;
 *   getAge: TGetter<number>;
 * };
 *
 * const userData: UserData = {
 *   getName: () => "Alice",
 *   getAge: () => 30,
 * };
 * ```
 *
 * @template TReturn The type of the value that the getter function returns.
 */
export type TGetter<TReturn> = TFunction<[], TReturn>;
/**
 * @summary Represents a setter function type that declares a parameter of type `TType`.
 * @description
 * A setter function is a function that assigns or updates a value based on the provided parameter.
 * This type is useful for defining functions that modify certain properties or state.
 *
 * @example
 * ```ts
 * interface UserData {
 *   setName: TSetter<string>;
 *   setAge: TSetter<number>;
 * }
 *
 * const userData: UserData = {
 *   setName: (name) => {
 *     // logic to set name
 *   },
 *   setAge: (age) => {
 *     // logic to set age
 *   },
 * };
 * ```
 *
 * @template TType The type of the value that the setter function accepts.
 */
export type TSetter<TType> = TConsumer<[value: TType]>;
/**
 * @summary Represents a command function type that can be either a consumer or a void function.
 * @description
 * A command function is a function that performs an action or operation without returning a value.
 *
 * @template TReturn the return type which must be either `void` (default) or a promise of `void`
 */
export type TCommand<TReturn extends void | Promise<void> = void> =
  TConsumer<[], TReturn> | VoidFunction;

// For arrays
/**
 * @summary Represents an array-like structure that can be either mutable or readonly.
 * @description
 * This utility type defines an array-like structure that can be either a mutable
 * array (`T[]` or `Array<T>`) or a readonly array (`readonly T[]` or `ReadonlyArray<T>`).
 * It is useful for defining types that can accept both mutable and immutable array-like
 * structures.
 *
 * @template T The type of the elements in the array-like structure.
 */
export type TArray<T> = T[] | Array<T> | readonly T[] | ReadonlyArray<T>;
/**
 * @summary Represents the type of elements in an array-like structure.
 * @description
 * This utility type extracts the type of elements from an array-like structure (e.g., arrays, tuples).
 */
export type TItemOf<TList> = TList extends TArray<unknown> ? TList[number] : never;
/**
 * @summary Represents a filter function type that is used to filter elements in an array.
 * @description
 * A filter function is a predicate function that determines whether an element in an array should be
 * included in the resulting filtered array. This also works for the `array.every` and `array.some` methods,
 * which use similar predicate functions.
 *
 * @template TType The type of the elements in the array that the filter function operates on.
 */
export type TFilter<TType> = TPredicate<
  [current: TType, index: number, originalArray: TArray<TType>]
>;
/**
 * @summary Represents a for-each function type that is used to iterate over elements in an array.
 * @description
 * A for-each function is a consumer function that performs an action for each element in an array.
 *
 * @template TType The type of the elements in the array that the for-each function operates on.
 */
export type TForeach<TType> = TConsumer<
  [current: TType, index: number, originalArray: TArray<TType>]
>;
/**
 * @summary Represents a map function type that is used to transform elements in an array.
 * @description
 * A map function is a function that transforms each element in an array into a new value, producing
 * a new array of the transformed values.
 *
 * @template TType The type of the elements in the array that the map function operates on.
 * @template TReturn The type of the values in the resulting array.
 */
export type TMapper<TType, TReturn = TType> = TFunction<
  [current: TType, index: number, originalArray: TArray<TType>],
  TReturn
>;
/**
 * @summary Represents a reduce function type that is used to reduce an array to a single value.
 * @description
 * A reduce function is a function that takes an accumulator and the current element of an array,
 *
 * @template TType The type of the elements in the array that the reduce function operates on.
 * @template TAggregated The type of the accumulated value that is returned by the reduce function.
 * The accumulated value can be of a different type than the elements in the array.
 */
export type TReducer<TType, TAggregated = TType> = TFunction<
  [result: TAggregated, current: TType, index: number, originalArray: TArray<TType>],
  TAggregated
>;
/**
 * @summary Represents a sorter function type that is used to compare two elements in an array for sorting.
 * @description
 * A sorter function is a function that compares two elements and returns a number indicating their relative order.
 *
 * @template TType The type of the elements in the array that the sorter function operates on.
 */
export type TSorter<TType> = TFunction<[lhs: TType, rhs: TType], number>;

/**
 * @summary Represents a number record
 */
export type TNumberRecord = Record<number, unknown>;
/**
 * @summary Represents a symbol record
 */
export type TSymbolRecord = Record<symbol, unknown>;
/**
 * @summary Represents a string record
 */
export type TStringRecord = Record<string, unknown>;

/**
 * Make a specific property required from a type (perhaps where it was previously optional), while keeping other properties as they are
 *
 * This is useful when you want to ensure that a certain property is always present in an object, while allowing other properties to remain optional.
 */
export type TRequireProps<T, K extends keyof T = keyof T> = Omit<T, K> & Required<Pick<T, K>>; // selected keys are required
/**
 * Creates a type where if any of the `TConditionProps` are present on an object,
 * then all of the `TRequiredProps` must also be present.
 *
 * @template T The base object type.
 * @template TConditionProps The conditional properties. If any of these exist, `TRequiredProps` must also exist.
 * @template TRequiredProps The properties that are required when a `TConditionProps` is present.
 *
 * @example
 * interface TFruit {
 *   color?: string;
 *   size?: number;
 *   name?: string;
 *   weight?: number;
 * }
 *
 * type TConditionalFruit = TRequireWithDependency<TFruit, 'color' | 'size', 'name' | 'weight'>;
 *
 * const a: TConditionalFruit = { name: 'apple', weight: 150 }; // OK
 * const b: TConditionalFruit = { color: 'red', name: 'apple', weight: 150 }; // OK
 * const c: TConditionalFruit = { color: 'red' }; // Error: `name` and `weight` are missing
 */
export type TRequireWithDependency<
  T,
  TConditionProps extends keyof T,
  TRequiredProps extends keyof T,
> =
  | (Omit<T, TConditionProps> & { [P in TConditionProps]?: never })
  | (T & Required<Pick<T, TRequiredProps>>);
/**
 * Creates a type where if any of the `TConditionProps` are present on an object, then all of the
 * `TRequiredProps` must also be present. This is useful for enforcing dependencies between
 * properties in an object type.
 *
 * @example
 * interface TFruit {
 *   color?: string;
 *   size?: number;
 *   name?: string;
 *   weight?: number;
 * }
 * type TConditionalFruit = TRequireWithDependency<TFruit, 'color' | 'size', 'name' | 'weight'>;
 * const a: TConditionalFruit = { name: 'apple', weight: 150 }; // OK
 * const b: TConditionalFruit = { color: 'red', name: 'apple', weight: 150 }; // OK
 * const c: TConditionalFruit = { color: '', weight: 10 }; // Error: Object literal may only specify known properties, and 'weight' does not exist in type '{ color?: string | undefined; size?: number | undefined; }'.
 *
 * @template T The base object type.
 * @template TConditionProps The conditional properties. If any of these exist, `TRequiredProps` must also exist.
 * @template TRequiredProps The properties that are required when a `TConditionProps` is present.
 */
export type TOmitWithDependency<
  T,
  TConditionProps extends keyof T,
  TRequiredProps extends keyof T,
> = (Omit<T, TConditionProps> & { [P in TConditionProps]?: never }) | Omit<T, TRequiredProps>;
/**
 * @summary Makes the specified keys of a type optional while keeping the rest of the properties unchanged.
 * @description
 * This utility type takes a type `T` and a set of keys `K` (which must be keys of `T`) and returns a new type.
 * This will clear the `readonly` modifier from the selected keys, making them optional, while leaving the other
 * properties of `T` unchanged.
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   name: string;
 *   email: string;
 *   phone?: string;
 *   age?: number;
 *   isAdmin: boolean;
 *   role: string | undefined;
 * };
 * type TPartialUser = TPartialProps<TUser, 'email' | 'phone'>;
 * //         type TPartialUser = {
 * //           readonly id: string;
 * //           name: string;
 * //           email?: string;
 * //           phone?: string;
 * //           age?: number;
 * //           isAdmin: boolean;
 * //           role: string | undefined;
 * //         };
 *
 * @template T The original type from which properties will be made optional.
 * @template K The keys of `T` that should be made optional. Defaults to all keys of `T`.
 */
export type TPartialProps<T, K extends keyof T = keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
/**
 * @summary Makes all properties listed as `TPartialProps` optional if any of the properties listed as
 * `TConditionProps` are present in the object.
 * @description Creates a type where if any of the `TConditionProps` are present on an object,
 * then all of the `TPartialProps` will be optional. This strips the `readonly` modifier from the selected
 * keys, making them optional, while leaving the other properties of `T` unchanged.
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   name: string;
 *   email: string;
 *   phone?: string;
 *   age?: number;
 *   isAdmin: boolean;
 *   role: string | undefined;
 * };
 * type TConditionalUser = TPartialWithDependency<TUser, 'isAdmin', 'email' | 'id' | 'role'>;
 *
 * const a: TConditionalUser = { name: 'Alice', isAdmin: true }; // OK, id, email and role are optional
 * const b: TConditionalUser = { name: 'Bob' }; // OK, id, email and role are required since isAdmin is not present
 * const c: TConditionalUser = { name: 'Charlie', isAdmin: false }
 * c.id = '123'; // Allowed, readonly modifier is removed for id, email and role when isAdmin is present
 *
 * @template T The base object type.
 * @template TConditionProps The conditional properties. If any of these exist, `TPartialProps` will become optional.
 * @template TPartialProps The properties that will become optional when a `TConditionProps` is present.
 */
export type TPartialWithDependency<
  T,
  TConditionProps extends keyof T,
  TPartialProps extends keyof T,
> =
  | (Omit<T, TConditionProps> & { [P in TConditionProps]?: never })
  | (T & Partial<Pick<T, TPartialProps>>);
/**
 * @summary Makes the specified keys of a type readonly while keeping the rest of the properties unchanged.
 * @description
 * This utility type takes a type `T` and a set of keys `K` (which must be keys of `T`) and returns a new type.
 * This will add the `readonly` modifier to the selected keys, making them readonly, while leaving the other
 * properties of `T` unchanged.
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   name: string;
 *   email: string;
 *   phone?: string;
 *   age?: number;
 *   isAdmin: boolean;
 *   role: string | undefined;
 * };
 * type TReadonlyUser = TReadonlyProps<TUser, 'id' | 'name'>;
 * //         type TReadonlyUser = {
 * //           readonly id: string;
 * //           readonly name: string;
 * //           email: string;
 * //           phone?: string;
 * //           age?: number;
 * //           isAdmin: boolean;
 * //           role: string | undefined;
 * //         };
 *
 * @template T The original type from which properties will be made readonly.
 * @template K The keys of `T` that should be made readonly. Defaults to all keys of `T`.
 */
export type TReadonlyProps<T, K extends keyof T = keyof T> = Omit<T, K> & Readonly<Pick<T, K>>;
/**
 * @summary Creates readonly fields when dependencies are present
 * @description
 * Creates a type where if any of the `TConditionProps` are present on an object,
 * then all of the `TReadonlyProps` will become readonly. This adds the `readonly` modifier to the selected
 * keys, making them readonly, while leaving the other properties of `T` unchanged.
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   name: string;
 *   email: string;
 *   phone?: string;
 *   age?: number;
 *   isAdmin: boolean;
 *   role: string | undefined;
 * };
 * type TConditionalUser = TReadonlyWithDependency<TUser, 'isAdmin', 'email' | 'phone' | 'role'>;
 *
 * const a: TConditionalUser = { name: 'Alice', isAdmin: true, email: 'alice@example.com', role: undefined }; // OK, email, phone and role are readonly
 * a.email = 'bob@example.com'; // Error: Cannot assign to 'email' because it is a readonly property
 * a.phone = '123-456-7890'; // Error: Cannot assign to 'phone' because it is a readonly property
 *
 * @template T The base object type.
 * @template TConditionProps The conditional properties. If any of these exist, `TReadonlyProps` will become readonly.
 * @template TReadonlyProps The properties that will become readonly when a `TConditionProps` is present.
 */
export type TReadonlyWithDependency<
  T,
  TConditionProps extends keyof T,
  TReadonlyProps extends keyof T,
> =
  | (Omit<T, TConditionProps> & { [P in TConditionProps]?: never })
  | (T & Readonly<Pick<T, TReadonlyProps>>);
/**
 * @summary Creates a type with mutable properties.
 * @description
 * This utility type takes a type `T` and returns a new type where all properties are mutable (not readonly).
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   name: string;
 *   readonly email: string;
 *   phone?: string;
 *   age?: number;
 *   isAdmin: boolean;
 *   role: string | undefined;
 * };
 * type TMutableUser = TMutableProps<TUser, 'id'>;
 * //         type TMutableUser = {
 * //           id: string;  // readonly modifier removed
 * //           name: string;
 * //           readonly email: string;
 * //           phone?: string;
 * //           age?: number;
 * //           isAdmin: boolean;
 * //           role: string | undefined;
 * //         };
 *
 * @template T The original type to transform into a mutable type.
 * @template K The keys of `T` that should be made mutable. Defaults to all keys of `T`.
 */
export type TMutableProps<T, K extends keyof T = keyof T> = Omit<T, K> & {
  -readonly [K in keyof T]: T[K];
};
/**
 * @summary Creates a type with mutable properties based on dependencies.
 * @description
 * This utility type takes a type `T` and returns a new type where all properties are mutable (not readonly)
 * if any of the `TConditionProps` are present on an object. This adds the `mutable` modifier to the selected
 * keys, making them mutable, while leaving the other properties of `T` unchanged.
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   readonly name: string;
 *   readonly email: string;
 *   readonly phone?: string;
 *   readonly age?: number;
 *   readonly isAdmin: boolean;
 *   readonly role: string | undefined;
 * };
 * type TConditionalUser = TMutableWithDependency<TUser, 'isAdmin', 'email' | 'id' | 'role'>;
 *
 * const a: TConditionalUser = { id: 'xyz', name: 'Alice', email: 'alice@example.com', isAdmin: true, role: undefined };
 * a.id = '123'; // Allowed, readonly modifier is removed for id, email and role when isAdmin is present
 * a.email = 'bob@example.com'; // Allowed, readonly modifier is removed for email when isAdmin is present
 * a.age = 30; // Error: Cannot assign to 'age' because it is a readonly property (not part of TMutableProps)
 *
 * @template T The base object type.
 * @template TConditionProps The conditional properties. If any of these exist, `TMutableProps` will become mutable.
 * @template TProps The properties that will become mutable when a `TConditionProps` is present.
 */
export type TMutableWithDependency<T, TConditionProps extends keyof T, TProps extends keyof T> =
  | (Omit<T, TConditionProps> & { [P in TConditionProps]?: never })
  | (T & TMutableProps<Pick<T, TProps>>);
/**
 * @summary Creates a type with getter methods for each property of an object.
 * @description
 * This utility type takes an object type `T` and returns a new type where each property of `T` is transformed
 * into a getter method. Exclusively, it only includes properties that are not functions (methods) in the
 * original type. The getter methods are named using the `get` prefix followed by the capitalized property name.
 *
 * For example, a property `name` of type `string` in `T` will become a method `getName(): string` in the resulting type.
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   name: string;
 *   email: string;
 *   phone?: string;
 *   age?: number;
 *   isAdmin(): boolean;
 *   role: string | undefined;
 * };
 * type TUserGetters = TIncludeGetters<TUser, 'name' | 'email' | 'role' | 'isAdmin'>;
 * //         type TUserGetters = {
 * //           getName(): string;
 * //           getEmail(): string;
 * //           getRole(): string | undefined;
 * //         }
 * const userGetters: TUserGetters = ...;
 * userGetters.getName(); // Ok
 * userGetters.getEmail(); // Ok
 * userGetters.isAdmin(); // Error: isAdmin is a method, not a property
 *
 * @template T The object type to transform into getter methods.
 * @template K The keys of `T` to include in the transformation. Defaults to all keys of `T`.
 */
export type TIncludeGetters<
  T extends object,
  K extends Extract<keyof T, string> = Extract<keyof T, string>,
> = {
  [
    Key in K as T[Key] extends (...a: unknown[]) => unknown ? never : `get${Capitalize<Key>}`
  ]: TGetter<T[Key]>;
};
/**
 * @summary Creates a type with setter methods for each property of an object.
 * @description
 * This utility type takes an object type `T` and returns a new type where each property of `T` is transformed
 * into a setter method. Exclusively, it only includes properties that are not functions (methods) in the
 * original type. The setter methods are named using the `set` prefix followed by the capitalized property name.
 *
 * For example, a property `name` of type `string` in `T` will become a method `setName(value: string): void` in the resulting type.
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   name: string;
 *   email: string;
 *   phone?: string;
 *   age?: number;
 *   isAdmin(): boolean;
 *   role: string | undefined;
 * };
 * type TUserSetters = TIncludeSetters<TUser, 'name' | 'email' | 'role' | 'isAdmin'>;
 * //         type TUserSetters = {
 * //           setName(value: string): void;
 * //           setEmail(value: string): void;
 * //           setRole(value: string | undefined): void;
 * //         }
 * const userSetters: TUserSetters = ...;
 * userSetters.setName('Alice'); // Ok
 * userSetters.setEmail('alice@example.com'); // Ok
 * userSetters.isAdmin(); // Error: isAdmin is a method, not a property
 *
 * @template T The object type to transform into setter methods.
 * @template K The keys of `T` to include in the transformation. Defaults to all keys of `T`.
 */
export type TIncludeSetters<
  T extends object,
  K extends Extract<keyof T, string> = Extract<keyof T, string>,
> = {
  [
    Key in K as T[Key] extends (...a: unknown[]) => unknown ? never : `set${Capitalize<Key>}`
  ]: TSetter<T[Key]>;
};
/**
 * @summary Make `T` nullable
 * @description
 * A utility type that makes T nullable. The following rules apply:
 * 1. If T is null or undefined (if TPure is true), the result is null | undefined
 * 2. For all other types, the result is T | null | undefined
 * 3. If T is an array, applies rule 1 & 2 recursively to each element of the array
 * 4. If T is an object, applies rule 1 & 2 recursively to each property of the object
 *
 * @example
 * type TUser = {
 *   readonly id: string;
 *   name: string;
 *   email: string;
 *   isAdmin(): boolean;
 *   role: string | undefined;
 * };
 * type TNullableUser = TNullable<TUser>;
 * //         type TNullableUser = {
 * //           readonly id: string | null | undefined;
 * //           name: string | null | undefined;
 * //           email: string | null | undefined;
 * //           role: string | null | undefined;
 * //         }
 *
 * @template T The type to transform.
 * @template TPure A marker type to indicate only `null` will represent nullability (default: false)
 */
export type TNullable<T, TPure extends boolean = false> = TPure extends false
  ? T extends null | undefined
    ? null | undefined
    : T extends Array<infer U>
      ? Array<TNullable<U, TPure>>
      : T extends object
        ? {
            [K in keyof T]: TNullable<T[K], TPure>;
          }
        : T | null | undefined
  : T extends null | undefined
    ? null
    : T extends Array<infer U>
      ? Array<TNullable<U, TPure>>
      : T extends object
        ? {
            [K in keyof T]: TNullable<T[K], TPure>;
          }
        : T | null;
/**
 * @summary Creates a type with only the properties that match a specific value type.
 * @description Extract a subset containing only fields whose value type matches (or is a subtype of) the target `TMatch`.
 * It maps an object type `TSource` to a new type containing **only** the properties where the value type is assignable to `TMatch`.
 *
 * Returns `never` if `TSource` is not an object type.
 *
 * @example
 * ```ts
 * interface Config {
 *   theme: string;
 *   fontSize?: number;           // number | undefined
 *   debug: boolean | undefined;
 *   logger: undefined;
 * }
 *
 * type TUndefinedPart = TTypedPart<Config, undefined>;
 * //       type TUndefinedPart = {
 * //         fontSize?: number;
 * //         debug: boolean | undefined;
 * //         logger: undefined;
 * //       }
 * ```
 *
 * @template TSource The object type to extract matching properties from
 * @template TMatch The value type to match against the properties of `TSource`
 */
export type TTypedPart<TSource, TMatch> = TSource extends object
  ? { [TKey in keyof TSource as TMatch extends TSource[TKey] ? TKey : never]: TSource[TKey] }
  : never;

/**
 * Determines if a type can be null or undefined.
 *
 * @template T - The type to check for nullability
 * @returns {boolean} false if T extends null | undefined | never, true otherwise
 *
 * @example
 * type A = TIsNull<string>;        // true
 * type B = TIsNull<string | null>; // true
 * type C = TIsNull<never>;         // false
 *
 * @internal Used internally for type-safe filter generation
 */
export type TIsNull<T> = null extends T ? true : false;
/**
 * The same as {@linkcode TIsNull} but for 1undefined` instead of `null`
 *
 * @template T the type to check for `undefined`
 */
export type TIsUndefined<T> = undefined extends T ? true : false;
/**
 * Determines if T is type undefined or nullable (disjunction)
 *
 * @template T the type to check
 */
export type TIsNil<T> = true extends TIsNull<T> | TIsUndefined<T> ? true : false;
/**
 * @summary Checks if a specific key exists within a given type.
 *
 * Determines if `Key` is one of the valid properties of `T`. This works for
 * Interfaces, Type Aliases, and Records.
 *
 * - Validates against both required and optional properties.
 * - Supports string, number, and symbol keys.
 * - Returns `true` if the key exists, otherwise `false`.
 *
 * Useful for conditional type logic where behavior depends on the presence
 * of specific fields (e.g., API response mapping).
 *
 * @example
 * type User = { id: number; name: string; age?: number };
 * type HasName = THasProp<User, "name">; // true
 * type HasEmail = THasProp<User, "email">; // false
 *
 * @template T The type to inspect.
 * @template TProp The property name to look for.
 */
export type THasProp<T, TProp extends PropertyKey> = TProp extends keyof T ? true : false;

/**
 * @summary Checks if an object contains a specific value type.
 *
 * This utility evaluates whether the provided object `T` has at least one property
 * whose value type matches (or is a subtype of) the target `Type`.
 *
 * - Checks across all object keys dynamically.
 * - Supports union types (e.g., checks if any property is `string | null`).
 * - Returns `true` if a match is found, otherwise `false`.
 *
 * Useful for conditional logic in complex types, such as determining if a
 * form state contains any "File" types or "Error" objects.
 *
 * @example
 * type User = { id: number; name: string; avatar: null };
 * type HasNull = TContainsType<User, null>; // true
 * type HasBoolean = TContainsType<User, boolean>; // false
 *
 * @template T The source object to inspect. Must extend Record<string, any>.
 * @template TTarget The value type to search for within the object's properties.
 */
export type TContainsType<
  T extends Record<PropertyKey, unknown>,
  TTarget,
> = TTarget extends T[keyof T] ? true : false;

/**
 * @summary Checks if an object contains a property with an exact type match.
 *
 * Iterates through all properties of object `T` and performs a strict equality
 * check against `TTarget`. Unlike `extends`, this ensures that unions must
 * match perfectly (e.g., `string | null` will not match `string`).
 *
 * - Distinguishes between similar types (e.g., `any` vs `unknown`).
 * - Handles union types strictly.
 * - Prevents subtype matching (e.g., `true` is not equal to `boolean`).
 *
 * Used in strict type-guarding or when searching for specific wrapper types
 * that shouldn't be confused with their primitives.
 *
 * @example
 * type Data = { id: number; flag: true; };
 * type MatchTrue = TContainsExactType<Data, true>;    // true
 * type MatchBool = TContainsExactType<Data, boolean>; // false (because 'true' !== 'boolean')
 *
 * @template T - The object to scan.
 * @template TTarget - The exact type to look for.
 */
export type TContainsExactType<T extends TStringRecord, TTarget> = true extends {
  [K in keyof T]: [TTarget, T[K]] extends [T[K], TTarget] ? true : false;
}[keyof T]
  ? true
  : false;

/**
 * @summary Returns the default value for a given JavaScript type.
 * @description
 * This utility function provides the default value for a specified JavaScript type.
 * The default values are as follows:
 * - `undefined`: `undefined`
 * - `boolean`: `false`
 * - `number`: `0`
 * - `string`: `''` (empty string)
 * - `symbol`: `Symbol()`
 * - `bigint`: `0n`
 * - `function`: `() => {}` (an empty function)
 * - `object`: `null`
 * - `never`: `never` (no value)
 *
 * @template T The JavaScript type for which to get the default value.
 * @param {T} type The JavaScript type.
 * @returns {TDefault<T>} The default value for the specified type.
 */
export type TDefault<T extends TType> = T extends 'undefined'
  ? undefined
  : T extends 'boolean'
    ? false
    : T extends 'number'
      ? 0
      : T extends 'string'
        ? ''
        : T extends 'symbol'
          ? symbol
          : T extends 'bigint'
            ? 0n
            : T extends 'function'
              ? TFunction<unknown[], unknown>
              : T extends 'object'
                ? null
                : never;

/**
 * @summary Returns a default sorter function for a given JavaScript type.
 * @description
 * This utility function provides a default sorting function for a specified JavaScript type.
 * The sorting functions are as follows:
 * - `undefined`: Compares `undefined` values.
 * - `boolean`: Compares boolean values.
 * - `number`: Compares numeric values.
 * - `string`: Compares string values using locale comparison.
 * - `symbol`: Compares symbol values based on their descriptions.
 * - `bigint`: Compares bigint values.
 * - `function`: Compares functions based on their kind, name, length, and source representation.
 * - `object`: Compares objects based on their properties and values.
 *
 * @template T The JavaScript type for which to get the default sorter.
 */
export type TDefaultSorter<T extends TType> = T extends 'undefined'
  ? TSorter<undefined>
  : T extends 'boolean'
    ? TSorter<boolean>
    : T extends 'number'
      ? TSorter<number>
      : T extends 'string'
        ? TSorter<string>
        : T extends 'symbol'
          ? TSorter<symbol>
          : T extends 'bigint'
            ? TSorter<bigint>
            : T extends 'function'
              ? TSorter<TFunction<unknown[], unknown>>
              : T extends 'object'
                ? TSorter<object>
                : never;

/**
 * @summary Resolves a class constructor type to its instance type while preserving non-constructor types.
 *
 * @description
 * Conditionally determines whether `T` represents a class constructor and, if so, extracts
 * the type of instances produced by that constructor. Otherwise, it preserves `T` unchanged.
 *
 * This utility uses TypeScript's conditional types to distinguish constructable class types
 * from ordinary types. When `T` satisfies `TConstructor<unknown, unknown[]>`, the built-in
 * `InstanceType<T>` utility extracts its corresponding instance type. For all other types,
 * the original type is returned without modification.
 *
 * This makes `TResolveInstance` useful when designing APIs that accept either a class constructor
 * or an already-resolved instance. It allows both representations to share a common instance-level
 * type without requiring separate overloads or explicit conversion types.
 *
 * Because conditional types distribute over unions when the checked type is a naked generic
 * parameter, union types containing constructors and non-constructors are resolved member by
 * member.
 *
 * **Resolution behavior:**
 *
 * | Input | Resolved type |
 * |---|---|
 * | `User` (class constructor) | `User` (instance type) |
 * | `TConstructor<User>` | `User` |
 * | `User` (instance) | `User` |
 * | `string` | `string` |
 * | `number` | `number` |
 * | `TConstructor<User> \| User` | `User` |
 * | `TConstructor<User> \| string` | `User \| string` |
 *
 * **Common use cases:**
 * - APIs accepting either constructors or pre-instantiated dependencies.
 * - Dependency injection and service resolution.
 * - Factory abstractions and lazy initialization.
 * - Class-based plugin and strategy registries.
 * - Generic configuration and schema definitions.
 * - Normalizing constructor-based and instance-based type declarations.
 *
 * @template T - The input type to resolve. If it is a constructable class type, its instance
 * type is extracted; otherwise, the original type is retained.
 *
 * @example
 * // Dependency injection: accepting constructors or existing instances.
 *
 * class Logger {
 *   log(message: string): void {
 *     console.log(message);
 *   }
 * }
 *
 * type LoggerReference = TResolveInstance<typeof Logger>;
 * // Logger
 *
 * type ExistingLogger = TResolveInstance<Logger>;
 * // Logger
 *
 * @example
 * // Factory abstraction: normalizing constructor and instance references.
 *
 * class Database {
 *   constructor(public readonly connectionString: string) {}
 *
 *   connect(): void {
 *     // Establish database connection.
 *   }
 * }
 *
 * type DatabaseReference = typeof Database | Database;
 *
 * type ResolvedDatabase = TResolveInstance<DatabaseReference>;
 * // Database
 *
 * function resolveDatabase(
 *   reference: DatabaseReference | TConstructor<Database, [string]>,
 *   connectionString?: string
 * ): ResolvedDatabase {
 *   return typeof reference === "function"
 *     ? new (reference as TConstructor<Database, [string]>)(
 *         connectionString ?? ""
 *       )
 *     : reference;
 * }
 *
 * @example
 * // Plugin architecture: resolving heterogeneous plugin declarations.
 *
 * abstract class Plugin {
 *   abstract initialize(): void;
 * }
 *
 * class AuthenticationPlugin extends Plugin {
 *   initialize(): void {
 *     // Initialize authentication.
 *   }
 * }
 *
 * type PluginDefinition =
 *   typeof AuthenticationPlugin | AuthenticationPlugin;
 *
 * type ResolvedPlugin = TResolveInstance<PluginDefinition>;
 * // AuthenticationPlugin
 *
 * @example
 * // Strategy pattern: extracting the instance type from a strategy constructor.
 *
 * interface PaymentStrategy {
 *   pay(amount: number): Promise<void>;
 * }
 *
 * class CardPayment implements PaymentStrategy {
 *   async pay(amount: number): Promise<void> {
 *     // Process payment.
 *   }
 * }
 *
 * type StrategyReference =
 *   typeof CardPayment | PaymentStrategy;
 *
 * type ResolvedStrategy = TResolveInstance<StrategyReference>;
 * // CardPayment | PaymentStrategy
 *
 * @example
 * // Type-level normalization of mixed values.
 *
 * class User {
 *   constructor(public readonly id: string) {}
 * }
 *
 * type ResolvedValue = TResolveInstance<
 *   typeof User | User | string | number
 * >;
 * // User | string | number
 *
 * @see {@link TConstructor | TConstructor}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/conditional-types.html | TypeScript Conditional Types}
 * @see {@link https://www.typescriptlang.org/docs/handbook/utility-types.html#instancetypetype | TypeScript InstanceType}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/typeof-types.html | TypeScript typeof Type Operator}
 */
export type TResolveInstance<T> = [T] extends [TConstructor<unknown, unknown[]>]
  ? InstanceType<T>
  : T;

/**
 * @summary Represents the promise-based outcome of an asynchronous operation with explicitly handled rejection values.
 *
 * @description
 * Describes a promise that resolves to a discriminated tuple representing
 * either a successful operation or a recognized error.
 *
 * The outcome uses two tuple variants:
 *
 * - Success: `readonly [undefined, TResult]`
 * - Handled error: `readonly [TResolveInstance<TItemOf<TErrors>>]`
 *
 * The success tuple contains an explicit `undefined` first element and the
 * resolved operation value as its second element. The error tuple contains
 * exactly one element representing a handled error.
 *
 * Error types are derived from the individual members of `TErrors` through
 * `TItemOf`, with constructor references converted to their corresponding
 * instance types through `TResolveInstance`.
 *
 * The resulting tuple union supports positional outcome inspection without
 * requiring callers to use exception handling for errors that the operation
 * explicitly recognizes.
 *
 * Importantly, this type describes the resolved value of the promise, not an
 * unconditional guarantee that the promise will fulfill. Errors that are not
 * recognized by the associated error-handling logic may still reject the
 * promise.
 *
 * @template TResult
 * The type of the value produced when the underlying promise fulfills.
 *
 * @template TErrors
 * A tuple of error references or values accepted by the associated
 * error-handling logic. Its individual members determine the possible
 * handled-error outcome types. Defaults to an empty tuple (`[]`).
 *
 * @example
 * // Promise-based operation with explicit success and error outcomes.
 *
 * type UserOutcome = TPromiseOutcome<
 *   User,
 *   ["USER_NOT_FOUND", "ACCESS_DENIED"]
 * >;
 *
 * // Promise<
 * //   readonly [undefined, User] |
 * //   readonly ["USER_NOT_FOUND" | "ACCESS_DENIED"]
 * // >
 *
 * @example
 * // Constructor-based error declarations.
 *
 * class UserNotFoundError extends Error {}
 * class AccessDeniedError extends Error {}
 *
 * type UserOutcome = TPromiseOutcome<
 *   User,
 *   [
 *     typeof UserNotFoundError,
 *     typeof AccessDeniedError
 *   ]
 * >;
 *
 * // Promise<
 * //   readonly [undefined, User] |
 * //   readonly [UserNotFoundError | AccessDeniedError]
 * // >
 *
 * @example
 * // Functional programming: composing asynchronous outcomes.
 *
 * type Result<T, E> = TPromiseOutcome<T, [E]>;
 *
 * async function loadConfiguration():
 *   Result<Configuration, "CONFIG_NOT_FOUND"> {
 *   // Implementation omitted.
 *   throw "CONFIG_NOT_FOUND";
 * }
 *
 * @see {@link TResolveInstance | TResolveInstance}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/objects.html#tuple-types | TypeScript Tuple Types}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/conditional-types.html | TypeScript Conditional Types}
 * @see {@link https://www.typescriptlang.org/docs/handbook/utility-types.html#promisetype | TypeScript Promise}
 */
export type TPromiseOutcome<TResult, TErrors extends unknown[] = []> = Promise<
  readonly [undefined, TResult] | readonly [TResolveInstance<TItemOf<TErrors>>]
>;

/**
 * @summary Options of the timer helpers `after` and `every`.
 * @example
 * A background timer
 * ```ts
 * const options: ITimerOptions = { unref: true };
 * ```
 * @public
 */
export interface ITimerOptions {
  /**
   * @summary When `true`, the timer does not keep a Node, Bun or Deno process alive.
   * @description Browsers have no such concept and ignore it. The default is `false`.
   */
  readonly unref?: boolean;
  /**
   * @summary Keeps a request alive until the timer fires or is cancelled (Workers).
   * @description The timer calls this function once, when it starts, with a promise. `after`
   * settles the promise when the call runs or is cancelled. `every` settles it only when it
   * is stopped. Pass `(promise) => ctx.waitUntil(promise)` in a Cloudflare Worker or in a
   * runtime with the same contract.
   */
  readonly waitUntil?: (promise: Promise<unknown>) => void;
}

/**
 * @summary The status of a circuit breaker.
 * @description
 * - `'closed'`: calls go through, and failures are counted.
 * - `'open'`: calls are refused until the cool-down ends.
 * - `'half-open'`: one trial call goes through. Its result closes or opens the breaker again.
 *
 * Network and the Notification Center use it (CC-09 item 1.3).
 * @example
 * Checking a breaker
 * ```ts
 * const status: TCircuitStatus = network.views.breakers.getSnapshot()[origin]?.state ?? 'closed';
 * ```
 * @public
 */
export type TCircuitStatus = (typeof CIRCUIT_STATUSES)[number];

/**
 * @summary How a subsystem tries an operation again after a failure.
 * @description
 * One shape for the retries of every subsystem (CC-09 item 1.2): the
 * refresh of Auth, the reconnection of the Hub and of Realtime, the requests
 * of Network, the packets of the Queue and the runs of Sync. Each subsystem
 * documents its own defaults. The wait before retry `n` comes from
 * `computeBackoff` with `baseMs` and `strategy`.
 * @example
 * Example 1: Three retries, the first after 200 ms
 * ```ts
 * createNetwork({ retry: { retries: 3, baseMs: 200 } });
 * ```
 * @example
 * Example 2: No limit, with a linear wait
 * ```ts
 * createRealtime({ url, retry: { retries: Infinity, strategy: 'linear' } });
 * ```
 * @public
 */
export interface IRetryOptions {
  /**
   * @summary The largest number of retries after the first try.
   * @description `0` turns the retries off. `Infinity` sets no limit.
   */
  readonly retries?: number;
  /**
   * @summary The wait before the first retry, in milliseconds.
   * @description The later waits grow from it, as `strategy` says.
   */
  readonly baseMs?: number;
  /**
   * @summary The formula that makes the waits grow.
   * @description Every value of {@linkcode TBackoffStrategy}. Most subsystems use `exponential-jitter`.
   */
  readonly strategy?: TBackoffStrategy;
}

/**
 * @summary Replaces every `From` in the string type `S` with `To`.
 * @example
 * Replacing hyphens
 * ```ts
 * type T = TReplaceAll<'half-open', '-', '_'>; // 'half_open'
 * ```
 * @public
 */
export type TReplaceAll<
  S extends string,
  From extends string,
  To extends string,
> = S extends `${infer Head}${From}${infer Tail}`
  ? `${Head}${To}${TReplaceAll<Tail, From, To>}`
  : S;

/**
 * @summary The constant name of a value: upper case, with `_` in place of `-`, `.`, `:`, `/` and spaces.
 * @example
 * Two names
 * ```ts
 * type A = TConstantName<'half-open'>; // 'HALF_OPEN'
 * type B = TConstantName<'SHA-256'>; // 'SHA_256'
 * ```
 * @public
 */
export type TConstantName<S extends string> = Uppercase<
  TReplaceAll<
    TReplaceAll<TReplaceAll<TReplaceAll<TReplaceAll<S, '-', '_'>, '.', '_'>, ':', '_'>, '/', '_'>,
    ' ',
    '_'
  >
>;

/**
 * @summary An object that maps the constant name of each value of a list to the value.
 * @example
 * The circuit statuses by name
 * ```ts
 * type T = TNamedValues<readonly ['closed', 'half-open']>; // { readonly CLOSED: 'closed'; readonly HALF_OPEN: 'half-open' }
 * ```
 * @public
 */
export type TNamedValues<T extends readonly string[]> = {
  readonly [V in T[number] as TConstantName<V>]: V;
};

/**
 * @summary The direction of text: `ltr` (left to right) or `rtl` (right to left).
 * @description Translation derives it from the locale, and the Design System
 * writes it to the page (CC-09 item 3.7).
 * @example
 * A direction
 * ```ts
 * const direction: TTextDirection = TEXT_DIRECTION.RTL;
 * ```
 * @public
 */
export type TTextDirection = (typeof TEXT_DIRECTIONS)[number];
