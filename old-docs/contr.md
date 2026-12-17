- All private types may be value optional, but public types must be key optional E.g

```ts
// value optional
function privatelyDo(optional: string | undefined) {
  /* Do stuff */
}
// key/field optional
export function publiclyDo(optional?: string) {
  return privatelyDo(optional);
}
```

- All interface must begin use the `I` prefix convention and types (and generics) may use the `T` prefix conventions E.g

```ts
export type TGender = 'male' | 'female';
export interface IAnimal<TBreathes extends boolean> {
  sex?: IGender;
  canBreathesAir(): TBreathes;
}
```

- Always include constructors and validators (that acts like `instanceof` operator) for your non cosmetic types, especially for the object types or other complex types
