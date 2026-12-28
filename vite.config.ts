import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [vue()],
    build: {
        lib: {
            entry: { index: 'src/index.ts', inertia: 'src/inertia/index.ts' },
            formats: ['es'],
        },
        // Tailwind lee las clases de dist/: minificar no las rompe, pero sin
        // minificar el consumidor puede depurar y su bundler ya minifica.
        minify: false,
        sourcemap: true,
        rollupOptions: {
            external: [/^vue($|\/)/, /^@inertiajs\//, /^@floating-ui\//, /^@lucide\//],
        },
    },
    test: {
        environment: 'jsdom',
        include: ['tests/**/*.test.ts'],
        restoreMocks: true,
    },
});
