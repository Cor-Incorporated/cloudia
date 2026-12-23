import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4173/contact/chat/',
    // 既定の en-US のままだと、「-ja」のルートも英語の画面で検査してしまう。
    locale: 'ja-JP',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'mobile-390',
      use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: [
    {
      command: 'npm run build && VITE_CONTACT_CHAT_MOCK=1 npm run preview -- --host 127.0.0.1 --port 4173',
      url: 'http://127.0.0.1:4173/contact/chat/',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      // consultation.spec.ts は送る内容を確かめるので、モックを切った build を使う。API の応答は spec の中で返す。
      // Turnstile の試験用の公開キー。読み込む script も spec の中で返す。
      command: 'VITE_CONTACT_CHAT_MOCK=0 VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port 4174',
      url: 'http://127.0.0.1:4174/contact/chat/',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
