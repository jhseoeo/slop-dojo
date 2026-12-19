import { getTranslations } from 'next-intl/server'
import { highlightGo } from '@/code/highlight'
import { HeroSample } from './HeroSample'

// 첫 화면 왼쪽: 무엇을 하는 곳인지 보여 주는 실제 슬롭 한 조각 (DESIGN.md Layout 홈). 홈과 로그인이 같이 쓴다.
// 예시는 첫 트랙(Go)의 코드지만 문구는 언어를 전제하지 않는다.
const SAMPLE = `func loadUsers(db *sql.DB) []User {
	rows, _ := db.Query("SELECT id, name FROM users")
	var users []User
	for rows.Next() {
		var u User
		rows.Scan(&u.ID, &u.Name)
		users = append(users, u)
	}
	return users
}`
const SAMPLE_LINE = 2

export async function Hero() {
  const t = await getTranslations('picker')
  const tr = await getTranslations('review')
  const sample = await highlightGo(SAMPLE)
  return (
    <section className="space-y-8">
      <div className="space-y-4">
        <h1 className="max-w-[18ch] text-display">{t('title')}</h1>
        <p className="max-w-prose text-graphite">{t('intro')}</p>
      </div>
      <figure aria-label={t('sampleCaption')} className="space-y-3">
        <HeroSample name="users.go" lines={sample} marked={SAMPLE_LINE} stamp={tr('note.caught')} />
        <figcaption className="flex gap-3 border-l-2 border-highlighter pl-3 text-sm">
          <span className="shrink-0 font-mono text-graphite">users.go:{SAMPLE_LINE}</span>
          <span>{t('sampleNote')}</span>
        </figcaption>
      </figure>
    </section>
  )
}
