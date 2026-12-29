import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [vue()],
    build: {
        lib: {
            entry: { index: 'src/index.ts', 'inertia/index': 'src/inertia/index.ts' },
            formats: ['es'],
        },
        // Tailwind lee las clases de dist/: minificar no las rompe, pero sin
        // minificar el consumidor puede depurar y su bundler ya minifica.
        minify: false,
        sourcemap: true,
        rollupOptions: {
            external: [/^vue($|\/)/, /^@inertiajs\//, /^@floating-ui\//, /^@lucide\//],
            // Un archivo por módulo: con uno solo, el bundler de la aplicación junta en el
            // mismo trozo todos los componentes que usa, y cada página los carga todos.
            output: { preserveModules: true, preserveModulesRoot: 'src', entryFileNames: '[name].js' },
        },
    },
    test: {
        environment: 'jsdom',
        include: ['tests/**/*.test.ts'],
        restoreMocks: true,
    },
});
