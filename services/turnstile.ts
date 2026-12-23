/**
 * Cloudflare Turnstile for the two forms that post to /api/contact/submit.
 *
 * The script is loaded only when a form opens, so reading the page or chatting
 * never contacts it. A missing token does not stop the request here: the Worker
 * decides, because it also accepts submissions while its secret is not set.
 */
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** Public value (widget "cor-contact-submit"). The matching secret is held only by the Worker. */
const PRODUCTION_SITE_KEY = '0x4AAAAAAG9jFa779N5lZQw5';
const PRODUCTION_HOST = 'cor-jp.com';
/** The Worker rejects a token whose action differs (corsweb workers/contact-chat/src/security.ts). */
export const TURNSTILE_ACTION = 'contact-submit';

export interface TurnstileRenderOptions {
  sitekey: string;
  action: string;
  language: string;
  appearance: 'interaction-only';
  size: 'flexible';
  theme: 'light';
  callback: (token: string) => void;
  'expired-callback': () => void;
  'timeout-callback': () => void;
  'error-callback': () => boolean;
  'before-interactive-callback': () => void;
  'after-interactive-callback': () => void;
}

export interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string | undefined;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** The key is tied to cor-jp.com. Elsewhere the check is off unless a key is passed to the build. */
export function turnstileSiteKey(hostname: string, override: string | undefined): string | null {
  if (override?.trim()) return override.trim();
  return hostname === PRODUCTION_HOST ? PRODUCTION_SITE_KEY : null;
}

let loading: Promise<TurnstileApi> | null = null;

export function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
    script.onerror = () => reject(new Error('turnstile blocked'));
    document.head.append(script);
  }).catch((error) => {
    // Reopening the form tries again, for example after the network came back.
    loading = null;
    throw error;
  });
  return loading;
}
