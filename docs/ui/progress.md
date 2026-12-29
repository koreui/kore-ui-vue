# KoreProgress y KoreProgressCircle

Barra o círculo que muestra cuánto ha avanzado una operación, con un valor conocido o sin él.

## Uso básico

```vue
<script setup lang="ts">
import { KoreProgress, KoreProgressCircle } from '@kore-ui/vue';
</script>

<template>
    <KoreProgress label="Subiendo" :value="40" show-value />
    <KoreProgressCircle :value="65" label="Disco" />
</template>
```

`value` se compara con `max` (100 de fábrica), y el porcentaje queda entre 0 y 100.

## El texto del valor

`show-value` enseña el porcentaje redondeado. `format` lo cambia, y es también lo que lee un lector de pantalla:

```vue
<KoreProgress :value="2" :max="5" show-value :format="(valor, max) => `${valor} de ${max}`" />
```

## Colores

`primary` (el de fábrica), `success`, `warning`, `destructive` e `info`. Con `auto` el color depende del porcentaje: `destructive` por debajo del 40 %, `warning` desde el 40 % y `success` desde el 75 %.

```vue
<KoreProgress :value="85" color="auto" />
```

## Tamaños

La barra admite `sm`, `md` y `lg`. El círculo, además, `xl`: miden 64, 80, 112 y 144 px. `stroke-width` cambia el grosor de su trazo.

```vue
<KoreProgress :value="50" size="lg" />
<KoreProgressCircle :value="50" size="xl" :stroke-width="4" />
```

## Rayas

`striped` pinta la barra con rayas y `animated` las pone en movimiento. `animated` ya incluye las rayas.

```vue
<KoreProgress :value="70" striped />
<KoreProgress :value="70" animated color="info" />
```

## Sin valor conocido

Con `indeterminate`, o sin `value`, el indicador se mueve sin decir cuánto falta y no enseña ningún porcentaje.

```vue
<KoreProgress indeterminate label="Procesando..." />
```

## Dentro del círculo

El slot sustituye al porcentaje:

```vue
<KoreProgressCircle :value="3" :max="4">
    <template #default="{ percent, text }">{{ text }}</template>
</KoreProgressCircle>
```

## Props

### KoreProgress

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `value` | `number \| null` | — | Valor actual. Sin él, la barra se mueve sin decir cuánto falta |
| `max` | `number` | `100` | Valor que equivale al 100 % |
| `size` | `sm \| md \| lg` | — | Grosor de la barra. Sin ella, `ui.progress.size` (`md`) |
| `color` | `primary \| success \| warning \| destructive \| info \| auto` | — | Color. Sin ella, `ui.progress.color` (`primary`) |
| `label` | `string` | — | Texto sobre la barra, y su nombre para un lector de pantalla |
| `showValue` | `boolean` | `false` | Enseña el porcentaje sobre la barra |
| `format` | `(valor: number, max: number) => string` | — | El texto del valor. Sin ella, el porcentaje |
| `indeterminate` | `boolean` | `false` | Animación continua en lugar de un valor |
| `striped` | `boolean` | `false` | Barra con rayas |
| `animated` | `boolean` | `false` | Rayas en movimiento. No necesita `striped` |

### KoreProgressCircle

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `value` | `number \| null` | — | Valor actual. Sin él, el círculo gira sin decir cuánto falta |
| `max` | `number` | `100` | Valor que equivale al 100 % |
| `size` | `sm \| md \| lg \| xl` | — | Diámetro. Sin ella, `ui.progress.size` (`md`) |
| `color` | `primary \| success \| warning \| destructive \| info \| auto` | — | Color. Sin ella, `ui.progress.color` (`primary`) |
| `label` | `string` | — | Su nombre para un lector de pantalla. No se ve |
| `showValue` | `boolean` | `true` | Enseña el porcentaje en el centro |
| `format` | `(valor: number, max: number) => string` | — | El texto del valor. Sin ella, el porcentaje |
| `strokeWidth` | `number` | `8` | Grosor del trazo, en unidades de un lienzo de 100 × 100 |
| `indeterminate` | `boolean` | `false` | Gira en lugar de enseñar un valor |

## Slots

Solo `KoreProgressCircle` tiene slot.

| Slot | Datos | Descripción |
|---|---|---|
| `default` | `percent`, `text` | Lo que va en el centro, en lugar del porcentaje. No sale sin valor conocido |

## Configuración

Los comparten la barra y el círculo:

```ts
createKoreUi({
    ui: { progress: { size: 'md', color: 'primary' } },
});
```

## Accesibilidad

- Los dos llevan `role="progressbar"` con `aria-valuenow`, `aria-valuemin` y `aria-valuemax` en porcentaje. Sin valor conocido no se escriben.
- El nombre es `label`. Sin ella, «Progreso», o «Cargando» si no hay valor. En `KoreProgress`, un `aria-labelledby` o un `aria-label` tuyos van a la barra.
- Con `format`, su texto va en `aria-valuetext`.
