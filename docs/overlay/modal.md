# KoreModal

Ventana que se abre sobre la página: un modal centrado, un cajón lateral, una hoja inferior o una pantalla completa. Se escribe en la plantilla con `v-model:open`, o se abre un componente cualquiera desde el código con `useModal()` y se espera su resultado.

## Uso básico

```vue
<script setup lang="ts">
import { KoreButton, KoreInput, KoreModal } from '@kore-ui/vue';
import { ref } from 'vue';

const abierto = ref(false);
const nombre = ref('');

function guardar() {
    // …
    abierto.value = false;
}
</script>

<template>
    <KoreButton label="Editar" @click="abierto = true" />

    <KoreModal v-model:open="abierto" title="Editar cliente" description="Los datos de contacto." size="lg">
        <KoreInput v-model="nombre" label="Nombre" />

        <template #footer="{ close }">
            <KoreButton label="Cancelar" variant="outline" color="secondary" @click="close" />
            <KoreButton label="Guardar" @click="guardar" />
        </template>
    </KoreModal>
</template>
```

El título, la descripción, el botón de cerrar y los márgenes los pone `KoreModal`. El contenido no se monta hasta que se abre y, de fábrica, se destruye al cerrar. Con `:destroy-on-close="false"` se conserva lo escrito en él.

Para preguntar antes de una acción (borrar, descartar) usa [KoreConfirm](../feedback/confirm.md).

## Abrir un componente desde el código

`useModal()` abre un componente de Vue dentro de un modal y devuelve una promesa con su resultado. Necesita `<KoreModals />` una vez, en el layout:

```vue
<template>
    <slot />
    <KoreModals />
</template>
```

