# KoreKeyValue

Pares de clave y valor: metadatos, variables de entorno, cabeceras HTTP.

```vue
<KoreKeyValue v-model="form.meta" name="meta" label="Metadatos" />
<KoreKeyValue v-model="cabeceras" format="list" label="Cabeceras" key-placeholder="Cabecera" reorderable />
```

| `format` | `v-model` |
|---|---|
| `object` | `{ env: 'production' }` |
| `list` | `[{ key: 'env', value: 'production' }]` |

Usa `list` si el orden importa y puede haber claves numéricas, que JavaScript pone siempre delante, o si una clave puede repetirse. Al leer se admiten los dos formatos. Los valores son cadenas, y las filas sin clave no se guardan.

Pegar en una fila vacía un `.env`, unas cabeceras o un objeto JSON crea una fila por par.

## En Laravel para Rust

```rust
#[validate(each(required, max_length(255)))]
meta: BTreeMap<String, String>,
```

El error de `meta.env` sale en la fila de `env`.

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `format` | `object \| list` | `object` | |
| `keyPlaceholder`, `valuePlaceholder` | `string` | `Clave`, `Valor` | |
| `suggestions` | `string[]` | — | Claves que se sugieren al escribir |
| `addable`, `deletable` | `boolean` | `true` | |
| `reorderable` | `boolean` | `false` | Arrastrando o con las flechas |
| `addLabel` | `string` | `Añadir` | |
| `max` | `number` | — | |

Desde una ref: `add(par?)`, `remove(i)`, `move(de, a)` y `focus(i?)`.

## Novedades frente a kore-ui

- `format="list"`, pegar varios pares, `suggestions` y reordenar con el teclado.
- Avisa al salir de una fila si la clave está repetida o falta. El original se quedaba con la última sin decirlo.
