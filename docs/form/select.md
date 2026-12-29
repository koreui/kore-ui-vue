# Select

Personalizado o nativo, con búsqueda, múltiple con chips, grupos, carga remota por páginas, creación de opciones, slots y teclado completo.

## Uso básico

```vue
<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { KoreSelect, provideKoreErrors } from '@kore-ui/vue';

defineProps<{ paises: { id: number; nombre: string }[] }>();

const form = useForm({ pais_id: null as number | null, estado: 'activo' });
provideKoreErrors(() => form.errors);
</script>

<template>
    <form @submit.prevent="form.post('/clientes')">
        <KoreSelect v-model="form.pais_id" name="pais_id" label="País"
            :options="paises" option-value="id" option-label="nombre"
            placeholder="Elige un país" clearable />

        <!-- <select> del navegador -->
        <KoreSelect v-model="form.estado" name="estado" label="Estado" native
            :options="{ activo: 'Activo', inactivo: 'Inactivo' }" />
    </form>
</template>
```

## Props

| Prop | Tipo | Por defecto | Descripción |
|------|------|---------|-------------|
| `v-model` | `string \| number \| boolean \| null`, o una lista con `multiple` | — | El valor elegido, con el tipo que tiene en `options` |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Texto de ayuda |
| `name` | `string` | — | Nombre en el formulario y clave del error |
| `id` | `string` | generado | Id del control |
| `error` | `string \| string[]` | — | Error manual |
| `size` | `'sm' \| 'md' \| 'lg'` | `form.size` | Tamaño |
| `options` | lista u objeto | `[]` | Ver [formato](#formato-de-las-opciones) |
| `optionLabel` | `string` | `'label'` | Clave del texto |
| `optionValue` | `string` | `'value'` | Clave del valor |
| `optionDescription` | `string` | — | Clave del texto secundario |
| `optionImage` | `string` | — | Clave de la URL de la imagen |
| `optionDisabled` | `string` | `'disabled'` | Clave que marca una opción como no elegible |
| `placeholder` | `string` | — | Texto cuando no hay valor |
| `searchable` | `boolean` | `false` | Caja de búsqueda. Ignora mayúsculas y acentos |
| `filter` | `(option, search) => boolean` | — | Sustituye a la búsqueda por etiqueta |
| `clearable` | `boolean` | `false` | Botón de limpiar |
| `multiple` | `boolean` | `false` | Varias, con chips |
| `max` | `number` | — | Máximo de elegidas (solo `multiple`) |
| `selectAll` | `boolean` | `false` | Botón de elegir o quitar todas (solo `multiple`) |
| `maxChips` | `number` | —; con `selectAll`, 20 | Chips a la vista; el resto se resume en «N más» |
| `native` | `boolean` | `false` | `<select>` del navegador |
| `grouped` | `boolean` | `false` | `options` es `{ grupo: opciones }` |
| `async` | `string \| (search, signal, page) => Promise` | — | Búsqueda remota. Implica `searchable` |
| `debounce` | `number` | `form.select.debounce` (300) | Espera antes de buscar, en ms |
| `minSearch` | `number` | `form.select.minSearch` (2) | Letras mínimas para buscar. Con `0` carga al abrir |
| `creatable` | `boolean \| (text) => opción` | `false` | Crear opciones. Implica `searchable` |
| `virtual` | `boolean \| 'auto'` | `'auto'` | Pintar solo las filas visibles. `'auto'`: con más de 100 |
| `disabled` | `boolean` | `false` | Apagado: no se envía |
| `readonly` | `boolean` | `false` | No se edita, pero se envía |
| `required` | `boolean` | `false` | Marca de obligatorio. El navegador no frena el envío por él: lo comprueba el servidor |
| `showError` | `boolean` | `true` | Enseñar el error |
| `animated` | `boolean` | `true` | `false` apaga las transiciones del campo y de su panel |

Los `aria-*` van al control; el resto de atributos (`class`, `data-*`, eventos), al contenedor. En nativo van todos al `<select>`.

Por `ref` expone `focus()`, `open()` y `close()`.

## Slots

| Slot | Recibe |
|------|------|
| `option` | `{ option, label, selected, active, disabled }` |
| `selected` | `{ option, label }`. En múltiple, el contenido de cada chip |
| `empty` | `{ search }` |
| `header`, `footer` | `{ close, search }` |

`option` es la opción tal como la pasaste, con su tipo.

```vue
<KoreSelect v-model="form.cliente_id" :options="clientes" option-value="id" option-label="nombre" searchable>
    <template #option="{ option }">{{ option.nombre }} · {{ option.plan }}</template>
    <template #empty="{ search }">Nadie se llama «{{ search }}»</template>
    <template #footer="{ close }">
        <button type="button" @click="close(); abrirAlta()">Nuevo cliente</button>
    </template>
</KoreSelect>
```

No pongas botones ni enlaces en `option` ni en `selected`: están dentro de un control. Van en `header` o `footer`, que se alcanzan con `Tab`.

## Tipos

El tipo del `v-model` sale de `options` (o de lo que devuelve `async`), `optionValue` y `multiple`. Pasar un `string` a un select cuyos valores son `number` es un error de compilación. Con `async` como URL y sin `options` no hay de dónde deducirlo, y es `any`.

## Formato de las opciones

```ts
[{ value: 1, label: 'México' }]       // con optionValue / optionLabel
['rojo', 'verde']                     // valor y etiqueta a la vez
{ mx: 'México', us: 'EE. UU.' }       // valor → etiqueta
```

En JavaScript las claves de un objeto siempre son cadenas, y las que parecen números se ordenan solas. Para valores numéricos, o si importa el orden, usa una lista.

Una opción de valor `null` significa «sin valor»: aparece elegida cuando el `v-model` es `null`, y en múltiple las quita todas.

```ts
[{ value: null, label: 'Sin asignar' }, { value: 1, label: 'Ana' }]
```

Las opciones y el valor pueden cambiar en cualquier momento, también con el panel abierto. Un select dependiente no necesita nada más:

```vue
<KoreSelect v-model="form.pais" :options="paises" />
<KoreSelect v-model="form.provincia" :options="provincias[form.pais] ?? []" />
```

## Múltiple

```vue
<KoreSelect v-model="form.etiquetas" name="etiquetas" label="Etiquetas"
    :options="etiquetas" multiple :max="5" searchable />
```

Con `max` alcanzado, el resto de opciones queda deshabilitado y el panel lo dice.

`select-all` actúa sobre las opciones que se ven: respeta la búsqueda activa, `max` y las deshabilitadas. En remoto, solo sobre las ya cargadas. Con listas largas combínalo con `max-chips`:

```vue
<KoreSelect v-model="form.permisos" :options="permisos" multiple searchable select-all :max-chips="3" />
```

Una opción deshabilitada que ya estaba elegida se puede quitar desde su chip.

## Búsqueda remota

```vue
<!-- GET /api/clientes?search=ana → [{ "id": 1, "nombre": "Ana" }] -->
<KoreSelect v-model="form.cliente_id" async="/api/clientes"
    option-value="id" option-label="nombre" :options="[pedido.cliente]" />

<!-- O una función -->
<KoreSelect v-model="form.cliente_id" :async="buscarClientes"
    option-value="id" option-label="nombre" />
```

```ts
async function buscarClientes(search: string, signal: AbortSignal, page: number) {
    const res = await fetch(`/api/clientes?q=${encodeURIComponent(search)}&page=${page}`, { signal });
    const { data, next_page_url } = await res.json(); // paginate() de Laravel
    return { options: data as Cliente[], hasMore: next_page_url !== null };
}
```

- Cada búsqueda cancela la anterior, y una respuesta atrasada se descarta aunque la función ignore `signal`.
- Pasa en `options` lo que ya está elegido: es de donde sale su etiqueta al cargar la página.
- Devuelve la lista, o `{ options, hasMore }` para cargar por páginas. La siguiente se pide al llegar al final con el ratón o con el teclado, o con «Cargar más». Una URL recibe `&page=` a partir de la segunda.
- Un fallo enseña el aviso con un botón de reintentar (también con `Enter`) y se escribe en la consola. Si falla una página, las anteriores se conservan.
- Hasta llegar a `minSearch`, el panel dice cuántas letras hacen falta.

## Crear opciones

```vue
<KoreSelect v-model="form.habilidades" :options="habilidades" creatable multiple />
```

Aparece «Crear» cuando ninguna etiqueta coincide con el texto. El valor y la etiqueta de la opción nueva son el texto escrito.

Con una función, la opción es la que devuelvas, y se elige sola al terminar:

```vue
<KoreSelect v-model="form.cliente_id" :options="clientes" option-value="id" option-label="nombre"
    :creatable="async (nombre) => (await api.post('/clientes', { nombre })).data" />
```

Si falla, el panel lo dice y se puede repetir. Si devuelve `null`, no se elige nada. No tiene efecto en nativo.

## Agrupado

```vue
<KoreSelect v-model="form.ciudad" label="Ciudad" grouped searchable
    :options="{
        Norte: { mty: 'Monterrey', chih: 'Chihuahua' },
        Centro: { cdmx: 'CDMX', gdl: 'Guadalajara' },
    }" />
```

## En un formulario HTML o en `<Form>`

Con `name`, el valor viaja en inputs ocultos. En múltiple hay uno por valor, con `name[]`; sin elegidas no se envía nada. Los booleanos viajan como `1` y `0`.

```vue
<Form action="/clientes" method="post">
    <KoreSelect name="pais_id" :options="paises" :model-value="cliente.pais_id" />
</Form>
```

El `reset()` del formulario y el de `<Form>` devuelven el select a su valor. Para reiniciar solo un múltiple, el nombre es el del input: `reset('etiquetas[]')`. En nativo, `reset('campo')` no avisa: el `v-model` se pone al día en el siguiente repintado. Si ese múltiple está vacío no tiene ningún input que reiniciar, y sigue vacío.

## Teclado

| Tecla | Cerrado | Abierto |
|-----|--------|--------|
| `ArrowDown` / `ArrowUp` | Abre | Siguiente / anterior, dando la vuelta |
| `Home` / `End` | Abre en la primera / última | Primera / última. Con texto en el buscador, mueven el cursor |
| `Enter` | Abre | Elige la resaltada. Con `creatable` y sin coincidencias, crea la opción |
| `Espacio` | Abre | Elige la resaltada. En el buscador, escribe |
| `Escape` | — | Cierra y devuelve el foco. Dentro de un modal, cierra solo el select |
| `Tab` | Sale | Recorre los botones del panel; sin ninguno, cierra y sale desde el control |

Las flechas saltan las opciones deshabilitadas. Con páginas pendientes, `ArrowDown` en la última carga la siguiente.

## Muchas opciones

Con más de 100 solo se pinta el tramo visible, así que 10.000 abren y filtran sin espera. Las filas pueden medir distinto, por la descripción, los grupos o el slot `option`. `:virtual="false"` lo apaga. `async` sigue mereciendo la pena para no enviarlas todas a la página.

## Novedades frente a kore-ui

- Sin buscador, escribir el principio de una opción lleva hasta ella; con el panel cerrado, la elige.
- Con `max`, el límite se ve al pie de la lista.
- Tipos: el `v-model`, los slots y `filter` se deducen de las opciones.
- Slots `option`, `selected`, `empty`, `header` y `footer`.
- Grupos en el personalizado, con búsqueda y teclado. En Blade solo existen en nativo.
- Opciones deshabilitadas.
- Lista virtual.
- `selectAll` y `maxChips`.
- `async` como función, por páginas, con reintento y pista de letras mínimas.
- `filter` propio, y búsqueda que ignora acentos.
- `creatable` como función asíncrona, y `Enter` crea directamente si no hay coincidencias.
- `open()`, `close()` y `focus()` por `ref`.
- Opción de valor `null`. En Blade vale su posición en la lista.

## Diferencias con el original

**Por ser Vue**

- Con `native`, sin `placeholder` y sin valor, sale vacío. El navegador enseñaría la primera opción, que el `v-model` no tiene: pon un `placeholder`.
- El valor conserva su tipo. En Blade siempre vuelve como cadena; aquí un `number` sigue siendo `number`. Para encontrar la opción se compara como cadena: `'7'` encuentra a `7`.
- Una lista de valores usa el propio valor. En PHP `['rojo', 'verde']` da `0` y `1`.
- `async` activa la búsqueda por sí solo.
- El múltiple se envía como `name[]`.

**Defectos corregidos**

- Los botones de quitar y limpiar iban dentro del botón que abre el panel. Es HTML inválido, y `Enter` sobre un chip abría el panel.
- El control no era un `combobox` ni decía cuál era la opción resaltada (`aria-activedescendant`). Tampoco exponía error, ayuda ni obligatorio.
- El aviso de «Sin resultados» estaba dentro del `listbox` y no se anunciaba.
- Las imágenes no tenían `alt`.
- Al elegir o salir con `Tab` desde el buscador, el foco se perdía.
- Pulsar la etiqueta abría el panel. Ahora solo enfoca, como un `<select>`.
- Al abrir no se resaltaba ni se mostraba la opción elegida.
- Un select deshabilitado se enviaba con el formulario.
- En remoto: lo que devolvía el servidor se volvía a filtrar por etiqueta, lo elegido perdía su nombre en la búsqueda siguiente, y borrar el texto no cancelaba la petición en curso.
- Un fallo de la búsqueda remota no se veía.
- Pintaba todas las opciones: con 10.000, más de un segundo para abrir.
