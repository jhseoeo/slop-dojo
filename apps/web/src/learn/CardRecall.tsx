'use client'

import { useTranslations } from 'next-intl'
import { Markdown } from '@/markdown/Markdown'
import { CardExample } from './CardExample'
import type { LessonCard } from './lessonCard'

// 틀린 문제의 답이 열린 뒤, 놓친 밑구조의 설명 카드를 그 자리에서 펼친다. 처음에는 접혀 있다.
// 화면만 바뀐다. 레슨으로 가지 않고 진도, 도감, 복습 날짜에도 남기지 않는다.
export function CardRecall({ cards }: { cards: LessonCard[] }) {
  const t = useTranslations('card')
  if (cards.length === 0) return null
  return (
    <div className="space-y-4">
      {cards.map((c) => (
        <details key={c.id} data-card-recall={c.id} className="border-t border-rule pt-4">
          <summary className="w-fit cursor-pointer rounded-sm font-medium">{t('recall', { title: c.title })}</summary>
          <div className="space-y-4 pt-4">
            {/* 레슨에서는 코드 옆에 글이 있다. 여기는 한 열이라 글을 먼저 둔다. 코드가 먼저면 글이 화면 밖에서 시작한다 */}
            {/* 글에 나오는 줄 번호를 왼쪽에 있는 문제 코드의 번호로 읽지 않게 한다 */}
            <p className="text-sm text-graphite">{t('recallLines')}</p>
            {c.pages.map((v) => (
              <div key={v.id} className="space-y-4">
                <Markdown source={v.prompt} />
                <CardExample view={v} />
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  )
}
