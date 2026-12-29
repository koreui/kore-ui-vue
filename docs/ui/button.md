# KoreButton

Botón para lanzar una acción o enlazar a otra página, con variantes, colores, tamaños, iconos y estado de carga.

## Uso básico

```vue
<script setup lang="ts">
import { KoreButton } from '@kore-ui/vue';
</script>

<template>
    <KoreButton label="Guardar" />
    <KoreButton label="Cancelar" variant="outline" />
    <KoreButton label="Eliminar" color="destructive" />
</template>
```

El texto va en `label` o en el slot por defecto. Lo que no es una prop (`class`, `aria-label`, `@click`, `name`…) pasa al `<button>` o al enlace.

## Variantes, colores y tamaños

- `variant`: `solid`, `outline`, `ghost`, `soft` o `link`.
- `color`: `primary`, `secondary`, `destructive`, `success`, `warning` o `info`.
- `size`: `sm`, `md` o `lg`.

## Iconos

`icon` va a la izquierda del texto e `iconRight`, a la derecha. Admiten un componente o el nombre con el que se registró en `createKoreUi({ icons })`; los slots `icon` e `iconRight` pintan otra cosa en su sitio. Un botón que solo lleva icono es cuadrado y necesita `aria-label`.

```vue
<KoreButton label="Guardar" :icon="Save" />
<KoreButton :icon="Trash2" variant="outline" color="destructive" aria-label="Eliminar" />
```

## Como enlace

Con `href` se pinta como enlace, con `createKoreUi({ link })`: con el `Link` de Inertia, navega sin recargar. Las direcciones externas, las anclas, las descargas y `target="_blank"` usan un `<a>` normal. `as` fija otro componente o etiqueta.

```vue
<KoreButton href="/usuarios" label="Usuarios" />
<KoreButton :as="Link" href="/salir" method="post" label="Salir" />
```

## Cargando

`loading` sustituye el icono izquierdo por un giro, oculta el derecho y no deja pulsar. El botón conserva el foco.

```vue
<KoreButton type="submit" label="Enviar" :loading="form.processing" />
```

## Acciones asíncronas

Si `action` devuelve una promesa, el botón se pone en carga hasta que termine y no admite otra pulsación. Si falla, emite `actionError`.

```vue
<KoreButton label="Sincronizar" :action="sincronizar" @action-error="avisar" />
```

Con Inertia, la promesa se hace con las opciones de la visita: `:action="() => new Promise((fin) => router.post(url, datos, { onFinish: fin }))"`.

## Ancho y estados

`block` ocupa todo el ancho del contenedor y `disabled` lo deshabilita. `type` es `button` de fábrica, así que dentro de un formulario no lo envía: usa `type="submit"`.

## Configuración

```ts
createKoreUi({ ui: { size: 'md', button: { variant: 'solid', color: 'primary' } } });
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Texto |
| `icon` | `Component \| string` | — | Icono a la izquierda |
| `iconRight` | `Component \| string` | — | Icono a la derecha |
| `href` | `string` | — | Destino. Con él es un enlace |
| `target` | `string` | — | El `target` del enlace |
| `as` | `string \| Component` | — | Con qué se pinta |
| `size` | `sm \| md \| lg` | — | Tamaño. Sin él, `ui.size`, que de fábrica es `md` |
| `variant` | `solid \| outline \| ghost \| soft \| link` | — | Sin ella, `ui.button.variant`, que de fábrica es `solid` |
| `color` | `primary \| secondary \| destructive \| success \| warning \| info` | — | Sin él, `ui.button.color`, que de fábrica es `primary` |
| `loading` | `boolean` | `false` | Giro y sin pulsaciones |
| `disabled` | `boolean` | `false` | Deshabilitado |
| `block` | `boolean` | `false` | Todo el ancho |
| `type` | `button \| submit \| reset` | `button` | El `type` del `<button>`. No se usa en un enlace |
| `action` | `(event: MouseEvent) => unknown` | — | Se llama al pulsar. Si devuelve una promesa, carga hasta que termine |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Contenido, después de `label` |
| `icon` | En el lugar del icono izquierdo |
| `iconRight` | En el lugar del icono derecho |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `actionError` | `unknown` | La promesa de `action` ha fallado. Si nadie lo escucha, el error llega al `errorHandler` de Vue |

## Accesibilidad

- En carga lleva `aria-busy="true"` y `aria-disabled="true"`, no `disabled`, para no perder el foco.
- Un enlace deshabilitado o en carga lleva `aria-disabled="true"` y `tabindex="-1"`, y no navega ni con el teclado.
- Un botón de solo icono no tiene nombre: pásale `aria-label`.
