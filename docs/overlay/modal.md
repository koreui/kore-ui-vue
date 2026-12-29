# Modal

## Uso básico

```vue
<script setup lang="ts">
const abierto = ref(false);
</script>

<template>
    <KoreButton label="Editar" @click="abierto = true" />

    <KoreModal v-model:open="abierto" title="Editar cliente" description="Los datos de contacto." size="lg">
        <KoreInput v-model="form.nombre" label="Nombre" />

        <template #footer="{ close }">
            <KoreButton label="Cancelar" variant="outline" color="secondary" @click="close" />
            <KoreButton label="Guardar" @click="guardar" />
        </template>
    </KoreModal>
</template>
```

## Props

| Prop | Tipo | Default | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `false` | |
| `type` | `modal`, `drawer`, `bottom-sheet`, `fullscreen` | `modal` | |
| `size` | `sm`, `md`, `lg`, `xl`, `2xl` … `7xl`, `full` | config | De fábrica `2xl`, y `full` en los cajones de arriba y abajo. `fullscreen` lo ignora |
| `position` | `right`, `left`, `top`, `bottom` | `right` | De qué lado sale el `drawer` |
| `title` / `description` | `string` | | Cabecera, nombre y descripción accesibles |
| `closable` | `boolean` | `true` | Botón de cerrar |
| `flush` | `boolean` | `false` | Contenido, pie y `#header` de borde a borde. Sin `title`, el botón de cerrar va sobre el contenido |
| `closeOnClickAway` | `boolean` | config | |
| `closeOnEscape` | `boolean` | config | |
| `persistent` | `boolean` | `false` | Ver [Impedir el cierre](#impedir-el-cierre) |
| `backdropBlur` | `boolean` | config | |
| `destroyOnClose` | `boolean` | `true` | `false` conserva el contenido y lo escrito en él |
| `beforeClose` | `(motivo) => boolean \| Promise<boolean>` | | |
| `loading` | `boolean` | `false` | Tapa el contenido y el pie, y lo anuncia. El botón de cerrar sigue activo |
| `initialFocus` | selector o función | | De fábrica, `[autofocus]` o el primer control del contenido; el panel, si ese control queda a más de una pantalla |
| `returnFocus` | `boolean`, selector o función | `true` | De fábrica, a quien lo tenía al abrir |
| `snapPoints` | `number[]` | | Solo `bottom-sheet` |
| `v-model:snap` | `number` | `0` | Punto actual, de menor a mayor |
| `role` | `dialog`, `alertdialog` | `dialog` | |
| `animated` | `boolean` | `true` | |

Los demás atributos (`class`, `data-*`, `aria-label`) van al panel.

## Slots y eventos

| Slot | Datos |
|---|---|
| `default`, `header`, `footer` | `{ close }` |

`header` sustituye al título y la descripción. `close()` resuelve `true` si se ha cerrado.

| Evento | Cuándo |
|---|---|
| `opened` | Ha terminado de abrirse |
| `close` (motivo) | Empieza a cerrarse |
| `closed` | Ha terminado de cerrarse, animación incluida |

Motivos: `escape`, `backdrop`, `button` (el botón de cerrar), `swipe` y `api` (`close()` o `v-model:open` a `false`).

El contenido no se monta hasta que se abre.

## Impedir el cierre

```vue
<KoreModal
    v-model:open="abierto"
    :before-close="(motivo) => motivo === 'api' || !form.isDirty || confirmar('¿Descartar los cambios?')"
>
```

Con `false`, o una promesa de `false`, no se cierra. Mientras la promesa está pendiente se ignoran otros intentos. No se consulta si pones `v-model:open` a `false`: eso ya es una orden.

`persistent` ignora Escape, el clic fuera y el gesto de deslizar; el panel responde con un pequeño movimiento. Se cierra con el botón o desde el código.

## Abrir un componente: `useModal()`

Una vez, en el layout:

```vue
<KoreModals />
```

```ts
const modal = useModal();

const usuario = await modal.open(EditarUsuario, { id: 7 }, { title: 'Editar', size: 'lg' });
if (usuario) lista.actualizar(usuario);
```

El tercer argumento admite todas las props de `KoreModal`, `class` y `aria-label` (para las que no llevan `title`). La promesa se resuelve siempre: con `undefined` si se descarta, si se cambia de página, si se desmonta `<KoreModals />` o si no hay ninguno montado (en ese caso, además, con un error en consola).

El componente devuelve su resultado emitiendo `close`, y de ahí sale el tipo:

```ts
const emit = defineEmits<{ close: [usuario?: Usuario] }>();
emit('close', guardado);
```

O con la instancia, que también permite proteger los cambios desde dentro:

```ts
const instancia = useModalInstance<Usuario>();
instancia.beforeClose((motivo) => motivo === 'api' || !form.isDirty);
await instancia.close(guardado); // false si beforeClose lo ha impedido
```

En ese caso el tipo se indica al abrir: `modal.open<Usuario>(EditarUsuario, …)`.

Se pueden abrir varios, uno sobre otro. `modal.closeAll()` los cierra todos sin consultar `beforeClose`. Fuera de un componente: `kore.modal.open(…)`.

Al cambiar de página se cierran los que se abrieron en la anterior, sin consultar `beforeClose`. Cuenta la ruta: filtrar o paginar (`?page=2`) no los cierra. Funciona con Inertia y con el botón de volver; con otro router, llama a `modal.closeAll()` al navegar.

## Hoja inferior

El asa se arrastra hacia abajo para cerrar (más de 80 px).

```vue
<KoreModal v-model:open="abierto" type="bottom-sheet" :snap-points="[0.4, 0.9]">
```

Hasta `1` es la parte de la pantalla que ocupa; más de `1`, píxeles. Se abre en el punto más bajo y al soltar se para en el más cercano. También se cambia tocando el asa o, con el foco en ella, con las flechas, Inicio y Fin.

## Uno sobre otro

Solo se ve el velo del de arriba. Escape y el clic fuera cierran solo el de arriba, sea un modal o la lista de un select. El foco vuelve en cadena y el scroll de la página se libera al cerrar el último. Si la página se desmonta con el modal abierto, se suelta todo, y la nueva no hereda el scroll de la anterior. Dentro de un `<KeepAlive>` se esconde al salir y vuelve con lo escrito.

Un clic que empieza dentro y acaba fuera (seleccionar texto) no lo cierra.

## Accesibilidad

- `aria-labelledby` y `aria-describedby` solo apuntan a nodos que existen. Con `header` propio, `title` pasa a `aria-label`; sin `title`, pon tú `aria-label` o `aria-labelledby`.
- Todo lo que cuelga de `<body>` queda `inert` salvo el modal de arriba. Un widget de terceros que se añada a `<body>` y deba usarse con el modal abierto necesita el atributo `data-kore-layer`. Los toasts ya lo llevan.

## SSR

El servidor no pinta el modal aunque nazca abierto: se abre al montar en el navegador.

## Configuración

```ts
createKoreUi({ overlay: { closeOnClickAway: true, closeOnEscape: true, backdropBlur: false } });
```

## Novedades frente a kore-ui

- `useModal()`, con resultado tipado.
- `beforeClose` asíncrono y con motivo. Sustituye a `kore:before-close`.
- Cajón por arriba y por abajo.
- `persistent`, `loading`, `initialFocus`, `returnFocus`, `snapPoints`.
- Cabecera, pie y botón de cerrar incluidos.
- `opened` y `closed`.

## Diferencias con el original

- Es declarativo: no hay gestor, ni `kore:open`, ni `skipBack` o `closeWith`.
- Un modal sobre otro no oculta al de debajo.
- De `overlay.defaults` está `size`; `type` y `position` se ponen en cada modal. `z_index` no existe: el orden lo llevan las capas.
- Escape cierra solo el de arriba. No existe `escape_closes_all`, que venía activo.
- `destroyOnClose` es `true`. En el original era `false`, pero al cerrar el último se destruían todos.
- El scroll y el foco se devuelven al empezar a cerrar, no al acabar la animación.
- Las animaciones son las utilidades del tema (`kore-pop`, `kore-drawer`…). No se pueden pasar clases de animación propias.
- El tipo `confirm` es [`KoreConfirm`](../feedback/confirm.md).
- La rueda del ratón desplaza un modal alto también con el puntero fuera del panel.
- El contenedor no lleva `aria-live`, que repetía todo el contenido.
