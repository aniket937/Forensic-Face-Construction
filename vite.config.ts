import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const execFileAsync = promisify(execFile)
const repoRoot = path.dirname(fileURLToPath(import.meta.url))

function composeFacePlugin(): Plugin {
  return {
    name: 'compose-face',
    configureServer(server) {
      server.middlewares.use('/api/compose-face', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405
          res.end('method not allowed')
          return
        }
        const py =
          process.env.ML_PYTHON || path.join(homedir(), '.venvs', 'forensic-ml', 'bin', 'python')
        const seed = randomBytes(4).readUInt32BE(0)
        const tmpDir = path.join(repoRoot, 'node_modules', '.tmp')
        const out = path.join(tmpDir, `composed-${seed}.png`)
        try {
          await mkdir(tmpDir, { recursive: true })
          await execFileAsync(
            py,
            ['ml/compose_face.py', path.join(repoRoot, 'Face Sketch Elements'), '--seed', String(seed), '--out', out],
            {
              cwd: repoRoot,
              timeout: 60_000,
              // compose_face.py is run as a script, so sys.path[0] is ml/ and the
              // `ml` package itself would not be importable without this.
              env: { ...process.env, PYTHONPATH: repoRoot },
            },
          )
          const png = await readFile(out)
          res.setHeader('Content-Type', 'image/png')
          res.setHeader('Cache-Control', 'no-store')
          res.end(png)
        } catch (err) {
          console.error('[compose-face] failed:', err)
          res.statusCode = 500
          res.end('compose_face failed')
        }
      })

      server.middlewares.use('/api/generate-face', async (req, res) => {
        if (req.method !== 'POST' && req.method !== 'GET') {
          res.statusCode = 405
          res.end('method not allowed')
          return
        }
        const py =
          process.env.ML_PYTHON || path.join(homedir(), '.venvs', 'forensic-ml', 'bin', 'python')
        try {
          await execFileAsync(
            py,
            ['ml/generate_to_previews.py'],
            {
              cwd: repoRoot,
              timeout: 60_000,
              env: { ...process.env, PYTHONPATH: repoRoot },
            },
          )
          // Read the generated face with cache-busting
          const png = await readFile(path.join(repoRoot, 'public', 'prototype_anchor.png'))
          res.setHeader('Content-Type', 'image/png')
          res.setHeader('Cache-Control', 'no-store')
          res.end(png)
        } catch (err) {
          console.error('[generate-face] failed:', err)
          // Fallback: generate a fresh face
          try {
            await execFileAsync(
              py,
              ['ml/generate_to_previews.py'],
              {
                cwd: repoRoot,
                timeout: 60_000,
                env: { ...process.env, PYTHONPATH: repoRoot },
              },
            )
            const png = await readFile(path.join(repoRoot, 'public', 'prototype_anchor.png'))
            res.setHeader('Content-Type', 'image/png')
            res.setHeader('Cache-Control', 'no-store')
            res.end(png)
          } catch (err2) {
            console.error('[generate-face] fallback failed:', err2)
            res.statusCode = 500
            res.end('generate_face failed')
          }
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), composeFacePlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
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
