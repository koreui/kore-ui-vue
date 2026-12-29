# KoreAlert

Aviso en línea dentro de la página para informar de un estado (información, éxito, advertencia o error), con cierre manual o automático.

## Uso básico

```vue
<script setup lang="ts">
import { KoreAlert } from '@kore-ui/vue';
</script>

<template>
    <KoreAlert type="success" title="Éxito" description="Operación completada." />
    <KoreAlert type="destructive" title="Error">Algo salió mal.</KoreAlert>
</template>
```

El texto va en `description` o en el slot por defecto, que se pinta debajo.

## Tipos y variantes

`type` decide el color y el icono: `info`, `success`, `warning` o `destructive`. `variant` es `soft`, `solid` u `outline`; la de fábrica se cambia en `createKoreUi({ ui: { alert: { variant: 'outline' } } })`.

## Icono

`icon` cambia el icono del tipo por un componente, o por el nombre con el que se registró en `createKoreUi({ icons })`. `:show-icon="false"` lo quita, y el slot `icon` pinta otra cosa en su sitio.

```vue
<KoreAlert :icon="Rocket" title="Icono propio" />
```

## Con acción

El slot `action` va debajo del texto y recibe `close`:

```vue
<KoreAlert title="Actualización disponible">
    <template #action="{ close }">
        <KoreButton label="Actualizar" size="sm" @click="actualizar" />
        <KoreButton label="Ahora no" size="sm" variant="ghost" @click="close" />
    </template>
</KoreAlert>
```

## Cerrar

`closeable` añade un botón de cierre. `v-model:open` permite abrirlo y cerrarlo desde el código, y `close` avisa cuando se cierra con el botón, con `close` del slot `action` o por `timeout`.

```vue
<KoreAlert v-model:open="abierto" type="success" title="Guardado" closeable @close="olvidar" />
```

## Cierre automático

`timeout` son los segundos hasta que se cierra solo. La cuenta se para mientras tenga el ratón encima o el foco dentro.

```vue
<KoreAlert title="Cierre automático" :timeout="5" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `true` | Si se ve |
| `title` | `string` | — | Título |
| `description` | `string` | — | Texto |
| `type` | `info \| success \| warning \| destructive` | `info` | Color e icono |
| `variant` | `soft \| solid \| outline` | — | Aspecto. Sin él, `ui.alert.variant`, que de fábrica es `soft` |
| `icon` | `Component \| string` | — | Icono. Sin él, el del tipo |
| `showIcon` | `boolean` | `true` | `false` quita el icono |
| `closeable` | `boolean` | `false` | Botón de cierre |
| `timeout` | `number` | — | Segundos hasta cerrarse |
| `live` | `off \| polite \| assertive` | — | Cómo se anuncia. Sin él, `assertive` si hay `timeout` y `off` si no |
| `titleAs` | `string` | `h5` | La etiqueta del título, para que sea el encabezado que toque |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Contenido, debajo de `description` |
| `icon` | En el lugar del icono. No se pinta con `showIcon` en `false` |
| `action` | Botones o enlaces, debajo del texto. Recibe `close` |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:open` | `boolean` | Se ha cerrado |
| `close` | — | Se ha cerrado, con el botón, con `close` o por `timeout` |

## Accesibilidad

- Sin `timeout` ni `live` no lleva rol: un aviso que ya estaba al cargar la página no se lee de golpe.
- Con `assertive` lleva `role="alert"`, que interrumpe al lector de pantalla; con `polite`, `role="status"`. Pon `live` en los avisos que aparecen por algo que hizo el usuario.
- El botón de cierre se llama como `messages.ui.close` y, al cerrar con el foco dentro, este vuelve a donde estaba.
