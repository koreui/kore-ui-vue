# KoreToolbar

```vue
<KoreToolbar variant="bordered" aria-label="Formato">
    <template #start><KoreButton label="Negrita" /></template>
    <template #end><KoreButton label="Guardar" /></template>
</KoreToolbar>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `variant` | `default \| bordered` | `ui.toolbar.variant` | |
| `justify` | `between \| start \| center \| end` | `between` | |
| `wrap` | `boolean` | `true` | Lo que no cabe pasa a otra línea |
| `role` | `string \| false` | `toolbar` | `false` si no es una barra de herramientas |
| `ariaLabel` | `string` | — | |

Slots `start`, el principal y `end`. Con el rol `toolbar`, las flechas, Inicio y Fin recorren los controles; un campo de texto conserva las suyas.
