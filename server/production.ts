import http from 'node:http'
import { createApiMiddleware } from './api/router.js'

const host = process.env.HOST ?? '127.0.0.1'
const port = Number(process.env.PORT ?? 8788)

const middleware = createApiMiddleware()

http
  .createServer((req, res) => {
    void middleware(req, res, () => {
      res.statusCode = 404
      res.setHeader('Content-Type', 'text/plain')
      res.end('Not Found')
    })
  })
  .listen(port, host, () => {
    console.log(`[immortal-arms-api] listening on http://${host}:${port}`)
  })
