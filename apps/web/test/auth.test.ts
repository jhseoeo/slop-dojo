import { expect, test } from 'vitest'
import { createAuth, readAuthEnv, type AuthEnv } from '@/auth/config'
import { testDb } from './helpers/db.ts'

const env = (devLogin: boolean): AuthEnv => ({ baseURL: 'http://localhost:3000', secret: 'x'.repeat(32), devLogin })

test('dev login signs up with email when enabled', async () => {
  const auth = createAuth(await testDb(), env(true))
  const r = await auth.api.signUpEmail({ body: { email: 'a@example.test', password: 'password-123', name: 'A' } })
  expect(r.user.email).toBe('a@example.test')
})

test('email sign-up is rejected when dev login is off', async () => {
  const auth = createAuth(await testDb(), env(false))
  await expect(auth.api.signUpEmail({ body: { email: 'b@example.test', password: 'password-123', name: 'B' } })).rejects.toThrow()
})

test('auth config sends API errors to /login', async () => {
  expect(createAuth(await testDb(), env(false)).options.onAPIError?.errorURL).toBe('/login')
})

const PROD = {
  NODE_ENV: 'production',
  BETTER_AUTH_SECRET: 's',
  BETTER_AUTH_URL: 'https://prolang.example',
  GITHUB_CLIENT_ID: 'id',
  GITHUB_CLIENT_SECRET: 'secret',
} as const

test.each(['BETTER_AUTH_URL', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'] as const)('production without %s fails fast', (key) => {
  const { [key]: _, ...env } = PROD
  expect(() => readAuthEnv(env)).toThrow(key)
})

test('dev login is only on in development or e2e', () => {
  expect(readAuthEnv(PROD).devLogin).toBe(false)
  expect(readAuthEnv({ NODE_ENV: 'development' }).devLogin).toBe(true)
  expect(readAuthEnv({ NODE_ENV: 'production', PROLANG_E2E: '1' }).devLogin).toBe(true)
  expect(() => readAuthEnv({ NODE_ENV: 'production' })).toThrow('BETTER_AUTH_SECRET')
})
