import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import postcss from 'postcss'
import tailwind from '@tailwindcss/postcss'

await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await cp('public', 'dist', { recursive: true })
const source = await readFile('app/globals.css', 'utf8')
const { css } = await postcss([tailwind()]).process(source, { from: 'app/globals.css' })
await writeFile('dist/app.css', css)
await build({
  entryPoints: ['app/hosted-demo.tsx'],
  outfile: 'dist/app.js',
  bundle: true,
  minify: true,
  jsx: 'automatic',
  define: {
    'process.env.NODE_ENV': '"production"',
    'process.env.TO_WATCH_HOSTED_DEMO': '"true"',
    'process.env.NEXT_PUBLIC_SUPABASE_URL': 'undefined',
    'process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY': 'undefined',
  },
})
await writeFile('dist/index.html', `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<meta name="description" content="매달 새로운 영화를 만나고, 한 편씩 감상하며 성장하세요.">
<title>Too Watch — Make watching a habit.</title>
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/icon-192.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="stylesheet" href="/app.css">
<script defer src="/app.js"></script>
</head>
<body><div id="app"></div><noscript>영화 감상 목록을 보려면 JavaScript를 켜주세요.</noscript></body>
</html>
`)

const js = await readFile('dist/app.js')
const revision = createHash('sha256').update(js).update(css).digest('hex').slice(0, 12)
const worker = await readFile('dist/sw.js', 'utf8')
await writeFile('dist/sw.js', worker.replace('to-watch-shell-v1', 'to-watch-shell-' + revision))
