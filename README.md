# @kore-ui/vue

KoreUi para Vue 3 e Inertia: los mismos componentes, tokens y textos que [kore-ui](https://github.com/koreui/kore-ui) (Blade + Livewire), sin Livewire ni Alpine. Funciona con cualquier backend de Inertia; se desarrolla y prueba contra Laravel para Rust.

> En desarrollo (0.x). Aún no está en npm: se instala con el paquete de cada [versión](https://github.com/koreui/kore-ui-vue/releases). Instalar el repositorio directamente no sirve, porque no lleva el código compilado. Los cambios, en [CHANGELOG.md](CHANGELOG.md).

## Uso

```bash
npm install https://github.com/koreui/kore-ui-vue/releases/download/v0.1.0/kore-ui-vue-0.1.0.tgz @lucide/vue
```

```css
/* resources/css/app.css */
@import 'tailwindcss';
@import '@kore-ui/vue/theme.css';
```

```vue
<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { KoreButton, KoreInput, provideKoreErrors } from '@kore-ui/vue';

const form = useForm({ email: '' });
provideKoreErrors(() => form.errors);
</script>

<template>
    <form @submit.prevent="form.post('/usuarios')">
        <KoreInput v-model="form.email" name="email" label="Correo" />
        <KoreButton type="submit" label="Guardar" :loading="form.processing" />
    </form>
</template>
```

Instalación completa: [docs/getting-started.md](docs/getting-started.md).

## Desarrollo

```bash
nvm use            # Node 24
npm install
npm test
npm run types:check
npm run build
```

`theme/kore-theme.css` y `src/locale/` se generan desde `kore-ui`: `npm run theme:sync` y `npm run locale:sync`.
