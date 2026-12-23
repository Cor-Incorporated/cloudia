import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

interface FallbackNoticeProps {
  visible: boolean;
  onRetry?: () => void;
  /** The request is still running but slow. The visitor can keep waiting. */
  slow?: boolean;
  onLeaveMessage?: () => void;
}

const actionClassName =
  'min-h-11 text-left text-navy underline underline-offset-2 hover:text-navy-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy';

// corsweb routes every inquiry through Cloudia and keeps no contact form
// (corsweb ADR-0005, 2026-09-13 revision). Do not link to a "contact form"
// here: cor-jp.com/contact/ only reopens this chat, so such a link sends the
// visitor in a circle (corsweb #352). Offer the retry and this app's own
// message form, which does not depend on the AI.
const FallbackNotice: React.FC<FallbackNoticeProps> = ({ visible, onRetry, slow, onLeaveMessage }) => {
  const { t } = useLanguage();
  if (!visible) return null;

  return (
    <div
      className="mx-3 mb-2 shrink-0 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950 ring-1 ring-amber-200 sm:mx-5"
      role="status"
    >
      <p>{t(slow ? 'slowNotice' : 'fallbackNotice')}</p>
      <div className="flex flex-wrap gap-x-5">
        {onRetry && (
          <button type="button" onClick={onRetry} className={actionClassName}>
            {t('retry')}
          </button>
        )}
        {onLeaveMessage && (
          <button type="button" onClick={onLeaveMessage} className={actionClassName}>
            {t('fallbackLeaveMessage')}
          </button>
        )}
      </div>
    </div>
  );
};

export default FallbackNotice;
