import http from 'node:http'
import {readFile} from 'node:fs/promises'

const root = new URL('../src/', import.meta.url)
const formats = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  png: 'image/png',
  woff2: 'font/woff2'
}
const port = Number(process.env.PORT || 5173)

// Serve supported files from src/ and map the site root to index.html.
http
  .createServer(async (req, res) => {
    const path = req.url.split('?')[0].replace(/^\/$/, '/index.html')
    const extension = path.split('.').pop()
    if (!Object.hasOwn(formats, extension) || !/^\/(?:[\w-]+\/)*[\w-]+\.\w+$/.test(path)) {
      return res.writeHead(404).end()
    }

    try {
      const file = await readFile(new URL(path.slice(1), root))
      res.writeHead(200, {'Content-Type': formats[extension], 'Cache-Control': 'no-cache'})
        .end(file)
    } catch {
      res.writeHead(404).end()
    }
  })
  .listen(port, '127.0.0.1', () => console.log('Wild Portal  http://localhost:' + port))
