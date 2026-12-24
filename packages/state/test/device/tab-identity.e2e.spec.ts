/// <reference types="node" />
/**
 * @fileoverview
 * @summary CC-36: a reload keeps the tab id without the wait of the probe, and a duplicated tab gets a new id.
 * @description
 * Runs in every installed browser (playwright.config.ts). The page is served
 * by request interception at `https://site.test/`, a secure context, so it
 * has Web Locks and `BroadcastChannel`.
 *
 * ```text
 *   reload            the stored id, the lock is free          --> the same id, no probe
 *   duplicated tab    the stored id, the first tab holds it     --> a new id
 *   window.open       the browser copies sessionStorage         --> a new id
 *   ```
 *
 * @author MathAid
 */

import { fileURLToPath } from 'node:url';

import { chromium, firefox, webkit, type Browser, type Page } from 'playwright';
import { rolldown } from 'rolldown';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  contextOptionsFor,
  launchOptionsFor,
  selectInstallations,
} from '../../../../playwright.config';

const SITE = 'https://site.test/';
const RELOADS = 8;

interface IIdentityResult {
  readonly id: string;
  readonly stored: string | null;
  readonly ms: number;
}

let html = '';

beforeAll(async () => {
  const build = await rolldown({
    input: fileURLToPath(new URL('./e2e/identity-page.ts', import.meta.url)),
    platform: 'browser',
    logLevel: 'silent',
  });
  const { output } = await build.generate({ format: 'iife' });
  const bundle = output[0].code.replace(/<\/script/gi, '<\\/script');
  html = `<!doctype html><meta charset="utf-8"><title>tab</title><body><script>${bundle}</script></body>`;
});

/** Waits for the identity of the page. */
const identityOf = async (page: Page): Promise<IIdentityResult> => {
  await page.waitForFunction(() => '__identity' in window);
  return page.evaluate(() => (window as unknown as { __identity: IIdentityResult }).__identity);
};

for (const installation of selectInstallations()) {
  describe(`Tab identity on ${installation.id}`, () => {
    let browser: Browser;
    const engine = { chromium, firefox, webkit }[installation.engine];

    beforeAll(async () => {
      browser = await engine.launch(launchOptionsFor(installation));
    });
    afterAll(async () => {
      await browser?.close();
    });

    const newContext = async () => {
      const context = await browser.newContext(contextOptionsFor(installation));
      await context.route('**/*', (route) =>
        new URL(route.request().url()).pathname === '/'
          ? route.fulfill({ contentType: 'text/html', body: html })
          : route.fulfill({ status: 404, body: '' }),
      );
      return context;
    };

    it('keeps the id across reloads, without the wait of the probe (CC-36)', async () => {
      const context = await newContext();
      const page = await context.newPage();
      await page.goto(SITE);
      const first = await identityOf(page);
      expect(first.stored).toBeNull();
      const times: number[] = [];
      for (let i = 0; i < RELOADS; i++) {
        await page.reload();
        const next = await identityOf(page);
        expect(next).toMatchObject({ id: first.id, stored: first.id });
        times.push(Math.round(next.ms));
      }
      console.log(`CC-36 ${installation.id}: reload times (ms) ${times.join(', ')}`);
      // The probe waits 100 ms. Most reloads must not wait for it.
      const fast = times.filter((ms) => ms < 100).length;
      expect(fast).toBeGreaterThanOrEqual(RELOADS - 1);
      await context.close();
    });

    it('gives a duplicated tab a new id, and the first tab keeps its id', async () => {
      const context = await newContext();
      const page = await context.newPage();
      await page.goto(SITE);
      const first = await identityOf(page);

      // A duplicated tab has a copy of sessionStorage.
      const duplicate = await context.newPage();
      await duplicate.addInitScript(
        (id) => sessionStorage.setItem('platform:tab-id', id),
        first.id,
      );
      await duplicate.goto(SITE);
      const second = await identityOf(duplicate);
      expect(second.stored).toBe(first.id);
      expect(second.id).not.toBe(first.id);

      await page.reload();
      expect((await identityOf(page)).id).toBe(first.id);
      await context.close();
    });

    it('gives a tab opened with window.open a new id', async () => {
      const context = await newContext();
      const page = await context.newPage();
      await page.goto(SITE);
      const first = await identityOf(page);
      const [popup] = await Promise.all([
        context.waitForEvent('page'),
        page.evaluate(() => void window.open('/')),
      ]);
      const opened = await identityOf(popup);
      console.log(
        `CC-36 ${installation.id}: window.open copied sessionStorage: ${opened.stored === first.id}`,
      );
      expect(opened.id).not.toBe(first.id);
      await context.close();
    });
  });
}
