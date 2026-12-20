import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { highlightGo } from '@/code/highlight'
import { HeroSample } from './HeroSample'

// 첫 화면 (DESIGN.md Layout 홈): 무엇을 하는 곳인지 말하고, 바로 아래에서 실제 리뷰 문제 하나를 풀어 보게 한다. 홈과 로그인이 같이 쓴다.
// 도구가 잡는 버그가 아니라 테스트는 통과하는데 요청과 다르게 동작하는 코드다 (content/go/problems/review.slice-window.001).
// actions는 소개 바로 아래 자리다: 로그인 버튼, 또는 이어서 하기와 트랙.
const SAMPLE = `func activeOrders(orders []Order) []Order {
	active := orders[:0]
	for _, o := range orders {
		if !o.Canceled {
			active = append(active, o)
		}
	}
	sort.Slice(active, func(i, j int) bool {
		return active[i].CreatedAt < active[j].CreatedAt
	})
	return active
}`
const SAMPLE_LINE = 2

const code = (chunks: ReactNode) => <code className="font-mono text-[0.9em] text-ink">{chunks}</code>

export async function Hero({ actions }: { actions: ReactNode }) {
  const t = await getTranslations('picker')
  const tr = await getTranslations('review')
  const sample = await highlightGo(SAMPLE)
  return (
    <div className="space-y-16">
      <section className="space-y-5">
        <h1 className="max-w-[18ch] text-display">{t('title')}</h1>
        <p className="max-w-[60ch] text-lg leading-relaxed text-graphite">{t('intro')}</p>
        <div className="pt-3">{actions}</div>
      </section>
      <HeroSample
        caption={t('sample.caption')}
        file={{ name: 'orders.go', lines: sample }}
        answer={SAMPLE_LINE}
        text={{
          request: t('sample.request'),
          requestText: t('sample.requestText'),
          passed: t('sample.passed'),
          ask: t('sample.ask'),
          notThis: t('sample.notThis'),
          reveal: t('sample.reveal'),
          caught: tr('note.caught'),
          structure: t('sample.structure'),
          structureName: t('sample.structureName'),
          instruction: t('sample.instruction'),
        }}
        structureText={t.rich('sample.structureText', { c: code })}
        instructionText={t.rich('sample.instructionText', { c: code })}
      />
    </div>
  )
}
