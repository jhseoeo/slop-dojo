import { expect, test } from './fixtures'

test.use({ locale: 'ko-KR' })

test('unit list lists rounds in order and opens a round', async ({ page }) => {
  await page.goto('/learn/go')
  await expect(page.getByRole('heading', { name: '기초' })).toBeVisible()
  const rounds = page.locator('main ol').getByRole('link', { name: /map/ })
  await expect(rounds).toHaveCount(1) // candidate 회차(maps-draft)는 없다
  await rounds.click()
  await expect(page).toHaveURL(/\/learn\/go\/basics\/maps$/)
  await expect(page.getByText('1 / 5')).toBeVisible()
})

test('card shows example code and its output', async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  await expect(page.getByText('Go의 해시 테이블이다')).toBeVisible()
  await expect(page.getByTestId('code-view').first()).toContainText('stock')
  await expect(page.getByTestId('expected-output')).toContainText('pear: true')
})

test('stepper walks to the end and back', async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  for (const n of [2, 3, 4, 5]) {
    await page.getByRole('button', { name: '다음' }).click()
    await expect(page.getByText(`${n} / 5`)).toBeVisible()
  }
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: '단원 목록으로' })).toHaveAttribute('href', '/learn/go') // 다음 회차 없음
  await expect(page.getByRole('button', { name: '이전' })).toHaveCount(0) // 끝 화면에는 아래 바가 없다
  await page.goto('/learn/go/basics/maps?step=5')
  await expect(page.getByText('5 / 5')).toBeVisible()
  await page.getByRole('button', { name: '이전' }).click()
  await expect(page.getByText('4 / 5')).toBeVisible()
})

test('unknown round is 404', async ({ page }) => {
  const r = await page.goto('/learn/go/basics/nope')
  expect(r?.status()).toBe(404)
})
