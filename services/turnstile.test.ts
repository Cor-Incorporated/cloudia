import { describe, expect, it } from 'vitest';
import { turnstileSiteKey } from './turnstile';

describe('turnstileSiteKey', () => {
  it('uses the production key only on cor-jp.com', () => {
    expect(turnstileSiteKey('cor-jp.com', undefined)).toMatch(/^0x4/);
    for (const host of ['localhost', '127.0.0.1', 'cloudia-contact.pages.dev', 'cor-jp.com.example']) {
      expect(turnstileSiteKey(host, '')).toBeNull();
    }
  });
  it('lets a build pass its own key', () => {
    expect(turnstileSiteKey('127.0.0.1', ' 1x00 ')).toBe('1x00');
  });
});
