// e2e 서버와 같은 프로세스에 먼저 읽히는 조각 (playwright.config.ts의 --import). 앱 코드는 이것을 모르고, 배포에도 들어가지 않는다.
// 복습은 하루 뒤에 열린다. 시계를 바꾸지 않고 사용자의 학습 기록을 며칠 앞으로 옮겨서 그만큼 지난 것과 같게 만든다.
// e2e DB는 서버 프로세스의 메모리에만 있어서 밖에서 고칠 수 없다. 그래서 앱이 연 DB를 여기서 받아 쓴다.
import { createServer } from 'node:http'
import type { PGlite } from '@electric-sql/pglite'
import { TIME_PORT } from './time-port.ts'

const app = globalThis as typeof globalThis & { __prolangDb?: { pglite?: PGlite } } // src/db/client.ts가 둔다

// 사용자별 표의 시각과 날짜 전부. 새 열이 생겨도 따라간다.
// 세션은 시간대 없는 시각을 써서 빠진다. 그래서 며칠이 지나도 로그인은 남는다.
const COLUMNS = `
  select table_name, column_name from information_schema.columns
  where table_schema = 'public' and data_type in ('timestamp with time zone', 'date')
    and table_name in (select table_name from information_schema.columns where table_schema = 'public' and column_name = 'user_id')`

async function passDays(email: string, days: number) {
  const db = app.__prolangDb?.pglite
  if (!db) throw new Error('the app has not opened its PGlite database')
  await db.transaction(async (tx) => {
    const user = (await tx.query<{ id: string }>('select id from "user" where email = $1', [email])).rows[0]
    if (!user) throw new Error(`no user ${email}`)
    const { rows } = await tx.query<{ table_name: string; column_name: string }>(COLUMNS)
    for (const { table_name: t, column_name: c } of rows) {
      // 멀리 보냈다가 제자리로 옮긴다. 바로 옮기면 하루 단위 키(grading_usage)가 전날 행과 잠깐 겹쳐 실패한다.
      for (const by of [days + 10_000, -10_000]) {
        await tx.query(`update "${t}" set "${c}" = "${c}" - make_interval(days => $2::int) where user_id = $1`, [user.id, by])
      }
    }
  })
}

createServer((req, res) => {
  const q = new URL(req.url ?? '/', 'http://localhost').searchParams
  passDays(q.get('email') ?? '', Number(q.get('days'))).then(
    () => res.end('ok'),
    (e: unknown) => res.writeHead(500).end(String(e)),
  )
}).listen(TIME_PORT, '127.0.0.1')
