# KoreSpotlight

Búsqueda rápida de páginas y acciones, que se abre con Ctrl+K (⌘K en Mac) desde cualquier parte. Las entradas son una lista, y también puede buscar en el servidor.

## Uso básico

Va una sola vez, en el layout:

```vue
<script setup lang="ts">
import { KoreSpotlight, useTheme, type KoreSpotlightItem } from '@kore-ui/vue';
import { Moon, ShoppingCart } from '@lucide/vue';

const tema = useTheme();

const entradas: KoreSpotlightItem[] = [
    { name: 'Pedidos', group: 'Ir a', icon: ShoppingCart, href: '/pedidos', synonyms: ['ventas'] },
    { name: 'Tema oscuro', group: 'Acciones', icon: Moon, action: () => tema.setMode('dark') },
];
</script>

<template>
    <slot />
    <KoreSpotlight :items="entradas" />
</template>
```

Las entradas con `href` son enlaces: se pueden abrir en otra pestaña, y navegan sin recargar si se registró `link` en `createKoreUi()`. `action` se llama con la búsqueda ya cerrada, así que puede abrir un modal o un confirm.

## Entradas

| Clave | Tipo | Descripción |
|---|---|---|
| `name` | `string` | El nombre. Es la única obligatoria |
| `description` | `string` | Texto bajo el nombre. También se busca en él |
| `icon` | `Component \| string` | El icono |
| `group` | `string` | La sección en la que sale |
| `synonyms` | `string[]` | Otras palabras por las que se encuentra |
| `href` | `string` | La dirección a la que lleva |
| `newTab` | `boolean` | Abrir `href` en otra pestaña |
| `action` | `(...valores) => unknown` | La función que ejecuta. Recibe lo elegido en `steps` |
| `steps` | `KoreSpotlightStep[]` | Lo que hay que elegir o escribir antes de ejecutarla |
| `hidden` | `boolean` | No sale en la lista inicial, solo al buscar |
| `shortcut` | `string` | Un atajo que se enseña a la derecha. No lo activa |
| `id` | `string \| number` | Identifica la entrada en «Recientes». Sin él, se usa el nombre |

Pon `id` si el nombre puede cambiar. Dos entradas con el mismo `id`, grupo y dirección salen una vez.

La búsqueda ignora mayúsculas y acentos, y admite palabras en otro orden y letras sueltas. El nombre pesa más que los sinónimos, y estos más que la descripción.

## Entradas de una página

`useSpotlightItems()` añade entradas mientras el componente siga en pantalla:

```vue
<script setup lang="ts">
import { useSpotlightItems } from '@kore-ui/vue';

const props = defineProps<{ numero: string }>();

useSpotlightItems(() => [
    { name: `Exportar el pedido ${props.numero}`, group: 'Este pedido', action: exportar },
]);

function exportar() {
    // …
}
</script>
```

## Buscar en el servidor

`search` es una dirección que recibe `?search=` con lo escrito:

```vue
<KoreSpotlight :items="entradas" search="/comandos" />
```

Responde con la lista de entradas, o con `{ "items": [...] }`, con las mismas claves menos `action`:

```rust
pub async fn index(Query(busqueda): Query<Busqueda>) -> Json<Value> {
    Json(json!({
        "items": [{ "id": "cliente-2", "name": "Beto Lara", "group": "Clientes", "href": "/clientes/2" }],
    }))
}
```

Los resultados salen después de los de `items`. Se pregunta tras `debounce` milisegundos sin teclear, y se descartan las respuestas que llegan tarde. El servidor decide qué puede ver cada usuario.

Para otro método u otro formato, `search` admite una función:

```ts
async function buscar(texto: string, signal: AbortSignal): Promise<KoreSpotlightItem[]> {
    const respuesta = await fetch('/api/clientes', { method: 'POST', body: JSON.stringify({ texto }), signal });
    return respuesta.json();
}
```

## Acciones con pasos

`steps` pide datos antes de ejecutar. `action` los recibe en orden:

```ts
const invitar: KoreSpotlightItem = {
    name: 'Invitar a alguien',
    steps: [
        { type: 'select', placeholder: 'Elige un rol', options: { admin: 'Administrador', lector: 'Lector' } },
        { type: 'input', placeholder: 'Su correo', validate: (texto) => (texto.includes('@') ? null : 'No es un correo') },
    ],
    action: (rol, correo) => router.post('/invitaciones', { rol, correo }),
};
```

