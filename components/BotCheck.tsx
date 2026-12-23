import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { loadTurnstile, TURNSTILE_ACTION, turnstileSiteKey } from '../services/turnstile';

/** `interactive`: the visitor has to answer the check shown above the submit button first. */
export type BotCheckResult = { status: 'done'; token?: string } | { status: 'interactive' };

export interface BotCheckHandle {
  /** Resolves with a token, or without one when the check is off, blocked, or too slow. */
  read: () => Promise<BotCheckResult>;
  /** A token works once, so every failed request needs a new one. */
  reset: () => void;
}

const TOKEN_WAIT_MS = 10_000;

/** Invisible for most visitors. It takes up space only when Cloudflare asks for a click. */
const BotCheck = forwardRef<BotCheckHandle>((_props, ref) => {
  const { locale } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ token: '', failed: false, interactive: false, resetWidget: () => {}, notify: () => {} });

  useEffect(() => {
    const state = stateRef.current;
    Object.assign(state, { token: '', failed: false, interactive: false });
    const siteKey = turnstileSiteKey(window.location.hostname, import.meta.env.VITE_TURNSTILE_SITE_KEY);
    const update = (patch: Partial<Pick<typeof state, 'token' | 'failed' | 'interactive'>>) => {
      Object.assign(state, patch);
      state.notify();
    };
    if (!siteKey) {
      update({ failed: true });
      return undefined;
    }
    let disposed = false;
    let remove = () => {};
    loadTurnstile().then((api) => {
      if (disposed || !containerRef.current) return;
      const id = api.render(containerRef.current, {
        sitekey: siteKey,
        action: TURNSTILE_ACTION,
        language: locale,
        appearance: 'interaction-only',
        size: 'flexible',
        theme: 'light',
        callback: (token) => update({ token, failed: false, interactive: false }),
        'expired-callback': () => update({ token: '' }),
        'timeout-callback': () => update({ token: '' }),
        // true: the error is handled here, so Turnstile does not also throw it.
        'error-callback': () => {
          update({ token: '', failed: true });
          return true;
        },
        'before-interactive-callback': () => update({ interactive: true }),
        'after-interactive-callback': () => update({ interactive: false }),
      });
      if (!id) {
        update({ failed: true });
        return;
      }
      state.resetWidget = () => api.reset(id);
      remove = () => api.remove(id);
    }).catch(() => {
      if (!disposed) update({ failed: true });
    });
    return () => {
      disposed = true;
      state.resetWidget = () => {};
      remove();
    };
  }, [locale]);

  useImperativeHandle(ref, () => ({
    read: () => new Promise((resolve) => {
      const state = stateRef.current;
      const finish = (result: BotCheckResult) => {
        window.clearTimeout(timer);
        state.notify = () => {};
        resolve(result);
      };
      const check = () => {
        if (state.token) finish({ status: 'done', token: state.token });
        else if (state.interactive) finish({ status: 'interactive' });
        else if (state.failed) finish({ status: 'done' });
      };
      const timer = window.setTimeout(() => finish({ status: 'done' }), TOKEN_WAIT_MS);
      state.notify = check;
      check();
    }),
    reset: () => {
      const state = stateRef.current;
      state.token = '';
      state.resetWidget();
    },
  }), []);

  return <div ref={containerRef} data-testid="bot-check" />;
});
BotCheck.displayName = 'BotCheck';

export default BotCheck;
