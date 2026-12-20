import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

// ~ The Vue plugin compiles the components for their tests, which pick happy-dom themselves
// ~ (`@vitest-environment happy-dom`)
export default defineConfig({
    plugins: [vue()],
});
