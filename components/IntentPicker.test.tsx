import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import IntentPicker from './IntentPicker';
import { CONTACT_INTENT_DISPLAY_OPTIONS } from '../constants/intents';
import { LanguageProvider } from '../contexts/LanguageContext';

function renderPicker(selected: 'local-llm-poc' | 'grift-paid-trial' | null = null): string {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { search: '' } },
  });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { language: 'ja-JP' },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => null,
      setItem: () => undefined,
    },
  });

  return renderToStaticMarkup(
    <LanguageProvider>
      <IntentPicker selected={selected} onSelect={() => undefined} />
    </LanguageProvider>,
  );
}

describe('IntentPicker', () => {
  it('renders all intents as accessible pressed buttons', () => {
    const markup = renderPicker();

    expect(markup).toContain('<fieldset');
    expect(markup).toContain('ご相談を入力するか、目的を選べます');
    expect((markup.match(/aria-pressed=/g) ?? []).length).toBe(5);
    expect(markup).toContain('min-h-11');
    expect(markup).toContain('Griftについて相談したい');
    // Grift is no longer an estimation tool (corsweb ADR-0022); no option may say so.
    expect(markup).not.toContain('見積');
  });

  it('marks the selected intent without rendering a second control', () => {
    const markup = renderPicker('local-llm-poc');

    expect(markup).toContain('社内で使うAIの環境をつくりたい');
    expect((markup.match(/aria-pressed="true"/g) ?? []).length).toBe(1);
    expect((markup.match(/aria-pressed="false"/g) ?? []).length).toBe(4);
  });

  it('maps legacy Grift intents to the single Grift option', () => {
    const markup = renderPicker('grift-paid-trial');

    expect(markup).toMatch(/aria-pressed="true"[^>]*>Griftについて相談したい</);
    expect((markup.match(/aria-pressed="true"/g) ?? []).length).toBe(1);
    expect((markup.match(/aria-pressed="false"/g) ?? []).length).toBe(4);
  });

  it('starts new selections only with intents that are still offered', () => {
    // grift-paid-trial and estimate-audit were withdrawn in 2026-10 (corsweb ADR-0014 table, ADR-0022).
    // They stay accepted from legacy URLs, but a click must never send them.
    const primaryIntents = CONTACT_INTENT_DISPLAY_OPTIONS.map((option) => option.primaryIntent);
    expect(primaryIntents).not.toContain('grift-paid-trial');
    expect(primaryIntents).not.toContain('estimate-audit');
    expect(CONTACT_INTENT_DISPLAY_OPTIONS.find((option) => option.id === 'grift')?.primaryIntent).toBe('grift-team-beta');
  });
});
