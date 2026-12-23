// Copies the PDF.js worker into public/ so the browser loads it as a plain script.
// Bundling it through webpack makes Terser fail on the worker's ES module syntax.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs')
const target = join(root, 'public', 'pdf.worker.min.mjs')

if (existsSync(source)) {
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(source, target)
}
