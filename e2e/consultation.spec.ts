import AxeBuilder from '@axe-core/playwright';
import { test, expect, type Page } from '@playwright/test';

test.use({ baseURL: 'http://127.0.0.1:4174/contact/chat/' });

type Body = Record<string, any>;

/** Answers the contact API in the page, so nothing leaves the machine. */
async function mockApi(page: Page, options: { failStart?: boolean; failSubmitOnce?: boolean } = {}) {
  const calls: { path: string; body: Body }[] = [];
  let submitFailures = options.failSubmitOnce ? 1 : 0;
  await page.route('**/api/contact/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    calls.push({ path, body: route.request().postDataJSON() });
    if (path.endsWith('/start') && options.failStart) return route.fulfill({ status: 503, json: { error: 'x' } });
    if (path.endsWith('/submit')) {
      if (submitFailures-- > 0) return route.fulfill({ status: 503, json: { error: 'x' } });
      return route.fulfill({ json: { ok: true, receiptId: 'COR-20261223-TEST0001' } });
    }
    return route.fulfill({ json: { reply: '最初の質問です。', classification: 'genuine', readyForContact: false, sessionId: 's-1' } });
  });
  return calls;
}

const open = (page: Page, baseURL: string | undefined, search = '') => {
  const url = new URL(baseURL!);
  url.search = search;
  return page.goto(url.toString());
};

test('two choices start the conversation, in either order', async ({ page, baseURL }) => {
  for (const order of [['製造', '記録や図面を社内で探したい'], ['記録や図面を社内で探したい', '製造']]) {
    const calls = await mockApi(page);
    await open(page, baseURL);
    await page.getByRole('button', { name: order[0], exact: true }).click();
    expect(calls).toHaveLength(0);
    await expect(page.getByRole('button', { name: order[0] })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: order[1], exact: true }).click();
    await expect(page.getByText('最初の質問です。')).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({
      industry: 'manufacturing', topic: 'find-records', intent: 'local-llm-poc', source: 'cloudia', start: true,
    });
    expect(new URL(page.url()).search).toBe('');
    await page.unrouteAll();
  }
});

test('an industry page asks only for the topic and keeps its own source', async ({ page, baseURL }) => {
  const calls = await mockApi(page);
  await open(page, baseURL, '?source=industry-medical');
  await expect(page.getByTestId('consultation-industries')).toHaveCount(0);
  await page.getByRole('button', { name: '書類の作成・転記を減らしたい' }).click();
  await expect(page.getByText('最初の質問です。')).toBeVisible();
  expect(calls[0].body).toMatchObject({ source: 'industry-medical', industry: 'medical', topic: 'reduce-paperwork' });
});

test('the message form keeps the choice, explains errors, and sends without the AI', async ({ page, baseURL }) => {
  const calls = await mockApi(page, { failSubmitOnce: true });
  await open(page, baseURL);
  await page.getByRole('button', { name: 'その他', exact: true }).click();
  await expect(page.getByText('営業のご連絡にはお返事していません。')).toBeVisible();
  await page.getByRole('button', { name: 'AIと話さず、用件だけ送る' }).click();

  await expect(page.getByRole('heading', { name: '用件を送る' })).toBeFocused();
  await expect(page.getByLabel('業種（必須）')).toHaveValue('other');
  await page.getByRole('button', { name: '用件を送信' }).click();
  const topic = page.getByLabel('相談したいこと（必須）');
  await expect(topic).toBeFocused();
  await expect(topic).toHaveAttribute('aria-invalid', 'true');
  await expect(topic).toHaveAccessibleDescription('相談したいことを選んでください。');
  await expect(page.getByLabel('メールアドレス（必須）')).toHaveAttribute('aria-invalid', 'true');
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(scan.violations).toEqual([]);
  expect(calls).toHaveLength(0);

  await topic.selectOption('review-costs');
  await page.getByLabel('ご用件（必須）').fill('改修費を見直したいです。');
  await page.getByLabel('お名前（必須）').fill('試験 太郎');
  await page.getByLabel('メールアドレス（必須）').fill('test@example.com');
  await page.getByLabel(/同意します/).check();
  await page.getByRole('button', { name: '用件を送信' }).click();
  await expect(page.getByRole('alert')).toContainText('送信できませんでした');
  await expect(page.getByLabel('ご用件（必須）')).toHaveValue('改修費を見直したいです。');
  await page.getByRole('button', { name: '用件を送信' }).click();
  await expect(page.getByText('COR-20261223-TEST0001')).toBeVisible();

  expect(calls.map((call) => call.path)).toEqual(['/api/contact/submit', '/api/contact/submit']);
  expect(calls[1].body.idempotencyKey).toBe(calls[0].body.idempotencyKey);
  expect(calls[1].body).toMatchObject({
    intent: 'contract-dev',
    structuredLead: { industryRole: 'その他', purpose: '外注の改修費・SaaS費用を見直したい', contactReason: '伝言フォームからの連絡' },
  });
  expect(calls[1].body.sessionId).toBeUndefined();
});

