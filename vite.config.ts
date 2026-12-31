import { createHash } from 'node:crypto'
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import vercel from './vercel.json' with { type: 'json' }

type Door = { GET: (r: Request) => Response | Promise<Response>; POST: (r: Request) => Promise<Response> }

/** Runs the server functions on this computer too, the way Vercel does later. */
const api = (): Plugin => {
  const answer =
    (name: string, load: () => Promise<Door>): Connect.NextHandleFunction =>
    async (req, res, next) => {
      try {
        const { GET, POST } = await load()
        const parts: Buffer[] = []
        for await (const part of req) parts.push(part as Buffer)
        const headers = new Headers(Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : [])))
        // The part of the address behind the name, with what is asked for.
        const url = `http://${req.headers.host}/api/${name}${(req.url ?? '').replace(/^\//, '')}`
        const reply = req.method === 'POST' ? await POST(new Request(url, { method: 'POST', headers, body: Buffer.concat(parts) })) : await GET(new Request(url, { headers }))
        res.statusCode = reply.status
        reply.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(Buffer.from(await reply.arrayBuffer()))
      } catch (e) {
        // Someone left in the middle of a question: nobody waits for an answer, and the server goes on.
        if (!req.complete) return void res.destroy()
        next(e)
      }
    }
  return {
    name: 'api',
    configureServer(server) {
      for (const name of ['biscuit', 'account']) server.middlewares.use(`/api/${name}`, answer(name, () => server.ssrLoadModule(resolve(`backend/${name}.ts`)) as Promise<Door>))
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/biscuit', answer('biscuit', () => import('./backend/biscuit.ts')))
      server.middlewares.use('/api/account', answer('account', () => import('./backend/account.ts')))
    },
  }
}

/** The last touches of a build: letters that load early, a picture for shared links, and the app for offline. */
const finish = (): Plugin => {
  let out = ''
  return {
    name: 'finish',
    apply: 'build',
    configResolved: (c) => void (out = resolve(c.root, c.build.outDir)),
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const letters = Object.keys(bundle ?? {}).filter((f) => /(fraunces-latin-600|nunito-sans-latin-(500|700))-normal[^/]*\.woff2$/.test(f))
        const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
        return {
          html: site ? html.replace('content="/share.png"', `content="https://${site}/share.png"`) : html,
          tags: letters.map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${f}`, crossorigin: '' }, injectTo: 'head' as const })),
        }
      },
    },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && !['sw.js', 'share.png', 'Nudgeling-deck.pdf'].includes(f.name))
        .map((f) => join(f.parentPath, f.name))
        .sort()
      const print = createHash('sha256')
      for (const f of files) print.update(f).update(readFileSync(f))
      const list = files.map((f) => `/${relative(out, f).split(sep).join('/')}`).map((f) => (f === '/index.html' ? '/' : f))
      const worker = readFileSync('frontend/src/offline.js', 'utf8').replace("'VERSION'", `'biscuit-${print.digest('hex').slice(0, 12)}'`).replace("['FILES']", JSON.stringify(list))
      writeFileSync(join(out, 'sw.js'), worker)
      // GitHub shows a PDF as pictures, without its links. From here the browser opens it, and they work.
      copyFileSync('docs/Nudgeling-deck.pdf', join(out, 'Nudgeling-deck.pdf'))
    },
  }
}

export default defineConfig(({ mode }) => {
  // The key stays on the server: only names that start with VITE_ ever reach the page.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ['GROQ_', 'ANTHROPIC_', 'DATABASE_']), process.env)
  return {
    root: 'frontend',
    envDir: process.cwd(),
    plugins: [react(), api(), finish()],
    // The letters come from node_modules, which is outside of the folder with the pages.
    server: { port: Number(process.env.PORT ?? 5180), strictPort: true, fs: { allow: [process.cwd()] } },
    preview: {
      port: Number(process.env.PORT ?? 4180),
      strictPort: true,
      // The same rules as on Vercel, so that a preview is a real test.
      headers: Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value])),
    },
    build: { target: 'es2022', outDir: resolve('dist'), emptyOutDir: true },
  }
})
