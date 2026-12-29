# Aspecto común

Borde, sombra, relleno y densidad de todas las superficies a la vez.

## Uso básico

```ts
createKoreUi({
    ui: {
        look: { shadow: false },
        card: { shadow: true },
    },
});
```

Manda lo más concreto: la prop, después `ui.<componente>`, después `ui.look` y, por último, lo que haga el componente. `null` es «no opino».

## Banderas

| Clave | La usan |
|---|---|
| `bordered` | [KoreCard](card.md), `KoreStats`, `KoreTable`, [KoreDescriptions](descriptions.md) y `KoreNavbar` |
| `shadow` | [KoreCard](card.md), `KoreStats`, `KoreTable` |
| `padding` | [KoreCard](card.md), `KoreStats` |
| `compact` | `KoreTable` |
