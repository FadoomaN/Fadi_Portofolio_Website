import type { Page } from '@playwright/test';

/** Tells a page whether the server has a key for the mail service, whatever the test server was given. */
export async function pretendMail(page: Page, path: string, canSend: boolean) {
  await page.addInitScript(
    ({ path, canSend }) => {
      const request = window.fetch;
      window.fetch = async (...given) => {
        const response = await request(...given);
        if (given[0] !== path || !response.ok) return response;
        return Response.json({ ...(await response.json()), canSend });
      };
    },
    { path, canSend },
  );
}
