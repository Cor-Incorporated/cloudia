import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { lineContactHref } from '../constants/siteLinks';
import type { AppMode } from '../types';

interface IntroPanelProps {
  mode: AppMode;
  modeSwitchHref: string;
  /** embed（サイトの枠の中）のときは _top で、枠の外の page を動かす。 */
  linkTarget?: '_top';
  /** 業種を設定していない一般の入口だけ、既存の資料請求 form を出す。 */
  materialsHref?: string;
  /** 受付の最初の画面だけ。AI を通さない伝言フォームを開く。 */
  onLeaveMessage?: () => void;
  leaveMessageRef?: React.Ref<HTMLButtonElement>;
  /** 契約中のサービスの問い合わせ。新しい相談の人の目に入りすぎないよう、文字のリンクだけにする。 */
  onContractorInquiry?: () => void;
  contractorRef?: React.Ref<HTMLButtonElement>;
  disabled?: boolean;
}

const introLinkClassName =
  'inline-flex min-h-11 items-center text-left text-sm text-navy underline underline-offset-2 hover:text-navy-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-50';

const IntroPanel: React.FC<IntroPanelProps> = ({
  mode,
  modeSwitchHref,
  linkTarget,
  materialsHref,
  onLeaveMessage,
  leaveMessageRef,
  onContractorInquiry,
  contractorRef,
  disabled,
}) => {
  const { locale, t } = useLanguage();
  const lineHref = mode === 'intake' ? lineContactHref(locale) : null;

  return (
    <nav
      data-testid="cloudia-intro-panel"
      aria-label={t('introLinksLabel')}
      className="mt-2 flex flex-wrap gap-x-5"
    >
      {onLeaveMessage && (
        <button ref={leaveMessageRef} type="button" onClick={onLeaveMessage} disabled={disabled} className={introLinkClassName}>
          {t('leaveMessageLink')}
        </button>
      )}
      {lineHref && (
        <a href={lineHref} target={linkTarget} className={introLinkClassName}>
          {t('lineContactLink')}
        </a>
      )}
      {materialsHref && (
        <a href={materialsHref} target={linkTarget} className={introLinkClassName}>
          {t('materialRequestLink')}
        </a>
      )}
      {onContractorInquiry && (
        <button ref={contractorRef} type="button" onClick={onContractorInquiry} disabled={disabled} className={introLinkClassName}>
          {t('contractorInquiryCta')}
        </button>
      )}
      <a href={modeSwitchHref} className={introLinkClassName}>
        {t(mode === 'ambassador' ? 'introReceptionLink' : 'ambassadorLink')}
      </a>
    </nav>
  );
};

export default IntroPanel;
