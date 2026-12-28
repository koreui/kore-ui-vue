# Aspecto común

Borde, sombra, relleno y densidad de todas las superficies a la vez:

```ts
createKoreUi({
    ui: {
        look: { shadow: false },
        card: { shadow: true },
    },
});
```

Manda lo más concreto: la prop, después `ui.<componente>`, después `ui.look` y, por último, lo que haga el componente. `null` es «no opino».

| Bandera | La usan |
|---|---|
| `bordered` | `KoreCard`, `KoreStats`, `KoreTable`, `KoreDescriptions` |
| `shadow` | `KoreCard`, `KoreStats`, `KoreTable` |
| `padding` | `KoreCard`, `KoreStats` |
| `compact` | `KoreTable` |
