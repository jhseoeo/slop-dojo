import { cpSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url))

// 데모 페이지 전용 dev 서버. scripts/build.ts의 결과를 /artifacts/로 내려 준다.
cpSync(path('./dist/'), path('./demo/public/artifacts/'), { recursive: true })

// 서버까지 온 요청을 적어 두고 /hits로 돌려준다. e2e가 격리를 확인할 때 본다: 브라우저가 막은 요청은 여기 없다.
const hits: string[] = []
const logHits: Plugin = {
  name: 'log-hits',
  configureServer: (server) => {
    server.middlewares.use((req, res, next) => {
      if (req.url !== '/hits') {
        hits.push(`${req.url} ${req.headers.cookie ?? ''}`)
        return next()
      }
      res.end(JSON.stringify(hits))
    })
  },
}

export default defineConfig({ root: path('./demo/'), plugins: [logHits], server: { port: 5181, strictPort: true } })
