import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

interface ContractorInquiryPanelProps {
  onInquire: () => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
  disabled?: boolean;
}

/**
 * 一般受付で、利用中のサービスについて問い合わせる人の選択肢。
 * 新しい相談の人が先に目的を選べるよう、目的の選択肢の下に文字のリンクで置く。
 * 新しい intent や受領先は作らず、既存の用件確認 → 連絡先 → 送信の流れへ渡す。
 */
const ContractorInquiryPanel: React.FC<ContractorInquiryPanelProps> = ({ onInquire, buttonRef, disabled }) => {
  const { t } = useLanguage();

  return (
    <div data-testid="contractor-inquiry">
      <button
        ref={buttonRef}
        type="button"
        onClick={onInquire}
        disabled={disabled}
        aria-describedby="contractor-inquiry-body"
        className="min-h-11 text-left text-sm font-medium text-navy underline underline-offset-2 hover:text-navy-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-50"
      >
        {t('contractorInquiryCta')}
      </button>
      <p id="contractor-inquiry-body" className="text-pretty text-xs leading-relaxed text-slate-600">
        {t('contractorInquiryBody')}
      </p>
    </div>
  );
};

export default ContractorInquiryPanel;
