import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { expect, type Page } from '@playwright/test';
import { localSupabase } from './supabase';
import { totp } from './totp';

export const OWNER = { username: 'e2e-owner', email: 'owner@example.test' };
export const SESSION_FILE = resolve('test-results/.auth/owner.json');
const CREDENTIALS_FILE = resolve('test-results/.auth/credentials.json');

type Credentials = { password: string; totpSecret: string };

export const serviceClient = () => {
  const { url, secretKey } = localSupabase();
  return createClient(url, secretKey, { auth: { persistSession: false } });
};

/** Recreates the only admin with a fresh password and authenticator. */
export async function createOwner() {
  const service = serviceClient();
  const { data: existing, error: listError } = await service.auth.admin.listUsers();
  if (listError) throw listError;
  for (const user of existing.users.filter((candidate) => candidate.email === OWNER.email)) {
    const { error } = await service.auth.admin.deleteUser(user.id);
    if (error) throw error;
  }

  const password = randomBytes(18).toString('base64url');
  const { data: created, error: createError } = await service.auth.admin.createUser({
    email: OWNER.email,
    password,
    email_confirm: true,
  });
  if (createError) throw createError;
  const { error: membershipError } = await service.from('admin_users').insert({ user_id: created.user.id });
  if (membershipError) throw membershipError;

  const { url, publishableKey } = localSupabase();
  const browserClient = createClient(url, publishableKey, { auth: { persistSession: false } });
  const { error: signInError } = await browserClient.auth.signInWithPassword({ email: OWNER.email, password });
  if (signInError) throw signInError;
  const { data: factor, error: enrollError } = await browserClient.auth.mfa.enroll({ factorType: 'totp' });
  if (enrollError) throw enrollError;
  const { error: verifyError } = await browserClient.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code: totp(factor.totp.secret),
  });
  if (verifyError) throw verifyError;

  mkdirSync(dirname(CREDENTIALS_FILE), { recursive: true });
  writeFileSync(CREDENTIALS_FILE, JSON.stringify({ password, totpSecret: factor.totp.secret } satisfies Credentials));
}

export const credentials = (): Credentials => JSON.parse(readFileSync(CREDENTIALS_FILE, 'utf8'));

export async function enterPassword(page: Page, password = credentials().password) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(OWNER.username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Enter system' }).click();
}

export async function enterCode(page: Page, code = totp(credentials().totpSecret)) {
  await page.getByLabel('Six-digit code').fill(code);
  await page.getByRole('button', { name: 'Unlock control surface' }).click();
}

export const workspace = (page: Page) => page.locator('.admin-canvas');

export async function signIn(page: Page) {
  await enterPassword(page);
  await enterCode(page);
  await expect(workspace(page)).toBeVisible();
}
