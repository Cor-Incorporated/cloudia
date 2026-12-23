import { test, expect } from '@playwright/test';
import { CLOUDIA_ROUTES, resolveUrl } from './routes';

// スマホで開いたとき、スクロールせずに業種の選択肢が全部見え、次の手順があることも分かること。
// 業種を選んだら、相談したいことの選択肢が全部見えること。
for (const id of ['intake-ja', 'intake-en']) {
  test(`the two steps are reachable without scrolling by hand — ${id} @390px`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(resolveUrl(CLOUDIA_ROUTES.find((route) => route.id === id)!, baseURL!));
    const industries = page.getByTestId('consultation-industries').getByRole('button');
    const topics = page.getByTestId('consultation-topics').getByRole('button');
    await expect(industries).toHaveCount(7);
    await expect(topics).toHaveCount(6);
    for (const choice of await industries.all()) await expect(choice).toBeInViewport({ ratio: 1 });
    await expect(topics.first()).toBeInViewport({ ratio: 1 });
    await industries.first().click();
    for (const choice of await topics.all()) await expect(choice).toBeInViewport({ ratio: 1 });
  });
}
