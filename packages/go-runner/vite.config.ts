import { createReadStream, statSync } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

// 데모 페이지 전용 dev 서버. toolchain/go/dist를 /artifacts/로 서빙한다.
const DIST = fileURLToPath(new URL('../../toolchain/go/dist/', import.meta.url))
const TYPES: Record<string, string> = {
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.gz': 'application/gzip',
}

function serveArtifacts(): Plugin {
  return {
    name: 'serve-go-artifacts',
    configureServer(server) {
      server.middlewares.use('/artifacts', (req, res, next) => {
        const rel = decodeURIComponent((req.url ?? '/').split('?')[0]!)
        const file = normalize(join(DIST, rel))
        if (!file.startsWith(DIST.endsWith(sep) ? DIST : DIST + sep)) return next()
        let size: number
        try {
          const st = statSync(file)
          if (!st.isFile()) return next()
          size = st.size
        } catch {
          return next()
        }
        res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
        res.setHeader('Content-Length', String(size))
        res.setHeader('Cache-Control', 'no-cache')
        createReadStream(file).pipe(res)
      })
    },
  }
}

export default defineConfig({
  root: fileURLToPath(new URL('./demo/', import.meta.url)),
  plugins: [serveArtifacts()],
  server: { port: 5179, strictPort: true },
})
