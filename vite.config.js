import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    base: '/Circuit-Viewer/',
    plugins: [
        tailwindcss(),
    ],
    server: {
    watch: {
        usePolling: true,
        interval: 300,
    },
    },
});