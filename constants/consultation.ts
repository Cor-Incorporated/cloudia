/**
 * The two choices on the first screen: industry and topic.
 *
 * Contract: constants/fixtures/consultation-selection.v1.json, which corsweb's
 * contact Worker checks with the same bytes. The Worker uses the pair to pick
 * its first question and ignores values it does not know.
 *
 * This is the visitor's own choice. It is not an entry source: `source` keeps
 * recording the page the visitor came from, so a choice never becomes
 * `source=industry-*`.
 */
import type { ContactIntent } from '../types';
import type { Locale } from '../translations';
import { isIndustryEntrySource, type EntrySource } from './entrySources';

export const CONSULTATION_INDUSTRIES = [
  { id: 'manufacturing', label: { ja: '製造', en: 'Manufacturing' } },
  { id: 'medical', label: { ja: '医療', en: 'Healthcare' } },
  { id: 'shigyo', label: { ja: '士業', en: 'Professional services' } },
  { id: 'construction', label: { ja: '建設', en: 'Construction' } },
  { id: 'education', label: { ja: '教育', en: 'Education' } },
  { id: 'recruiting', label: { ja: '人材紹介・SES', en: 'Recruiting and SES' } },
  { id: 'other', label: { ja: 'その他', en: 'Other' } },
] as const satisfies ReadonlyArray<{ id: string; label: Record<Locale, string> }>;

export const CONSULTATION_TOPICS = [
  {
    id: 'find-records',
    intent: 'local-llm-poc',
    label: { ja: '記録や図面を社内で探したい', en: 'Find records and drawings in-house' },
  },
  {
    id: 'review-costs',
    intent: 'contract-dev',
    label: { ja: '外注の改修費・SaaS費用を見直したい', en: 'Review outsourcing and SaaS costs' },
  },
  {
    id: 'reduce-paperwork',
    intent: 'contract-dev',
    label: { ja: '書類の作成・転記を減らしたい', en: 'Reduce paperwork and re-entry' },
  },
  {
    id: 'protect-information',
    intent: 'confidential-ai-assessment',
    label: { ja: '社外に出せない情報の扱いを決めたい', en: 'Decide how to handle confidential information' },
  },
  {
    id: 'grift-trial',
    intent: 'grift-team-beta',
    label: { ja: 'Griftのテスト導入', en: 'Test deployment of Grift' },
  },
  {
    id: 'press-other',
    intent: 'press-speaking-other',
    label: { ja: '取材・登壇・その他', en: 'Press, speaking, or other' },
  },
] as const satisfies ReadonlyArray<{ id: string; intent: ContactIntent; label: Record<Locale, string> }>;

export type ConsultationIndustry = (typeof CONSULTATION_INDUSTRIES)[number]['id'];
export type ConsultationTopic = (typeof CONSULTATION_TOPICS)[number]['id'];

export interface ConsultationSelection {
  industry: ConsultationIndustry | null;
  topic: ConsultationTopic | null;
}

export function parseConsultationIndustry(raw: unknown): ConsultationIndustry | null {
  return CONSULTATION_INDUSTRIES.find((option) => option.id === raw)?.id ?? null;
}

export function parseConsultationTopic(raw: unknown): ConsultationTopic | null {
  return CONSULTATION_TOPICS.find((option) => option.id === raw)?.id ?? null;
}

export function consultationIndustryLabel(id: ConsultationIndustry, locale: Locale): string {
  return CONSULTATION_INDUSTRIES.find((option) => option.id === id)!.label[locale];
}

export function consultationTopicLabel(id: ConsultationTopic, locale: Locale): string {
  return CONSULTATION_TOPICS.find((option) => option.id === id)!.label[locale];
}

export function topicIntent(id: ConsultationTopic): ContactIntent {
  return CONSULTATION_TOPICS.find((option) => option.id === id)!.intent;
}

/** An industry page already says the industry, so that step is not asked again. */
export function industryFromEntrySource(source: EntrySource | null): ConsultationIndustry | null {
  return isIndustryEntrySource(source) ? parseConsultationIndustry(source.slice('industry-'.length)) : null;
}

/** Sales mail tends to arrive under these two choices, so the note is shown only there. */
export function needsSalesNote({ industry, topic }: ConsultationSelection): boolean {
  return industry === 'other' || topic === 'press-other';
}

export interface ConsultationEntry extends ConsultationSelection {
  /** `form=message` opens the message form instead of the chat. */
  openMessageForm: boolean;
}

/**
 * Reads the deep link used by the sites, for example `?form=message&topic=grift-trial`.
 * Only allow-listed values survive. A repeated key counts as absent.
 */
export function readConsultationEntry(search: string): ConsultationEntry {
  const params = new URLSearchParams(search);
  const single = (key: string): string | null => {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : null;
  };
  return {
    industry: parseConsultationIndustry(single('industry')),
    topic: parseConsultationTopic(single('topic')),
    openMessageForm: single('form') === 'message',
  };
}

// Capture the entry before analytics normalizes or drops query parameters.
export const INITIAL_CONSULTATION = readConsultationEntry(typeof window === 'undefined' ? '' : window.location.search);
