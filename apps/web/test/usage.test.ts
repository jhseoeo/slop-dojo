import { afterEach, beforeEach, expect, test } from 'vitest'
import { user } from '@/db/auth-schema'
import type { Db } from '@/db/client'
import { dailyLimit, refundGrading, reserveGrading, utcDay } from '@/grading/usage'
import { testDb } from './helpers/db.ts'

let db: Db
const uid = 'u1'
const other = 'u2'
const DAY = '2026-12-14'

beforeEach(async () => {
  db = await testDb()
  await db.insert(user).values([
    { id: uid, name: 'A', email: 'a@example.test' },
    { id: other, name: 'B', email: 'b@example.test' },
  ])
})

test('allows up to the limit per user per day', async () => {
  const r: boolean[] = []
  for (let i = 0; i < 4; i++) r.push(await reserveGrading(db, uid, DAY, 3))
  expect(r).toEqual([true, true, true, false])
  expect(await reserveGrading(db, uid, '2026-12-15', 3)).toBe(true)
  expect(await reserveGrading(db, other, DAY, 3)).toBe(true)
})

test('concurrent reservations never exceed the limit', async () => {
  const r = await Promise.all(Array.from({ length: 10 }, () => reserveGrading(db, uid, DAY, 3)))
  expect(r.filter(Boolean)).toHaveLength(3)
})

test('limit 0 or less never reserves', async () => {
  expect(await reserveGrading(db, uid, DAY, 0)).toBe(false)
  expect(await reserveGrading(db, uid, DAY, -1)).toBe(false)
})

test('refund frees one slot and never goes below zero', async () => {
  for (let i = 0; i < 3; i++) await reserveGrading(db, uid, DAY, 3)
  await refundGrading(db, uid, DAY)
  expect(await reserveGrading(db, uid, DAY, 3)).toBe(true)
  expect(await reserveGrading(db, uid, DAY, 3)).toBe(false)

  await refundGrading(db, other, DAY) // 행이 없어도 오류 없음
  await reserveGrading(db, other, DAY, 1)
  await refundGrading(db, other, DAY)
  await refundGrading(db, other, DAY) // 0 아래로 안 내려감
  expect(await reserveGrading(db, other, DAY, 1)).toBe(true)
  expect(await reserveGrading(db, other, DAY, 1)).toBe(false)
})

test('utcDay uses UTC', () => {
  expect(utcDay(new Date('2026-12-14T23:30:00-09:00'))).toBe('2026-12-15')
  expect(utcDay(new Date('2026-12-15T08:30:00+09:00'))).toBe('2026-12-14')
})

const saved = process.env.PROLANG_DAILY_GRADES
afterEach(() => {
  if (saved === undefined) delete process.env.PROLANG_DAILY_GRADES
  else process.env.PROLANG_DAILY_GRADES = saved
})

test('dailyLimit reads PROLANG_DAILY_GRADES with default 100', () => {
  delete process.env.PROLANG_DAILY_GRADES
  expect(dailyLimit()).toBe(100)
  process.env.PROLANG_DAILY_GRADES = '3'
  expect(dailyLimit()).toBe(3)
  process.env.PROLANG_DAILY_GRADES = 'lots'
  expect(dailyLimit()).toBe(100)
})
