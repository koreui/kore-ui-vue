# KoreRepeater

Lista de filas con los mismos campos que se añaden, se quitan y se reordenan: líneas de factura, variantes, personas de un equipo.

## Uso básico

```vue
<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { KoreRepeater, provideKoreErrors } from '@kore-ui/vue';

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

## Campos

Cada elemento de `fields` describe un campo de la fila. `KoreRepeaterField` es su tipo.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `key` | `string` | obligatoria | La propiedad de la fila |
| `label` | `string` | — | Etiqueta del campo |
| `type` | `text \| email \| tel \| url \| number \| textarea \| select \| checkbox \| toggle` | `text` | Qué campo se pinta. `number` usa [KoreNumber](number.md) |
| `placeholder` | `string` | el de `label` | Texto de ejemplo |
| `options` | lista u objeto | — | Con `select`, los formatos de [KoreSelect](select.md#formato-de-las-opciones) |
| `required` | `boolean` | `false` | El campo de cada fila es obligatorio |
| `default` | `unknown` | según `type` | Lo que lleva una fila nueva: `''`, `null` en `number` y `select`, `false` en las casillas |
| `component` | `Component` | — | Otro campo con `v-model`: `KoreDatepicker`, uno propio |
| `props` | objeto | — | Lo demás que admita el campo: `{ mode: 'currency' }` |
| `class` | `string` | — | Clases de la celda: `sm:col-span-2` |

En pantallas estrechas los campos van uno debajo de otro. Desde `sm` se reparten en una columna por campo, hasta cuatro; con más de cuatro, en dos. `columns` lo cambia.

## Filas con cualquier campo

El slot `row` sustituye a `fields`. `name('salida')` da el nombre completo del campo, y `newRow` dice cómo es una fila nueva:

```vue
<KoreRepeater v-model="form.viajes" name="viajes" :new-row="() => ({ destino: '', salida: '' })">
    <template #row="{ row, name }">
        <KoreInput v-model="row.destino" :name="name('destino')" label="Destino" />
        <KoreDatepicker v-model="row.salida" :name="name('salida')" label="Salida" />
    </template>
</KoreRepeater>
```

Dentro puede ir otro `KoreRepeater`, con `:name="name('paradas')"`.

Si algo de la fila tiene que añadir otra, usa el `add` del slot. Cambiar la fila y hacer `form.lineas.push()` en el mismo manejador pierde el `push`.

## Filas mínimas, máximas e iniciales

`min` y `max` acotan cuántas filas hay: en el mínimo no se pueden quitar y en el máximo desaparece el botón de añadir. `defaultRows` son las filas del principio si el `v-model` llega vacío.

```vue
<KoreRepeater v-model="form.enlaces" :min="1" :max="5" :default-rows="[{ titulo: 'Sitio web', url: '' }]" :fields="campos" />
```

`min` y `defaultRows` escriben en el `v-model` al montar, y con `useForm` eso cuenta como un cambio. Si te importa `isDirty`, pon esas filas en los datos iniciales.

## Dentro de `<Form>` de Inertia

- Las propiedades de texto, número o booleanas que no están en `fields`, como un `id`, se envían en inputs ocultos. Con el slot `row` las pones tú.
- `form.reset()` vuelve a las filas que había al montar. Si llamas a `form.defaults()`, llama también a `setDefaults()` de cada repeater: Inertia no avisa del cambio. Con `useForm` no hace falta.

## Configuración

Van en `createKoreUi({ form: { repeater: { … } } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `min` | `number` | `0` | Valor por defecto de `min` |
| `max` | `number \| null` | `null` | Valor por defecto de `max`; `null`, sin máximo |

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | lista de objetos | — | Las filas |
| `fields` | `KoreRepeaterField[]` | — | Los campos de cada fila. Con el slot `row` no hacen falta |
| `min` | `number` | `0` | Filas mínimas. Sale de `form.repeater.min` |
| `max` | `number` | sin máximo | Filas máximas. Sale de `form.repeater.max` |
| `addLabel` | `string` | `Añadir` | Texto del botón de añadir |
| `reorderable` | `boolean` | `false` | Un asa para arrastrar la fila |
| `duplicable` | `boolean` | `false` | Botón de copiar en cada fila |
| `addable` | `boolean` | `true` | Botón de añadir |
| `deletable` | `boolean` | `true` | Botón de quitar en cada fila |
| `defaultRows` | lista | — | Las filas del principio si el `v-model` llega vacío |
| `newRow` | objeto o `() => objeto` | — | Cómo es una fila nueva. Obligatoria con el slot `row` |
| `duplicateRow` | `(fila) => fila` | — | Cómo es una copia: `(fila) => ({ ...fila, id: null })`. Sin ella se copia todo, también el `id` |
| `columns` | `1` a `6` | una por campo, hasta 4 | Columnas en pantallas anchas |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Prefijo del `name` de cada campo y clave del error |
| `id` | `string` | generado | El del contenedor de las filas |
| `error` | `string \| string[]` | — | Mensaje de error de toda la lista |
| `showError` | `boolean` | `true` | `false` no enseña el error de la lista |
| `size` | `sm \| md \| lg` | `md` | Tamaño de los campos |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | No se edita, pero se envía |
| `required` | `boolean` | `false` | El formulario no se envía sin ninguna fila |
| `animated` | `boolean` | `true` | `false` apaga las transiciones |

## Slots

| Slot | Recibe | Descripción |
|---|---|---|
| `row` | `row`, `index`, `name`, `size`, `disabled`, `readonly`, `remove`, `duplicate`, `move`, `add` | El contenido de la fila, en lugar de `fields` |
| `actions` | Lo mismo que `row` | Más botones al final de la fila |
| `empty` | — | Lo que se ve sin filas |
| `footer` | `rows`, `add` | Junto al botón de añadir: un total, otro botón |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `add(fila?)` | Añade una fila al final |
| `insert(posición, fila?)` | La añade en una posición |
| `remove(i)` | Quita una fila |
| `duplicate(i)` | Copia una fila |
| `move(de, a)` | La cambia de sitio |
| `setDefaults()` | Las filas de ahora pasan a ser las del reinicio del formulario |
| `focus(i?)` | Enfoca el primer campo de una fila |

## Teclado

Con el foco en el asa de `reorderable`, las flechas mueven la fila, e `Inicio` y `Fin` la llevan a un extremo.

## Accesibilidad

- Cada fila es un elemento de lista con nombre, «Fila 2». El asa y los botones también dicen a qué fila se refieren.
- Quitar o mover una fila se anuncia, y el foco no se pierde.
- Un campo sin `label` toma como nombre su `placeholder` o su `key`.
- El error de cada campo sale pegado a su fila, aunque la fila cambie de sitio.