test('the message form keeps the industry and topic on an industry page', async ({ page, baseURL }) => {
  const calls = await mockApi(page);
  await open(page, baseURL, '?source=industry-shigyo&form=message&topic=protect-information');
  await expect(page.getByLabel('業種（必須）')).toHaveValue('shigyo');
  await expect(page.getByLabel('相談したいこと（必須）')).toHaveValue('protect-information');
  await page.getByLabel('ご用件（必須）').fill('相談です。');
  await page.getByLabel('お名前（必須）').fill('試験 太郎');
  await page.getByLabel('メールアドレス（必須）').fill('test@example.com');
  await page.getByLabel(/同意します/).check();
  await page.getByRole('button', { name: '用件を送信' }).click();
  await expect(page.getByText('COR-20261223-TEST0001')).toBeVisible();
  expect(calls[0].body.source).toBe('industry-shigyo');
  expect(calls[0].body.shareConversation).toBeUndefined();
  expect(calls[0].body.structuredLead.industryRole).toBe('士業');
});

test('when the chat cannot start, the message form is offered with the choice kept', async ({ page, baseURL }) => {
  await mockApi(page, { failStart: true });
  await open(page, baseURL);
  await page.getByRole('button', { name: '建設', exact: true }).click();
  await page.getByRole('button', { name: 'Griftのテスト導入' }).click();
  await expect(page.getByText('AI受付に一時的につながりません。')).toBeVisible();
  await expect(page.getByRole('button', { name: 'もう一度試す' })).toBeVisible();
  await page.getByRole('button', { name: '用件だけ送る', exact: true }).click();
  await expect(page.getByLabel('業種（必須）')).toHaveValue('construction');
  await expect(page.getByLabel('相談したいこと（必須）')).toHaveValue('grift-trial');
});

test('a slow start offers the message form after eight seconds', async ({ page, baseURL }) => {
  await page.clock.install();
  await page.route('**/api/contact/**', () => undefined);
  await open(page, baseURL);
  await page.getByRole('button', { name: '教育', exact: true }).click();
  await page.getByRole('button', { name: 'Griftのテスト導入' }).click();
  await expect(page.getByRole('button', { name: '停止' })).toBeVisible();
  await page.clock.runFor(7000);
  await expect(page.getByText('AIチャットにつながりにくくなっています。')).toHaveCount(0);
  await page.clock.runFor(1500);
  await expect(page.getByText('AIチャットにつながりにくくなっています。')).toBeVisible();
  await page.getByRole('button', { name: '用件だけ送る', exact: true }).click();
  await expect(page.getByLabel('業種（必須）')).toHaveValue('education');
  await expect(page.getByRole('button', { name: '用件を送信' })).toBeEnabled();
});

for (const { width, fontSize } of [{ width: 320, fontSize: '100%' }, { width: 390, fontSize: '200%' }]) {
  for (const search of ['', '?locale=en', '?form=message', '?form=message&locale=en']) {
    test(`no horizontal overflow @${width}px text ${fontSize} "${search}"`, async ({ page, baseURL }) => {
      await page.setViewportSize({ width, height: 844 });
      await open(page, baseURL, search);
      await page.addStyleTag({ content: `html{font-size:${fontSize} !important}` });
      const overflowing = await page.evaluate(() => [...document.querySelectorAll('main *')]
        .filter((element) => !element.closest('[aria-hidden="true"]'))
        .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1)
        .map((element) => element.outerHTML.slice(0, 120)));
      expect(overflowing).toEqual([]);
    });
  }
}
