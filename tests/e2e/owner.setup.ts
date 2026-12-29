import { test as setup } from '@playwright/test';
import { createOwner, SESSION_FILE, signIn } from './owner';

setup('sign in with password and authenticator', async ({ page }) => {
  await createOwner();
  await signIn(page);
  await page.context().storageState({ path: SESSION_FILE });
});
