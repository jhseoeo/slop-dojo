import { expect, test } from '@playwright/test'

test.use({ locale: 'ko-KR' })

test('home lists rounds in order and opens a round', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '기초' })).toBeVisible()
  const rounds = page.getByRole('link', { name: /맵/ })
  await expect(rounds).toHaveCount(1) // candidate 회차(maps-draft)는 없다
  await rounds.click()
  await expect(page).toHaveURL(/\/learn\/basics\/maps$/)
  await expect(page.getByText('1 / 4')).toBeVisible()
})

test('card shows example code and its output', async ({ page }) => {
  await page.goto('/learn/basics/maps')
  await expect(page.getByText('Go의 해시 테이블이다')).toBeVisible()
  await expect(page.getByTestId('code-view').first()).toContainText('stock')
  await expect(page.getByTestId('expected-output')).toContainText('pear: true')
})

test('stepper walks to the end and back', async ({ page }) => {
  await page.goto('/learn/basics/maps')
  for (const n of [2, 3, 4]) {
    await page.getByRole('button', { name: '다음' }).click()
    await expect(page.getByText(`${n} / 4`)).toBeVisible()
  }
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('회차를 마쳤다')).toBeVisible()
  await expect(page.getByRole('link', { name: '단원 목록으로' })).toBeVisible() // 다음 회차 없음
  await page.getByRole('button', { name: '이전' }).click()
  await expect(page.getByText('4 / 4')).toBeVisible()
  await page.getByRole('button', { name: '이전' }).click()
  await expect(page.getByText('3 / 4')).toBeVisible()
})

test('unknown round is 404', async ({ page }) => {
  const r = await page.goto('/learn/basics/nope')
  expect(r?.status()).toBe(404)
})
