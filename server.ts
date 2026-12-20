import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createServer as createVite } from 'vite'
import { normalize } from './usage.ts'

const server = createServer()
const vite = await createVite({ server: { middlewareMode: true, hmr: { server } } })
server.on('request', async (req, res) => {
  if (req.url !== '/api/usage') return vite.middlewares(req, res)
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  try {
    const source = await readFile('data/service-usage.json', 'utf8')
    res.end(JSON.stringify(normalize(JSON.parse(source))))
  } catch (error) {
    res.statusCode = 500
    res.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }))
  }
})
server.listen(5173, '127.0.0.1', () => console.log('http://127.0.0.1:5173'))
