import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

// ~ The Vue plugin compiles the components for their tests, which pick happy-dom themselves
// ~ (`@vitest-environment happy-dom`)
export default defineConfig({
    plugins: [vue()],
    resolve: {
        // ~ Workspace only: the linked @au packages have their own node_modules for development.
        // ~ Load these from this package only, so provide/inject and the query cache are shared,
        // ~ as in an app.
        dedupe: [
            'vue',
            'vue-router',
            'primevue',
            '@primevue/core',
            '@tanstack/vue-query',
            '@tanstack/query-core',
        ],
    },
});
