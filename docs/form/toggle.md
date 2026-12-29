# KoreToggle

```vue
<KoreToggle v-model="form.avisos" name="avisos" label="Avisos" description="Un resumen semanal" />
<KoreToggle v-model="oscuro" label="Modo oscuro" :on-icon="Moon" :off-icon="Sun" />
<KoreToggle v-model="mantenimiento" label="Mantenimiento" size="lg" on-label="ON" off-label="OFF" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label`, `description` | `string` | — | También como slots: el de por defecto y `description` |
| `labelPosition` | `left \| right` | `right` | |
| `onLabel`, `offLabel` | `string` | — | Texto dentro de la pista. Cabe bien en `lg` |
| `onIcon`, `offIcon` | componente o `string` | — | Icono dentro del botón |
| `trueValue`, `falseValue` | cualquiera | `true`, `false` | Lo que guarda el `v-model` |
| `loading` | `boolean` | `false` | Giro en el botón; no admite clics |
| `beforeChange` | `(valor) => unknown` | — | Se espera antes de cambiar |
| `size`, `name`, `id`, `error`, `showError`, `disabled`, `readonly`, `required`, `animated` | | | Como en [input](input.md) |

Evento: `changeError`, con el error de `beforeChange`.

## Guardar al momento

```vue
<KoreToggle
    v-model="activo"
    label="Publicado"
    :before-change="(valor) => visitAsync((callbacks) => router.patch(`/articulos/${id}`, { activo: valor }, callbacks))"
    @change-error="toast.error('No se pudo guardar')"
/>
```

El interruptor no cambia hasta que la función termina. Si devuelve `false` o falla, se queda como estaba. Mientras espera conserva el foco.

## Accesibilidad

Es una casilla nativa con `role="switch"`. Necesita `label` o `aria-label`. Los textos de la pista son decorativos: no entran en su nombre.

## Novedades frente a kore-ui

`beforeChange`, `loading`, iconos, `readonly`, `trueValue`/`falseValue`, borde de error y etiquetas con contenido propio.

## Diferencias con el original

- Pulsar la descripción también lo cambia, menos en sus enlaces.

El botón queda centrado en la pista; en el original le faltan 2px por abajo y por la derecha.
