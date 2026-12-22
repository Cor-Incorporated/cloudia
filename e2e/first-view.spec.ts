import { test, expect } from '@playwright/test';
import { CLOUDIA_ROUTES, resolveUrl } from './routes';

// スマホで開いたとき、スクロールせずに目的の選択肢が全部見えること。
for (const id of ['intake-ja', 'intake-en']) {
  test(`all purpose choices are visible without scrolling — ${id} @390px`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(resolveUrl(CLOUDIA_ROUTES.find((route) => route.id === id)!, baseURL!));
    const choices = page.locator('fieldset button');
    await expect(choices).toHaveCount(5);
    for (const choice of await choices.all()) await expect(choice).toBeInViewport({ ratio: 1 });
  });
}
