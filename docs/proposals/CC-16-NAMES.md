# CC-16: Names for the type parameter of the readable keys

> **Status:** Draft. Written 2026-12-23. The owner chooses the name.
> **Used by:** CC-16 and CC-02 in [`CHANGE-CATEGORIES.md`](CHANGE-CATEGORIES.md), and ARCHITECTURE §24.3.

## What the parameter is

A unit declares its state with a policy. The policy marks some keys `readable: true`. The kernel shows only those keys in `ctx.state.readable`, the view that a control interface gives out (ARCHITECTURE §5 and §6).

Before CC-16, the type of that view was `IView<Partial<S>>`. Every key was optional, so each reader had to check each key. CC-16 adds a type parameter: the union of the names of the readable keys. The view then has the type `IView<Pick<S, TReadable>>`, and a readable key is never optional.

The parameter appears in these types: `IStateDefinition`, `IStateCell`, `IUnitContext`, `IUnitDefinition`, `ISubsystemDefinition` and `TExposurePolicy`. `defineUnit` and `defineSubsystem` infer it from the policy, so most authors never write it.

```ts
interface IStateCell<S, TReadable extends keyof S = never> {
  readonly readable: IView<Pick<S, TReadable>>;
}
```

## Rules for a name

1. It starts with `T`, because it is a generic parameter (ARCHITECTURE §23.2).
2. It names the keys that leave the unit through the readable view. It does not name the view or the state.
3. It does not repeat a name that the code already uses for something else (`TScope`, `IView`, the packet port).
4. It is short, because it appears in many signatures.

## The placeholder

The code uses **`TReadable`** until the owner chooses. A type parameter is not part of the public API by name: a caller gives it by position. So a later rename changes the source and the TSDoc, but not the code of a user.

## The list

The "Fit" column says how the name relates to the parameter.

### Coding conventions

| Name            | Fit                                                                                                             |
| --------------- | --------------------------------------------------------------------------------------------------------------- |
| `TKeys`         | The usual TypeScript name for a union of keys (`Pick<T, K>`). It says nothing about the purpose.                |
| `TReadable`     | The same word as the policy flag `readable: true` and as `ctx.state.readable`. Short.                           |
| `TReadableKeys` | The most explicit name. Long in signatures, and it repeats "keys", which the constraint `keyof S` already says. |
| `TPublic`       | The opposite of "private" in ARCHITECTURE §5. It is easy to confuse with the `@public` tag of TSDoc.            |
| `TVisible`      | Visibility is the opposite of private. The code does not use the word "visible" for state.                      |
| `TExported`     | It is easy to confuse with the `export` of a module.                                                            |

### Concepts of computer science

| Name          | Fit                                                                                                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TProjection` | In relational algebra, a projection keeps some columns of a relation. The readable view keeps some keys of the state. ARCHITECTURE §6 already says "read-only projections of readable state". |
| `TExposed`    | The word of the policy types (`TExposurePolicy`, `IExposure`). A persisted key is also an "exposure" in §5, so the name is not exact.                                                         |
| `TSurface`    | The "API surface" of a unit. Weak fit: the surface also has the commands.                                                                                                                     |
| `TCapability` | Capability-based security: the view is the right to read. Weak fit: the parameter is a list of keys, not a right.                                                                             |
| `TLens`       | A lens of functional optics focuses on a part of a structure. Weak fit: a lens can also write.                                                                                                |
| `TSelection`  | Weak fit. In relational algebra, a selection keeps rows, not columns.                                                                                                                         |

### Design and architecture patterns

| Name         | Fit                                                                                                                                                            |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TReadModel` | In CQRS, the read model is the query side. A control interface has commands and views, so the fit is good. The name suggests a whole type, not a list of keys. |
| `TPublished` | "Published interface" (Fowler) and "published language" (domain-driven design): the part that other code may depend on.                                        |
| `TContract`  | Design by contract. Weak fit: a contract also covers the commands.                                                                                             |
| `TFacade`    | The Facade pattern gives a simpler interface. Weak fit: the parameter is a list of keys.                                                                       |
| `TMemento`   | Wrong fit. A memento stores a snapshot to restore it. That is the persisted keys, not the readable keys.                                                       |
| `TDto`       | Wrong fit. A data transfer object is a whole type, and the name breaks the casing rule.                                                                        |

## Recommendation

1. **`TReadable`** (recommended). It is the word that the policy (`readable: true`) and the cell (`ctx.state.readable`) already use. A reader who sees `IView<Pick<S, TReadable>>` knows at once which keys the view shows.
2. **`TProjection`** (second choice). It is the exact concept, and §6 uses the word. It is longer, and a reader must know the term.
3. **`TExposed`** (third choice). It joins the names of the policy types, but "exposure" also covers the persisted keys.
