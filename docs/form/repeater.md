# KoreRepeater

Filas con los mismos campos: líneas de factura, variantes, personas de un equipo.

```vue
<script setup lang="ts">
const form = useForm({ lineas: [{ producto: '', cantidad: 1, iva: null as string | null }] });
provideKoreErrors(() => form.errors);
</script>

<template>
    <KoreRepeater
        v-model="form.lineas"
        name="lineas"
        label="Conceptos"
        :min="1"
        :max="10"
        reorderable
        :fields="[
            { key: 'producto', label: 'Producto', required: true },
            { key: 'cantidad', label: 'Cantidad', type: 'number', default: 1 },
            { key: 'iva', label: 'IVA', type: 'select', options: { 21: 'General', 10: 'Reducido' } },
        ]"
    />
</template>
```

El `v-model` es una lista de objetos. Con `name="lineas"`, cada campo se llama `lineas.0.producto`: así se envía con `<Form>` de Inertia y así busca su error.

En Laravel para Rust, cada fila es un struct con sus reglas:

```rust
#[laravel::input]
pub struct Linea {
    #[validate(required)]
    producto: String,
    #[validate(required, min_value(1))]
    cantidad: Option<i64>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct Factura {
    #[validate(min_items(1), max_items(10))]
    lineas: Vec<Linea>,
}
```

## Filas con cualquier campo

El slot `row` sustituye a `fields`. `name('salida')` da el nombre completo del campo:

```vue
<KoreRepeater v-model="form.viajes" name="viajes" :new-row="() => ({ destino: '', salida: '' })">
    <template #row="{ row, name }">
        <KoreInput v-model="row.destino" :name="name('destino')" label="Destino" />
        <KoreDatepicker v-model="row.salida" :name="name('salida')" label="Salida" />
    </template>
</KoreRepeater>
```

Dentro puede ir otro `KoreRepeater`, con `:name="name('paradas')"`.

## Campos

| Clave | Descripción |
|---|---|
| `key` | La propiedad de la fila. Obligatoria |
| `label`, `placeholder`, `required` | |
| `type` | `text`, `email`, `tel`, `url`, `number`, `textarea`, `select`, `checkbox` o `toggle` |
| `options` | Con `select`, los formatos de [select](select.md) |
| `default` | Lo que lleva en una fila nueva. De fábrica, `''`, `null` en `number` y `select`, `false` en las casillas |
| `component` | Otro campo con `v-model`: `KoreDatepicker`, uno propio |
| `props` | Lo demás que admita el campo: `{ mode: 'currency' }` |
| `class` | De la celda: `sm:col-span-2` |

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `fields` | lista | — | |
| `min`, `max` | `number` | `0`, sin máximo | Salen de `form.repeater` |
| `reorderable` | `boolean` | `false` | Un asa para arrastrar; con el foco en ella, flechas, `Inicio` y `Fin` |
| `duplicable` | `boolean` | `false` | Copiar una fila |
| `addable`, `deletable` | `boolean` | `true` | |
| `addLabel` | `string` | `Añadir` | |
| `newRow` | objeto o función | — | Cómo es una fila nueva. Obligatoria con el slot `row` |
| `duplicateRow` | función | — | Cómo es la copia de una fila: `(fila) => ({ ...fila, id: null })`. Sin ella se copia todo, también el `id` |
| `defaultRows` | lista | — | Las filas del principio si el `v-model` llega vacío |
| `columns` | `1` a `6` | una por campo, hasta 4 | En pantallas anchas |

Slots: `row` y `actions`, con `row`, `index`, `name`, `size`, `disabled`, `readonly`, `remove`, `duplicate`, `move` y `add`; `empty`; y `footer`, con `rows` y `add`. Desde una ref: `add(fila?)`, `insert(posición, fila?)`, `remove(i)`, `duplicate(i)`, `move(de, a)`, `setDefaults()` y `focus(i?)`.

`min` y `defaultRows` escriben en el `v-model` al montar, y con `useForm` eso cuenta como un cambio. Si te importa `isDirty`, pon esas filas en los datos iniciales.

Si algo de la fila tiene que añadir otra, usa el `add` del slot. Cambiar la fila y hacer `form.lineas.push()` en el mismo manejador pierde el `push`.

## Dentro de `<Form>` de Inertia

- Las propiedades de texto o número que no están en `fields`, como un `id`, se envían en inputs ocultos. Con el slot `row` las pones tú.
- `form.reset()` vuelve a las filas que había al montar. Si llamas a `form.defaults()`, llama también a `setDefaults()` de cada repeater: Inertia no avisa del cambio. Con `useForm` no hace falta.

## Novedades frente a kore-ui

- Cualquier campo en las filas, validación por fila con el error pegado a la suya aunque se mueva, copiar filas y `defaultRows` por separado de `newRow`.
- Reordenar con el teclado y con el dedo. Mover o quitar una fila conserva el foco y lo dice en voz alta.

## Diferencias con el original

- `default` se llama `defaultRows`.
- `number` guarda un número, no una cadena.
