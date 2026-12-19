import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { highlightGo } from '@/code/highlight'
import { HeroSample } from './HeroSample'

// 첫 화면 왼쪽: 이 사이트가 무엇을 연습시키는지 실제 리뷰 문제 하나로 보여 준다 (DESIGN.md Layout 홈). 홈과 로그인이 같이 쓴다.
// 도구가 잡는 버그가 아니라 테스트는 통과하는데 요청과 다르게 동작하는 코드를 보여 준다.
// 코드는 content/go/problems/review.slice-window.001의 activeOrders다.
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

const code = (chunks: ReactNode) => <code className="font-mono text-ink">{chunks}</code>

export async function Hero() {
  const t = await getTranslations('picker')
  const tr = await getTranslations('review')
  const sample = await highlightGo(SAMPLE)
  return (
    <section className="space-y-10">
      <div className="space-y-4">
        <h1 className="max-w-[16ch] text-display">{t('title')}</h1>
        <p className="max-w-prose text-graphite">{t('intro')}</p>
      </div>
      <figure aria-label={t('sample.caption')} className="space-y-4">
        <div className="space-y-1.5">
          <p className="font-mono text-label-md text-graphite">{t('sample.request')}</p>
          <p className="rounded-md bg-surface px-4 py-3">{t('sample.requestText')}</p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <p className="font-mono text-label-md text-graphite">{t('sample.code')}</p>
            <p className="font-mono text-label-md text-jade">{t('sample.passed')}</p>
          </div>
          <HeroSample name="orders.go" lines={sample} marked={SAMPLE_LINE} stamp={tr('note.caught')} />
        </div>
        <div className="grid grid-cols-2 gap-6 text-sm">
          <div className="space-y-1.5">
            <p className="font-mono text-label-md text-graphite">
              {t('sample.structure')}: <span className="text-blue-pencil">{t('sample.structureName')}</span>
            </p>
            <p>{t.rich('sample.structureText', { c: code })}</p>
          </div>
          <div className="space-y-1.5">
            <p className="font-mono text-label-md text-graphite">{t('sample.instruction')}</p>
            <p className="rounded-md border border-highlighter/40 px-3 py-2">{t.rich('sample.instructionText', { c: code })}</p>
          </div>
        </div>
      </figure>
    </section>
  )
}
