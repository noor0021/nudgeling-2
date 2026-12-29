import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Runs the one server function during development too, the way Vercel does later. */
const api = (): Plugin => ({
  name: 'api',
  configureServer(server) {
    server.middlewares.use('/api/biscuit', async (req, res) => {
      const { GET, POST } = (await server.ssrLoadModule('/api/biscuit.ts')) as typeof import('./api/biscuit.ts')
      const parts: Buffer[] = []
      for await (const part of req) parts.push(part as Buffer)
      const headers = new Headers(Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : [])))
      const url = `http://${req.headers.host}/api/biscuit`
      const answer = req.method === 'POST' ? await POST(new Request(url, { method: 'POST', headers, body: Buffer.concat(parts) })) : GET()
      res.statusCode = answer.status
      answer.headers.forEach((v, k) => res.setHeader(k, v))
      res.end(Buffer.from(await answer.arrayBuffer()))
    })
  },
})

export default defineConfig(({ mode }) => {
  // The key stays on the server: only names that start with VITE_ ever reach the page.
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'ANTHROPIC_'), process.env)
  return {
    plugins: [react(), api()],
    server: { port: Number(process.env.PORT ?? 5180), strictPort: true },
    preview: { port: Number(process.env.PORT ?? 4180), strictPort: true },
    build: { target: 'es2022' },
  }
})
