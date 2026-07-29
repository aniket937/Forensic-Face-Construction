import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Keep the WebGL stack in its own chunk so the landing page shell
        // paints before the (heavy) three.js runtime is parsed.
        // Vite 8 bundles with Rolldown, whose grouping option is
        // `codeSplitting` rather than Rollup's `manualChunks`.
        codeSplitting: {
          groups: [
            {
              name: 'three',
              test: /[\\/]node_modules[\\/](three|@react-three)[\\/]/,
            },
          ],
        },
      },
    },
  },
})