| `type` | Claves | Descripción |
|---|---|---|
| `select` | `placeholder`, `options` | Elegir de una lista. `options` es `{ valor: 'Texto' }` o una lista de entradas |
| `search` | `placeholder`, `search` | Buscar en el servidor, con la misma forma que la prop `search` |
| `input` | `placeholder`, `validate?` | Escribir un texto. `validate` devuelve el motivo por el que no vale |

De una entrada elegida se recibe su `id` y, si no tiene, su nombre. Lo ya elegido sale a la izquierda del campo; se quita con su botón o con Retroceso.

## Abrirla desde el código

```vue
<script setup lang="ts">
import { KoreButton, useSpotlight } from '@kore-ui/vue';

const buscador = useSpotlight();
</script>

<template>
    <KoreButton label="Buscar" @click="buscador.open()" />
</template>
```

`buscador.open('pedidos')` la abre con ese texto. Ver [Métodos](#métodos).

## Recientes

Al abrirla sin nada escrito salen primero las últimas que se usaron. Se guardan en este navegador, y se borran con el botón «Limpiar historial» o se quitan con `:show-recent="false"`. Una entrada que ya no está en la lista solo sale si tiene `href`.

## Cambiar cómo se ve

```vue
<KoreSpotlight :items="entradas">
    <template #item="{ item, active }">
        <span :class="active && 'font-semibold'">{{ item.name }}</span>
    </template>
    <template #empty="{ query }">Nada con «{{ query }}».</template>
</KoreSpotlight>
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `KoreSpotlightItem[]` | `[]` | Las entradas |
| `search` | `string \| (texto, signal) => Promise` | `spotlight.search` | Buscar también en el servidor |
| `shortcut` | `string \| false` | `spotlight.shortcut` (`k`) | La tecla que la abre, con Ctrl o ⌘. `false`, ninguna |
| `placeholder` | `string` | `spotlight.placeholder` | Texto del campo vacío. Sin él, el del idioma |
| `showResultsWithoutInput` | `boolean` | `spotlight` (`true`) | Enseñar las entradas antes de escribir |
| `showRecent` | `boolean` | `spotlight` (`true`) | Enseñar las recientes |
| `recentCount` | `number` | `spotlight` (`5`) | Cuántas recientes se enseñan |
| `maxHistory` | `number` | `spotlight` (`10`) | Cuántas se guardan |
| `maxResults` | `number` | `spotlight` (`50`) | Cuántos resultados salen como mucho |
| `debounce` | `number` | `spotlight` (`300`) | Milisegundos sin teclear antes de preguntar al servidor |
| `animated` | `boolean` | `true` | `false` apaga la transición |

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `item` | `{ item, active }` | El contenido de cada entrada |
| `empty` | `{ query }` | Cuando no hay resultados |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `open` | — | Se ha abierto |
| `close` | — | Se ha cerrado |
| `select` | `entrada, valores` | Se ha elegido una entrada. `valores`, lo de sus pasos |

## Métodos

Los de `useSpotlight()`:

| Método | Descripción |
|---|---|
| `open(texto?)` | La abre, con ese texto ya escrito |
| `close()` | La cierra |
| `toggle()` | La abre o la cierra |
| `isOpen` | Si está abierta |

## Configuración

Los valores de toda la aplicación van en `createKoreUi({ spotlight: { … } })`:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `shortcut` | `string \| false` | `k` | La tecla que la abre, con Ctrl o ⌘ |
| `placeholder` | `string \| null` | — | Texto del campo vacío. Sin él, el del idioma |
| `search` | `string \| función` | — | Buscar también en el servidor |
| `showResultsWithoutInput` | `boolean` | `true` | Enseñar las entradas antes de escribir |
| `showRecent` | `boolean` | `true` | Enseñar las recientes |
| `recentCount` | `number` | `5` | Cuántas recientes se enseñan |
| `maxHistory` | `number` | `10` | Cuántas se guardan |
| `maxResults` | `number` | `50` | Cuántos resultados salen como mucho |
| `debounce` | `number` | `300` | Milisegundos antes de preguntar al servidor |

## Teclado

| Tecla | Acción |
|---|---|
| Ctrl+K, ⌘K | La abre o la cierra |
| Flecha arriba, flecha abajo | Recorre los resultados |
| Intro | Elige el marcado, o confirma el texto de un paso |
| Retroceso | Con el campo vacío, vuelve al paso anterior |
| Escape | La cierra |

Si otro componente ya ha usado Ctrl+K, como el editor de texto para los enlaces, no se abre.

## Accesibilidad

Es un diálogo con nombre, y el campo es un `combobox` cuyo resultado marcado se indica con `aria-activedescendant`. El número de resultados, la carga y los errores se anuncian con `role="status"`.
