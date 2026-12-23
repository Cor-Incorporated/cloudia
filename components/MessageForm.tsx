import React, { useEffect, useRef, useState } from 'react';
import {
  CONSULTATION_INDUSTRIES,
  CONSULTATION_TOPICS,
  needsSalesNote,
  parseConsultationIndustry,
  parseConsultationTopic,
  type ConsultationIndustry,
  type ConsultationSelection,
  type ConsultationTopic,
} from '../constants/consultation';
import { useLanguage } from '../contexts/LanguageContext';
import type { translations } from '../translations';
import type { HandoffValues, SubmitFailure } from './HandoffForm';
import BotCheck, { type BotCheckHandle } from './BotCheck';
import PrivacyPolicyLink from './PrivacyPolicyLink';

export interface MessageFormSubmission extends HandoffValues {
  industry: ConsultationIndustry;
  topic: ConsultationTopic;
}

interface MessageFormProps {
  values: HandoffValues;
  onChange: (values: HandoffValues) => void;
  /** Whatever was already chosen on the first screen, so nothing is asked twice. */
  selection: ConsultationSelection;
  onSelectionChange: (selection: ConsultationSelection) => void;
  disabled?: boolean;
  submitFailed?: SubmitFailure | null;
  botCheckRef?: React.Ref<BotCheckHandle>;
  onBack: () => void;
  onSubmit: (submission: MessageFormSubmission) => void;
}

type CopyKey = keyof typeof translations.en;
type FieldName = 'industry' | 'topic' | 'message' | 'name' | 'email' | 'consent';

