# KoreClipboard

Botón para copiar un texto al portapapeles, solo o junto al texto que copia.

## Uso básico

```vue
<script setup lang="ts">
import { KoreClipboard } from '@kore-ui/vue';
</script>

<template>
    <KoreClipboard text="npm i @kore-ui/vue" label="Comando" />
</template>
```

## Variantes

- `input` (de fábrica): un campo de solo lectura con el botón.
- `inline`: el texto y el botón, en la línea.
- `icon`: solo el botón.

La de fábrica se cambia en `createKoreUi({ ui: { clipboard: { variant: 'icon' } } })`. `size="sm"` hace el botón más pequeño, para ir en la misma línea que un texto; con `input` no cambia nada.

## Secretos

Con `secret` el texto se ve como puntos, pero se copia entero.

```vue
<KoreClipboard :text="token" label="Token" secret />
```

## Texto que se pide al pulsar

`text` puede ser una función, que se llama al pulsar y puede ser asíncrona:

```vue
<KoreClipboard :text="() => crearToken()" variant="icon" label="Token" />
```

Sin HTTPS se copia con el método antiguo del navegador, que puede fallar si la función tarda.

## Botón propio

El slot por defecto sustituye todo y recibe `copy`, `copied` y `busy`:

```vue
<KoreClipboard :text="enlace">
    <template #default="{ copy, copied }">
        <KoreButton :label="copied ? 'Copiado' : 'Copiar enlace'" @click="copy" />
    </template>
</KoreClipboard>
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `text` | `string \| (() => string \| Promise<string>)` | obligatoria | Lo que se copia |
| `variant` | `input \| inline \| icon` | — | Sin ella, `ui.clipboard.variant`, que de fábrica es `input` |
| `size` | `sm \| md` | `md` | Tamaño del botón |
| `label` | `string` | — | De qué es: el botón se llama «Copiar: Token» |
| `secret` | `boolean` | `false` | No se ve, pero se copia |
| `feedbackDuration` | `number` | `2000` | Milisegundos que dura el aviso de copiado |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `default` | En el lugar de todo el componente. Recibe `copy`, `copied` y `busy` |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `copied` | el texto | Se ha copiado |
| `failed` | el error | No se ha podido copiar |

## Métodos

| Método | Descripción |
|---|---|
| `copy()` | Copia, como al pulsar el botón |

## Accesibilidad

- El botón cambia de nombre al copiar o al fallar, y se anuncia con `role="status"`.
- Los textos salen de `messages.ui.copy`, `messages.ui.copied` y `messages.vue.copy_failed`.
