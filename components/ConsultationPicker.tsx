import React, { useRef } from 'react';
import {
  CONSULTATION_INDUSTRIES,
  CONSULTATION_TOPICS,
  type ConsultationIndustry,
  type ConsultationSelection,
  type ConsultationTopic,
} from '../constants/consultation';
import { useLanguage } from '../contexts/LanguageContext';

interface ConsultationPickerProps {
  selection: ConsultationSelection;
  /** False on an industry page, where the industry is already known. */
  askIndustry: boolean;
  onSelectIndustry: (industry: ConsultationIndustry) => void;
  onSelectTopic: (topic: ConsultationTopic) => void;
  disabled?: boolean;
  describedBy?: string;
}

const legendClassName = 'mb-2 text-sm font-semibold text-slate-900';

function choiceClassName(isSelected: boolean, disabled: boolean | undefined): string {
  return [
    'min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy',
    isSelected
      ? 'border-navy bg-navy/10 text-navy-dark ring-1 ring-inset ring-navy'
      : 'border-slate-500 bg-white text-slate-800 hover:border-navy hover:bg-navy/5',
    disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
  ].join(' ');
}

/** The selected choice is marked with a check as well as color. */
const SelectedMark: React.FC = () => <span aria-hidden="true">✓ </span>;

const ConsultationPicker: React.FC<ConsultationPickerProps> = ({
  selection,
  askIndustry,
  onSelectIndustry,
  onSelectTopic,
  disabled,
  describedBy,
}) => {
  const { locale, t } = useLanguage();
  const topicStepRef = useRef<HTMLFieldSetElement>(null);

  const chooseIndustry = (industry: ConsultationIndustry) => {
    onSelectIndustry(industry);
    // On a phone the second step can sit below the fold.
    topicStepRef.current?.scrollIntoView?.({ block: 'nearest' });
  };

  return (
    <div className="space-y-4" data-testid="consultation-picker">
      {askIndustry && (
        <>
          <p className="text-sm text-slate-800">{t('consultationPrompt')}</p>
          <fieldset aria-describedby={describedBy} data-testid="consultation-industries">
            <legend className={legendClassName}>{t('consultationIndustryStep')}</legend>
            <div className="flex flex-wrap gap-2">
              {CONSULTATION_INDUSTRIES.map((option) => {
                const isSelected = selection.industry === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={isSelected}
                    onClick={() => chooseIndustry(option.id)}
                    className={choiceClassName(isSelected, disabled)}
                  >
                    {isSelected && <SelectedMark />}
                    {option.label[locale]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </>
      )}
      <fieldset ref={topicStepRef} aria-describedby={describedBy} data-testid="consultation-topics">
        <legend className={legendClassName}>{t(askIndustry ? 'consultationTopicStep' : 'consultationTopicLabel')}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CONSULTATION_TOPICS.map((option) => {
            const isSelected = selection.topic === option.id;
            return (
              <button
                key={option.id}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => onSelectTopic(option.id)}
                className={choiceClassName(isSelected, disabled)}
              >
                {isSelected && <SelectedMark />}
                {option.label[locale]}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
};

export default ConsultationPicker;
