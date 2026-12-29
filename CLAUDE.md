# kore-ui-vue — instrucciones de sesión

> Lo general del monorepo está en `../CLAUDE.md`. La spec es `../docs/kore-ui-vue.md`. El original que se porta es `../kore-ui/` (Blade + Alpine), **solo lectura** desde aquí.

## Entorno

Node 24 (`.nvmrc`): `. ~/.nvm/nvm.sh && nvm use 24`.

```bash
npm test                # unitarios (Vitest + jsdom)
npm run types:check     # vue-tsc
npm run build           # dist/ (no se versiona)
npm run theme:check     # el tema es copia exacta del original
npm run locale:check    # los textos también (necesita PHP)
```

Las e2e viven en `../demo-vue-rust/e2e`.

## Reglas

- **El original es el mínimo, no el tope.** Antes de escribir un componente se leen su Blade, su JS, sus tests y su doc en `../kore-ui/`: marcan qué debe existir, el estilo y los nombres de prop (en camelCase). Sus comentarios explican fallos ya sufridos: conservar la solución y, resumido, el motivo.
- **Y se amplía con lo que Vue permite** y Blade no: slots con datos, genéricos en las props, funciones asíncronas como prop, composables, estado inmediato en el cliente, componentes como contenido, virtualización, más variantes. Una mejora entra si resuelve algo que alguien haría de verdad, respeta el sistema visual, no complica el uso básico y llega con tests y doc.
- **El tema y los textos no se editan aquí.** `theme/kore-theme.css` y `src/locale/*.ts` se generan. Un texto que solo existe en la versión Vue va en `src/locale/propios.json` (grupo `vue`, en los dos idiomas) seguido de `npm run locale:sync`. Tocar `kore-ui` necesita permiso del usuario.
- **Solo utilidades del sistema:** `kore-control`, `kore-panel`, `kore-pop`, `kore-fade`, `kore-drawer`, `kore-focus`, `kore-transition`, `shadow-kore-*`, `rounded-kore-*`, colores `*-kore-*`. Nada de `shadow-sm`, `rounded-md`, `duration-N`, `focus:ring-*` ni colores de Tailwind.
- **Animación por CSS, con `v-show`.** `kore-pop`, `kore-fade` y `kore-drawer` animan leyendo `display: none`, que es lo que escribe `v-show`. No usar `<Transition>` donde basten.
- **Ningún texto en el código.** Sale de `useKoreConfig().messages`, en español e inglés.
- **SSR.** Nada de `window`/`document` al renderizar ni en `setup`. Ids con `useId()`. Ningún estado mutable en el módulo: cuelga de `createKoreUi()`.
- **Props booleanas:** Vue convierte en `false` una booleana ausente. Si la ausencia significa otra cosa hay que declararla en `withDefaults` (`showError: true`, `closeOnEscape: undefined`).
- **Formularios:** todos usan `useField()` + `<KoreField>`, `inheritAttrs: false` y `defineModel`.
- **Lo que se abre por encima** usa `useLayer()` (Escape solo cierra lo de arriba) y marca su raíz teleportada con `data-kore-layer`.
- **Tailwind lee `dist/`:** las clases van enteras en el código, nunca concatenadas a trozos (`'bg-kore-' + color`).
- **Comentarios y tests en español**, y solo cuando dicen algo que el código no dice.
- **Los documentos son para quien solo usa Vue.** En este orden: qué es (un párrafo), `## Uso básico`, funciones, estados, `## Props`, `## Slots`, `## Eventos`, `## Métodos`, `## Teclado` y `## Accesibilidad`; las que no apliquen, fuera. Mismos títulos que el documento de `../kore-ui/docs` cuando la sección existe en los dos.
  - Tabla de props con cuatro columnas, `Prop | Tipo | De fábrica | Descripción`: todas las del componente, una por fila, `—` si no hay valor y las barras escapadas (`sm \| md`). `Prop` encabeza solo tablas de props; para columnas, filtros u opciones, `Clave`. Con varios componentes, una tabla bajo cada `### KoreNombre`.
  - Los bloques de código dicen su lenguaje, y los enlaces entre documentos son relativos.
  - Lo que solo interesa a quien viene de kore-ui va en `docs/venir-de-livewire.md`, por componente.
  - Al reescribir uno, añadirlo a `CUBIERTOS` en `tests/docs.test.ts`.
- Un componente está terminado cuando cumple el punto 7 de la spec.
