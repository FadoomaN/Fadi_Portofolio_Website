import { test as base } from '@playwright/test';

/** Fails a test when the browser blocked something because of the content security policy. */
export const test = base.extend<{ policyWatch: void }>({
  policyWatch: [
    async ({ context }, use) => {
      const blocked: string[] = [];
      await context.exposeFunction('reportBlocked', (entry: string) => {
        blocked.push(entry);
      });
      await context.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          (window as unknown as { reportBlocked: (entry: string) => void }).reportBlocked(
            `${event.effectiveDirective} blocked ${event.blockedURI} on ${event.documentURI}`,
          );
        });
      });
      await use();
      if (blocked.length) throw new Error(blocked.join('\n'));
    },
    { auto: true },
  ],
});

export { expect, type Page, type Request } from '@playwright/test';
