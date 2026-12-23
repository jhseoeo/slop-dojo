'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import type { ReactNode } from 'react'
import { isLanguageId } from '@/languages'
import { dexPath } from '@/paths'

// 헤더의 도감 링크. 보고 있는 언어의 도감으로 바로 간다. 언어가 없는 화면에서는 /dex가 마지막으로 공부한 언어로 보낸다.
export function DexLink({ children }: { children: ReactNode }) {
  const { lang } = useParams<{ lang?: string }>()
  return (
    <Link href={isLanguageId(lang) ? dexPath(lang) : '/dex'} className="text-graphite hover:text-ink">
      {children}
    </Link>
  )
}