/** In screen order, so focus moves to the first problem. */
const FIELD_ORDER: readonly FieldName[] = ['industry', 'topic', 'message', 'name', 'email', 'consent'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fieldId = (name: FieldName | 'company'): string => `message-form-${name}`;

/**
 * The way to leave a message without talking to the AI (corsweb ADR-0025, plan B).
 * It posts to the same /api/contact/submit endpoint as the chat handoff and
 * never calls the chat endpoints.
 */
const MessageForm: React.FC<MessageFormProps> = ({
  values,
  onChange,
  selection,
  onSelectionChange,
  disabled,
  submitFailed,
  botCheckRef,
  onBack,
  onSubmit,
}) => {
  const { locale, t } = useLanguage();
  const [website, setWebsite] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, CopyKey>>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  useEffect(() => {
    if (submitFailed && !disabled) submitRef.current?.focus();
  }, [submitFailed, disabled]);

  const clearError = (name: FieldName) => {
    setErrors(({ [name]: _cleared, ...rest }) => rest);
  };
  const update = (name: keyof HandoffValues, value: string) => {
    onChange({ ...values, [name]: value });
    if (name !== 'company') clearError(name);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || website) return;
    const found: Partial<Record<FieldName, CopyKey>> = {};
    if (!selection.industry) found.industry = 'messageFormIndustryMissing';
    if (!selection.topic) found.topic = 'messageFormTopicMissing';
    if (!values.message.trim()) found.message = 'messageFormMessageMissing';
    if (!values.name.trim()) found.name = 'handoffNameMissing';
    if (!EMAIL_PATTERN.test(values.email.trim())) found.email = 'messageFormEmailInvalid';
    if (!consent) found.consent = 'messageFormConsentMissing';
    setErrors(found);
    const firstInvalid = FIELD_ORDER.find((name) => found[name]);
    if (firstInvalid) {
      document.getElementById(fieldId(firstInvalid))?.focus();
      return;
    }
    if (!selection.industry || !selection.topic) return;
    onSubmit({
      name: values.name.trim(),
      email: values.email.trim(),
      company: values.company.trim(),
      message: values.message.trim(),
      industry: selection.industry,
      topic: selection.topic,
    });
  };

  const controlClassName = (name?: FieldName): string => [
    'min-h-11 w-full rounded-lg border bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:ring-2 disabled:bg-slate-100',
    name && errors[name]
      ? 'border-2 border-red-700 focus:ring-red-700/30'
      : 'border-slate-500 focus:border-navy focus:ring-navy/20',
  ].join(' ');
  const describe = (name: FieldName, hintId?: string) => ({
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': [hintId, errors[name] ? `${fieldId(name)}-error` : ''].filter(Boolean).join(' ') || undefined,
  });
  const errorText = (name: FieldName) => errors[name] && (
    <p id={`${fieldId(name)}-error`} className="text-sm text-red-800">{t(errors[name])}</p>
  );
  const labelClassName = 'block text-sm font-medium text-slate-800';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="message-form-title"
      aria-busy={disabled}
      data-testid="message-form"
      className="relative space-y-5 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5"
    >
      <div className="space-y-2">
        <h1
          id="message-form-title"
          ref={headingRef}
          tabIndex={-1}
          className="text-balance text-xl font-semibold leading-tight text-slate-950 outline-none sm:text-2xl"
        >
          {t('messageFormTitle')}
        </h1>
        <p className="text-pretty text-base leading-relaxed text-slate-700">{t('messageFormLead')}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={fieldId('industry')} className={labelClassName}>{t('messageFormIndustry')}</label>
          <select
            id={fieldId('industry')}
            className={controlClassName('industry')}
            value={selection.industry ?? ''}
            required
            disabled={disabled}
            {...describe('industry')}
            onChange={(event) => {
              onSelectionChange({ ...selection, industry: parseConsultationIndustry(event.target.value) });
              clearError('industry');
            }}
          >
            <option value="">{t('messageFormChoose')}</option>
            {CONSULTATION_INDUSTRIES.map((option) => (
              <option key={option.id} value={option.id}>{option.label[locale]}</option>
            ))}
          </select>
          {errorText('industry')}
        </div>
        <div className="space-y-1">
          <label htmlFor={fieldId('topic')} className={labelClassName}>{t('messageFormTopic')}</label>
          <select
            id={fieldId('topic')}
            className={controlClassName('topic')}
            value={selection.topic ?? ''}
            required
            disabled={disabled}
            {...describe('topic')}
            onChange={(event) => {
              onSelectionChange({ ...selection, topic: parseConsultationTopic(event.target.value) });
              clearError('topic');
            }}
          >
            <option value="">{t('messageFormChoose')}</option>
            {CONSULTATION_TOPICS.map((option) => (
              <option key={option.id} value={option.id}>{option.label[locale]}</option>
            ))}
          </select>
          {errorText('topic')}
        </div>
      </div>
      {needsSalesNote(selection) && (
        <p role="status" className="text-sm text-slate-700">{t('salesNote')}</p>
      )}

      <div className="space-y-1">
        <label htmlFor={fieldId('message')} className={labelClassName}>{t('messageFormMessage')}</label>
        <p id="message-form-message-hint" className="text-sm text-slate-700">{t('messageFormMessageHint')}</p>
        <textarea
          id={fieldId('message')}
          className={`${controlClassName('message')} min-h-28`}
          value={values.message}
          maxLength={2000}
          required
          disabled={disabled}
          {...describe('message', 'message-form-message-hint')}
          onChange={(event) => update('message', event.target.value)}
        />
        {errorText('message')}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={fieldId('name')} className={labelClassName}>{t('handoffName')}</label>
          <input
            id={fieldId('name')}
            className={controlClassName('name')}
            value={values.name}
            required
            disabled={disabled}
            autoComplete="name"
            {...describe('name')}
            onChange={(event) => update('name', event.target.value)}
          />
          {errorText('name')}
        </div>
        <div className="space-y-1">
          <label htmlFor={fieldId('email')} className={labelClassName}>{t('handoffEmail')}</label>
          <input
            id={fieldId('email')}
            type="email"
            className={controlClassName('email')}
            value={values.email}
            required
            disabled={disabled}
            autoComplete="email"
            {...describe('email')}
            onChange={(event) => update('email', event.target.value)}
          />
          {errorText('email')}
        </div>
      </div>
      <div className="space-y-1">
        <label htmlFor={fieldId('company')} className={labelClassName}>{t('handoffCompany')}</label>
        <input
          id={fieldId('company')}
          className={controlClassName()}
          value={values.company}
          disabled={disabled}
          autoComplete="organization"
          onChange={(event) => update('company', event.target.value)}
        />
      </div>

      <div className="space-y-1">
        <PrivacyPolicyLink className="inline-flex min-h-11 items-center" label={t('privacyLinkText')} />
        <label htmlFor={fieldId('consent')} className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-800">
          <input
            id={fieldId('consent')}
            type="checkbox"
            className="size-6 shrink-0 accent-navy"
            checked={consent}
            required
            disabled={disabled}
            {...describe('consent')}
            onChange={(event) => {
              setConsent(event.target.checked);
              clearError('consent');
            }}
          />
          {t('handoffConsent')}
        </label>
        {errorText('consent')}
      </div>

      {/* honeypot */}
      <div className="absolute -left-[9999px] h-0 overflow-hidden opacity-0" aria-hidden="true">
        <label>
          website
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </label>
      </div>

      <BotCheck ref={botCheckRef} />
      {submitFailed && (
        <p id="message-form-submit-error" role="alert" className="text-sm text-red-800">{t(submitFailed)}</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          ref={submitRef}
          type="submit"
          disabled={disabled}
          aria-describedby={submitFailed ? 'message-form-submit-error' : undefined}
          className="min-h-11 w-full rounded-lg bg-navy px-5 py-2.5 text-base font-semibold text-white hover:bg-navy-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:bg-slate-500 sm:w-auto"
        >
          {t(disabled ? 'messageFormSubmitting' : 'messageFormSubmit')}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onBack}
          className="min-h-11 w-full rounded-lg border border-slate-500 bg-white px-5 py-2.5 text-base font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {t('backToChat')}
        </button>
      </div>
    </form>
  );
};

export default MessageForm;
