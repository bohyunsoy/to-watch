import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const args = process.argv.slice(2).filter((arg) => arg !== '--strictPort')
const mapped = args.map((arg) => (arg === '--host' ? '--hostname' : arg))
const command = process.env.TO_WATCH_PRODUCTION_PREVIEW ? 'start' : 'dev'
const child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), command, ...mapped], {
  stdio: 'inherit',
})
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal))
child.on('exit', (code) => {
  process.exitCode = code ?? 1
})
