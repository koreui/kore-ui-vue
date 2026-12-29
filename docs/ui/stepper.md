# KoreStepper

```vue
<KoreStepper v-model="paso" linear :before-change="validar">
    <KoreStepperItem id="datos" label="Datos" description="Quién eres">…</KoreStepperItem>
    <KoreStepperItem id="envio" label="Envío" lazy>…</KoreStepperItem>
    <template #navigation="{ next, previous, isFirst, isLast, busy }">
        <KoreButton label="Atrás" :disabled="isFirst" @click="previous" />
        <KoreButton label="Siguiente" :loading="busy" :disabled="isLast" @click="next" />
    </template>
</KoreStepper>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| number \| null` | — | El `id` del paso. Sin él, el primero |
| `variant` | `horizontal \| vertical \| compact` | `ui.stepper.variant` | |
| `linear` | `boolean` | `ui.stepper.linear` | Solo volver atrás o ir al siguiente |
| `beforeChange` | `({ to, from, forward }) => unknown` | — | Si devuelve `false`, no se cambia. Puede ser asíncrona |
| `skeleton` | `boolean \| number` | — | La silueta; un número, cuántos pasos |
| `animated` | `boolean` | `true` | |

El slot `navigation` recibe `next`, `previous`, `select(id)`, `isFirst`, `isLast`, `current`, `index` (desde cero), `total` y `busy`. Las tres funciones prometen `true` si se ha cambiado de paso, y también las expone el componente.

## Validar cada paso en Rust

```ts
async function validar({ from, forward }: KoreStepChange) {
    if (!forward) return true;
    try {
        await visitAsync((opciones) => formulario.post(`/pedido/${from}`, { ...opciones, preserveState: true }));
    } catch {
        return false;
    }
}
```

## KoreStepperItem

`id`, `label`, `description`, `icon`, `disabled`, `lazy` (como en [KoreTab](tab.md)) y `status`: `error` lo marca en rojo y `complete` lo da por hecho aunque esté delante. Sin `status`, lo que queda atrás está completo. Tiene que ir directamente en el slot de `KoreStepper`.

## Novedades frente a kore-ui

`beforeChange`, los datos del slot `navigation` y `lazy`. «Siguiente» salta los pasos deshabilitados, y el lector de pantalla oye si un paso está completado o tiene errores.
