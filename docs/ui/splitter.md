# KoreSplitter

```vue
<KoreSplitter state-key="correo" class="h-96">
    <KoreSplitterPanel :size="25" :min-size="15" collapsible>Carpetas</KoreSplitterPanel>
    <KoreSplitterPanel :min-size="30">Mensajes</KoreSplitterPanel>
</KoreSplitter>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:sizes` | `number[]` | — | El tanto por ciento de cada panel |
| `orientation` | `horizontal \| vertical` | `ui.splitter.orientation` | En vertical necesita un alto |
| `gutterSize` | `number` | `ui.splitter.gutterSize` (`8`) | Píxeles de la zona de agarre |
| `stateKey` | `string` | — | Recuerda los tamaños en este navegador |
| `disabled`, `animated` | | | |

`resized` llega al soltar, o al mover la barra con el teclado; `v-model:sizes`, todo el rato.

**KoreSplitterPanel:** `size`, `minSize`, `maxSize` (en tanto por ciento), `collapsible` e `id`. Los que no llevan `size` se reparten lo que quede. Tienen que ir directamente en el slot. Un `KoreSplitter` dentro de un panel ocupa todo su alto.

**Teclado**, con el foco en la barra: flechas (Mayús, a pasos de 10), Inicio, Fin, e Intro para cerrar o abrir el panel `collapsible`. Doble clic vuelve al reparto con el que empezó, el de `size` o el del `v-model`.

Si un panel se va con `v-if`, los demás se reparten su hueco conservando la proporción, y al volver recupera su tamaño. Un `v-model` que no sume cien se ajusta.

Con `stateKey` y SSR, el servidor pinta los tamaños de fábrica y los guardados llegan al montar.

## Novedades frente a kore-ui

`v-model:sizes`, `resized`, `collapsible`, doble clic y paneles que entran y salen con `v-if`.
