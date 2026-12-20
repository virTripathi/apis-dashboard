import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { normalize } from './usage.ts'

const server = createServer()
const production = process.env.NODE_ENV === 'production'
const vite = production
  ? null
  : await (
      await import('vite')
    ).createServer({
      server: { middlewareMode: true, hmr: { server } },
    })

server.on('request', async (req, res) => {
  const { pathname: path, searchParams } = new URL(req.url ?? '/', 'http://localhost')
  try {
    if (path === '/api/usage' || path === '/api/records') {
      res.setHeader('Cache-Control', 'no-store')
      const source = await readFile('data/service-usage.json', 'utf8')
      res.setHeader('Content-Type', 'application/json')
      const input = JSON.parse(source)
      if (path === '/api/records') {
        const records = input.filter(
          (row: { date: string; service: string }) =>
            row.date === searchParams.get('date') &&
            row.service.trim().toLowerCase() === searchParams.get('service'),
        )
        if (!records.length) res.statusCode = 404
        res.end(JSON.stringify(records, null, 2))
      } else res.end(JSON.stringify(normalize(input)))
      return
    }
    if (vite) return vite.middlewares(req, res)
    const file = path === '/' ? '/index.html' : path
    if (file !== '/index.html' && !/^\/assets\/[\w-]+\.(js|css)$/.test(file)) {
      res.writeHead(404).end('Not found')
      return
    }
    const content = await readFile('dist' + file)
    res.setHeader(
      'Content-Type',
      file.endsWith('.js')
        ? 'text/javascript'
        : file.endsWith('.css')
          ? 'text/css'
          : 'text/html; charset=utf-8',
    )
    res.end(content)
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }))
  }
})
server.listen(5173, production ? '0.0.0.0' : '127.0.0.1', () =>
  console.log('Service health listening on port 5173'),
)