`open()` recibe el componente, sus props y las opciones del modal, que son las mismas [props de `KoreModal`](#props), además de `class` y `aria-label`:

```vue
<script setup lang="ts">
import { KoreButton, useModal } from '@kore-ui/vue';
import EditarUsuario from './EditarUsuario.vue';

const modal = useModal();

async function editar(id: number) {
    const usuario = await modal.open(EditarUsuario, { id }, { title: 'Editar usuario', size: 'lg' });
    if (usuario) console.log('Guardado', usuario.nombre);
}
</script>

<template>
    <KoreButton label="Editar" @click="editar(7)" />
</template>
```

El componente que se abre no lleva `KoreModal` dentro. Para cerrarse emite `close`, y lo que mande es el resultado. TypeScript saca de ahí el tipo:

```vue
<script setup lang="ts">
import { KoreButton } from '@kore-ui/vue';

defineProps<{ id: number }>();
const emit = defineEmits<{ close: [usuario?: { nombre: string }] }>();
</script>

<template>
    <KoreButton label="Guardar" @click="emit('close', { nombre: 'Ana' })" />
</template>
```

La promesa se resuelve siempre. Vale `undefined` si el usuario cierra sin responder, si se cambia de página o si se desmonta `<KoreModals />`. Si no hay ningún `<KoreModals />` montado también, con un error en la consola.

| Método | Descripción |
|---|---|
| `open(componente, props?, opciones?)` | Lo abre y devuelve la promesa del resultado |
| `closeAll()` | Cierra todos los abiertos con `open()`, sin consultar `beforeClose` |

Fuera de un componente se usa la instancia: `const kore = createKoreUi()` y `kore.modal.open(…)`.

### Desde dentro del componente

`useModalInstance()` da más control que el evento `close`:

```ts
import { useModalInstance } from '@kore-ui/vue';

const instancia = useModalInstance<{ nombre: string }>();

// No dejar que se cierre con cambios sin guardar.
instancia.beforeClose((motivo) => motivo === 'api' || !hayCambios.value);

const cerrado = await instancia.close({ nombre: 'Ana' }); // false si `beforeClose` lo ha impedido
```

Así TypeScript no puede deducir el resultado, y se indica al abrir: `modal.open<{ nombre: string }>(EditarUsuario, { id })`.

### Al cambiar de página

Los modales de `useModal()` se cierran al cambiar de página, sin consultar `beforeClose`. Cuenta solo la ruta: filtrar o paginar (`?page=2`) no los cierra. Funciona con Inertia y con el botón de volver del navegador. Con otro router, llama a `modal.closeAll()` al navegar.

## Tipos

| `type` | Descripción |
|---|---|
| `modal` | Ventana centrada, para formularios y contenido general. El de fábrica |
| `drawer` | Panel pegado a un borde: `position` es `right` (de fábrica), `left`, `top` o `bottom` |
| `bottom-sheet` | Hoja que sale de abajo y se cierra arrastrándola |
| `fullscreen` | Ocupa la pantalla entera |

```vue
<KoreModal v-model:open="abierto" type="drawer" position="left" title="Filtros" size="md">
```

### Hoja inferior

Se cierra arrastrando el asa más de 80 px hacia abajo. Con `snapPoints` se para en varias alturas:

```vue
<KoreModal v-model:open="abierto" type="bottom-sheet" title="Detalle" :snap-points="[0.4, 0.9]">
```

Un número hasta `1` es la parte de la pantalla que ocupa; mayor que `1`, píxeles. Se abre en el punto más bajo y, al soltar, se para en el más cercano. También se cambia de punto al tocar el asa o con el teclado. `v-model:snap` es el punto actual, contado de menor a mayor desde `0`.

## Tamaños

`size` es el ancho máximo: `sm`, `md`, `lg`, `xl`, `2xl` a `7xl` y `full`. El de fábrica es `2xl`, y se cambia en `overlay.size`. Los cajones de arriba y de abajo usan `full` si no se indica otro. `fullscreen` lo ignora.

## Impedir el cierre

`beforeClose` recibe el motivo y decide. Con `false`, o una promesa de `false`, no se cierra:

```vue
<script setup lang="ts">
import { KoreModal, KoreTextarea, useConfirm } from '@kore-ui/vue';
import { ref } from 'vue';

const abierto = ref(false);
const nota = ref('');
const confirmar = useConfirm();
</script>

<template>
    <KoreModal v-model:open="abierto" title="Nota" :before-close="() => !nota || confirmar('¿Descartar los cambios?')">
        <KoreTextarea v-model="nota" label="Nota" />
    </KoreModal>
</template>
```

| Motivo | Qué ha pasado |
|---|---|
| `escape` | Se ha pulsado Escape |
| `backdrop` | Se ha pulsado fuera |
| `button` | Se ha pulsado el botón de cerrar |
| `swipe` | Se ha arrastrado la hoja inferior |
| `api` | Se ha llamado a `close()`, o `v-model:open` ha pasado a `false` |

Mientras la promesa está pendiente se ignoran otros intentos. Poner `v-model:open` a `false` no consulta `beforeClose`.

`persistent` ignora Escape, el clic fuera y el arrastre: el panel responde con un pequeño movimiento. Solo se cierra con el botón o desde el código.

## Uno sobre otro

Se pueden abrir varios. El de debajo sigue a la vista y no se puede usar hasta que se cierra el de encima. Escape y el clic fuera cierran solo el de arriba, sea un modal o la lista de un select. Al cerrar, el foco vuelve al control que abrió cada uno, y la página recupera el scroll con el último.

Un clic que empieza dentro del panel y acaba fuera, como al seleccionar texto, no lo cierra.

## Mientras carga

`loading` tapa el contenido y el pie, y lo anuncia. El botón de cerrar sigue activo:

```vue
<KoreModal v-model:open="abierto" title="Factura" :loading="cargando">
```

## Contenido de borde a borde

`flush` quita los márgenes del contenido, del pie y del slot `header`, por ejemplo para una imagen o una tabla. Sin `title`, el botón de cerrar va sobre el contenido:

```vue
<KoreModal v-model:open="abierto" flush aria-label="Foto del producto">
    <img src="/fotos/silla.jpg" alt="Silla de roble" />
</KoreModal>
```

## Animaciones

Cada tipo entra y sale con una transición de CSS. Con `:animated="false"` aparece y desaparece al instante, y con movimiento reducido en el sistema la transición no se nota. La duración sale de las variables del tema:

```css
:root {
    --kore-duration-base: 180ms;
    --kore-duration-slow: 280ms;
}
```

Las usan también los demás componentes. No se pueden pasar clases de animación propias.

## Dónde aterrizan los atributos

Los atributos que no son props (`class`, `data-*`, `aria-label`) van al panel.

## Con SSR

El servidor no pinta el modal aunque nazca abierto: se abre al montarse en el navegador.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `false` | Si está abierto |
| `type` | `modal \| drawer \| bottom-sheet \| fullscreen` | `modal` | Tipo de ventana |
| `size` | `sm \| md \| lg \| xl \| 2xl \| 3xl \| 4xl \| 5xl \| 6xl \| 7xl \| full` | el de `overlay.size` | Ancho máximo. `full` en los cajones de arriba y abajo; `fullscreen` lo ignora |
| `position` | `right \| left \| top \| bottom` | `right` | De qué lado sale un `drawer` |
| `title` | `string` | — | Título, y nombre para los lectores de pantalla |
| `description` | `string` | — | Texto bajo el título |
| `closable` | `boolean` | `true` | Botón de cerrar |
| `flush` | `boolean` | `false` | Contenido, pie y slot `header` sin márgenes |
| `closeOnClickAway` | `boolean` | el de `overlay` | Cerrar al pulsar fuera |
| `closeOnEscape` | `boolean` | el de `overlay` | Cerrar con Escape |
| `backdropBlur` | `boolean` | el de `overlay` | Desenfocar la página de detrás |
| `persistent` | `boolean` | `false` | Ignora Escape, el clic fuera y el arrastre |
| `destroyOnClose` | `boolean` | `true` | `false` conserva el contenido y lo escrito en él |
| `beforeClose` | `(motivo) => boolean \| Promise<boolean>` | — | Con `false` no se cierra |
| `loading` | `boolean` | `false` | Tapa el contenido y el pie |
| `initialFocus` | `string \| (() => HTMLElement \| null)` | — | Qué se enfoca al abrir. Sin él, `[autofocus]` o el primer control del contenido, y el panel si ese control queda a más de una pantalla |
| `returnFocus` | `boolean \| string \| (() => HTMLElement \| null)` | `true` | A dónde vuelve el foco al cerrar. `true`, a donde estaba |
| `snapPoints` | `number[]` | — | Alturas en las que se para una hoja inferior |
| `v-model:snap` | `number` | `0` | Punto actual de `snapPoints`, de menor a mayor |
| `role` | `dialog \| alertdialog` | `dialog` | Papel para los lectores de pantalla |
| `animated` | `boolean` | `true` | `false` apaga la transición |

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `default` | `{ close }` | El contenido |
| `header` | `{ close }` | En el lugar del título y la descripción |
| `footer` | `{ close }` | El pie, con los botones a la derecha |

`close()` devuelve una promesa: `true` si se ha cerrado.

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `opened` | — | Ha terminado de abrirse |
| `close` | `motivo` | Empieza a cerrarse |
| `closed` | — | Ha terminado de cerrarse, animación incluida |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `close()` | Lo cierra, consultando `beforeClose`. Devuelve la promesa de si se ha cerrado |

## Configuración

Los valores de toda la aplicación van en `createKoreUi({ overlay: { … } })`:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `size` | `string` | `2xl` | Ancho máximo |
| `closeOnClickAway` | `boolean` | `true` | Cerrar al pulsar fuera |
| `closeOnEscape` | `boolean` | `true` | Cerrar con Escape |
| `backdropBlur` | `boolean` | `false` | Desenfocar la página de detrás |

`type` y `position` se indican en cada modal.

## Teclado

| Tecla | Acción |
|---|---|
| Escape | Cierra el de arriba |
| Tab, Mayús + Tab | Recorre los controles del modal, sin salir de él |
| Flecha arriba, flecha abajo | Con el foco en el asa de una hoja con `snapPoints`, cambia de altura |
| Inicio, Fin | En el asa, la altura menor y la mayor |

## Accesibilidad

- El título y la descripción se unen con `aria-labelledby` y `aria-describedby`. Con el slot `header`, `title` pasa a `aria-label`. Sin `title`, pon tú `aria-label` o `aria-labelledby`.
- Con el modal abierto, lo demás que cuelga de `<body>` queda `inert`. Un widget de otra librería que se añada a `<body>` y deba usarse a la vez necesita el atributo `data-kore-layer`. Los avisos de [KoreToaster](../feedback/toast.md) ya lo llevan.
