/**
 * corsweb workers/contact-chat クライアント（ADR-0003）。
 * 本番: 同一オリジン相対パス。開発: VITE_CONTACT_API_BASE。
 */
import type { AppMode, ContactIntent } from '../types';
import type { Locale } from '../translations';
import { isIndustryEntrySource, parseEntrySourceValue, type EntrySource } from '../constants/entrySources';
import { parseContactIntent } from '../constants/intents';
import { parseConsultationIndustry, parseConsultationTopic } from '../constants/consultation';
import { readContactEntryRoute } from '../constants/contactEntryRoute';
import { summaryWithEntrySource, withIndustryContext } from '../constants/industryGuidance';

export type ChatRole = 'user' | 'assistant';

export interface ContactChatMessage {
  role: ChatRole;
  content: string;
}

export type Classification = 'genuine' | 'sales' | 'spam';

/** Non-PII fields collected by the Worker during structured intake. */
export interface StructuredLead {
  [key: string]: string | undefined;
  purpose?: string;
  industryRole?: string;
  dataSensitivity?: string;
  stage?: string;
  timingBudget?: string;
  /** Marketing context: how the visitor found Cor. */
  discoverySource?: string;
  /** Marketing context: why the visitor is contacting Cor. now. */
  contactReason?: string;
}

export interface ChatResult {
  reply: string;
  classification: Classification;
  readyForContact: boolean;
  sessionId?: string;
  stage?: string;
  summary?: string;
  faqResolution?: 'answered' | 'unresolved' | null;
  missingFields?: string[];
  structuredLead?: StructuredLead;
}

/** Sent when the page has no allow-listed entry source. Not taken from the query. */
export const CLIENT_SOURCE = 'cloudia';

// Capture the entry before analytics normalizes or drops query parameters.
export const INITIAL_ENTRY_ROUTE = readContactEntryRoute(typeof window === 'undefined' ? '' : window.location.search);

export type ChatTrafficSource = EntrySource | typeof CLIENT_SOURCE;

/**
 * The contact API has one `source` field. An allow-listed entry source uses it.
 * Any other value, including a query that tried to add instructions, becomes
 * the fixed client tag and is not echoed.
 */
export function resolveChatTrafficSource(raw: unknown): ChatTrafficSource {
  return parseEntrySourceValue(raw) ?? CLIENT_SOURCE;
}

export interface ContactChatContext {
  mode: AppMode;
  locale: Locale;
  intent: ContactIntent | null;
  sessionId?: string | null;
  /** Prefer `entrySource`. `source` remains for callers that already pass the client tag. */
  source?: ChatTrafficSource;
  entrySource?: unknown;
  /** The visitor's choices on the first screen. Unknown values are dropped. */
  industry?: unknown;
  topic?: unknown;
  /**
   * Optional Cloudflare Turnstile token. Chat does not require one (ADR-0006);
   * the contact-chat Worker verifies Turnstile on /submit. The local intake
   * spike can require it with CLOUDIA_LOCAL_TURNSTILE=required.
   */
  turnstileToken?: string | null;
}

export type ContactChatStartContext = ContactChatContext;

export interface ContactChatRequestOptions {
  signal?: AbortSignal;
}

export class ContactChatUnavailableError extends Error {
  constructor() {
    super('Contact chat is unavailable');
    this.name = 'ContactChatUnavailableError';
  }
}

/** The Worker refused the submission because the bot check was missing or not accepted. */
export class BotCheckRejectedError extends Error {
  constructor() {
    super('The bot check was not accepted');
    this.name = 'BotCheckRejectedError';
  }
}
const BOT_CHECK_CODES: readonly unknown[] = ['turnstile_required', 'turnstile_failed'];

interface NormalizedChatContext {
  mode: AppMode;
  locale: Locale;
  intent: ContactIntent | null;
  sessionId: string;
  source: ChatTrafficSource;
  /** Spread into the request body, so an empty choice sends no key. */
  selection: { industry?: string; topic?: string };
  turnstileToken?: string;
}

function normalizeTurnstileToken(token: string | null | undefined): string | undefined {
  if (typeof token !== 'string') return undefined;
  const trimmed = token.trim();
  if (!trimmed || trimmed.length > 4096 || /[\s\u0000-\u001F\u007F]/.test(trimmed)) return undefined;
  return trimmed;
}

function normalizeChatContext(context: ContactChatContext): NormalizedChatContext {
  const turnstileToken = normalizeTurnstileToken(context.turnstileToken);
  const industry = parseConsultationIndustry(context.industry);
  const topic = parseConsultationTopic(context.topic);
  return {
    mode: context.mode === 'ambassador' ? 'ambassador' : 'intake',
    locale: context.locale === 'ja' ? 'ja' : 'en',
    intent: parseContactIntent(context.intent),
    sessionId: typeof context.sessionId === 'string' && context.sessionId.trim() ? context.sessionId.trim() : '',
    source: resolveChatTrafficSource(context.entrySource ?? context.source),
    selection: { ...(industry ? { industry } : {}), ...(topic ? { topic } : {}) },
    ...(turnstileToken ? { turnstileToken } : {}),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseChatResult(data: Record<string, unknown>, locale: Locale): ChatResult {
  const classification: Classification =
    data.classification === 'sales' || data.classification === 'spam' || data.classification === 'genuine'
      ? data.classification
      : 'genuine';
  const result: ChatResult = {
    reply: typeof data.reply === 'string' && data.reply.trim()
      ? data.reply.trim().slice(0, 8000)
      : locale === 'ja'
        ? '申し訳ありません、もう一度お聞かせいただけますか？'
        : 'Sorry, could you please tell me that again?',
    classification,
    readyForContact: data.readyForContact === true,
  };
  if (typeof data.sessionId === 'string' && data.sessionId.trim()) result.sessionId = data.sessionId.trim();
  if (typeof data.stage === 'string' && data.stage.trim()) result.stage = data.stage.trim();
  if (typeof data.summary === 'string' && data.summary.trim()) result.summary = data.summary.trim().slice(0, 4000);
  if (data.faqResolution === 'answered' || data.faqResolution === 'unresolved' || data.faqResolution === null) {
    result.faqResolution = data.faqResolution;
  }
  if (Array.isArray(data.missingFields)) {
    result.missingFields = data.missingFields.filter((value): value is string => typeof value === 'string').slice(0, 16);
  }
  if (isRecord(data.structuredLead)) {
    result.structuredLead = Object.fromEntries(
      Object.entries(data.structuredLead).filter(([, value]) => typeof value === 'string').slice(0, 8),
    ) as StructuredLead;
  }
  return result;
}

export interface SubmitPayload {
  sessionId?: string | null;
  idempotencyKey?: string;
  name: string;
  email: string;
  company?: string;
  message: string;
  summaryText?: string;
  /** @deprecated compatibility alias; use summaryText. */
  conversationSummary?: string;
  /** Server-validated, non-PII intake fields carried into /submit. */
  structuredLead?: StructuredLead;
  classification?: Classification | '';
  intent?: ContactIntent | null;
  source?: string;
  entrySource?: unknown;
  /**
   * True for the message form. It has no conversation to withhold, and the
   * Worker would drop the chosen industry and topic with `shareConversation: false`.
   */
  fromMessageForm?: boolean;
  turnstileToken?: string;
  website?: string; // honeypot — always ''
}

export interface SubmitResult {
  ok: boolean;
  status: number;
  body?: unknown;
  /** Reference number the Worker also prints in the receipt email (e.g. COR-20261026-1A2B3C4D). */
  receiptId?: string;
}

export const RECEIPT_ID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

function parseReceiptId(body: unknown): string | undefined {
  if (!isRecord(body) || typeof body.receiptId !== 'string') return undefined;
  const receiptId = body.receiptId.trim();
  return RECEIPT_ID_PATTERN.test(receiptId) ? receiptId : undefined;
}

function apiBase(): string {
  const base = (import.meta as ImportMeta & { env?: Record<string, string> }).env?.VITE_CONTACT_API_BASE;
  if (base && base.trim()) return base.replace(/\/$/, '');
  return '';
}

function chatUrl(): string {
  return `${apiBase()}/api/contact/chat`;
}

function chatStartUrl(): string {
  return `${apiBase()}/api/contact/chat/start`;
}

function submitUrl(): string {
  return `${apiBase()}/api/contact/submit`;
}

export function isContactChatMock(): boolean {
  const env = (import.meta as ImportMeta & { env?: Record<string, string> }).env;
  return env?.VITE_CONTACT_CHAT_MOCK === '1' || env?.VITE_CONTACT_CHAT_MOCK === 'true';
}

/** 会話履歴を API messages 形式へ（system は送らない） */
export function toApiMessages(
  history: { sender: 'user' | 'ai'; text: string }[],
): ContactChatMessage[] {
  return history
    .filter((m) => m.text.trim())
    .map((m) => ({
      role: (m.sender === 'user' ? 'user' : 'assistant') as ChatRole,
      content: m.text.trim().slice(0, 2000),
    }))
    .slice(-20);
}

/** History plus the industry line, still inside the Worker's 20-message cap. */
export function toApiMessagesWithIndustry(
  history: { sender: 'user' | 'ai'; text: string }[],
  entrySource: unknown,
  locale: Locale,
): ContactChatMessage[] {
  return withIndustryContext(toApiMessages(history), entrySource, locale);
}

export function buildConversationSummary(
  history: { sender: 'user' | 'ai'; text: string }[],
  intent?: ContactIntent | null,
): string {
  const lines = history.map((m) => `${m.sender === 'user' ? 'User' : 'Cloudia'}: ${m.text}`);
  const intentLine = intent ? `[intent:${intent}]\n` : '';
  return (intentLine + lines.join('\n')).slice(0, 8000);
}

export async function postContactChat(
  messages: ContactChatMessage[],
  context: ContactChatContext,
  options: ContactChatRequestOptions = {},
): Promise<ChatResult> {
  const normalizedContext = normalizeChatContext(context);
  const outboundMessages = withIndustryContext(messages, normalizedContext.source, normalizedContext.locale);
  if (isContactChatMock()) {
    const last = messages.filter((m) => m.role === 'user').pop()?.content ?? '';
    return {
      reply: normalizedContext.locale === 'ja'
        ? `（モック応答）「${last.slice(0, 80)}」について承知しました。もう少し詳しくお聞かせください。`
        : `(Mock response) I understand your question about “${last.slice(0, 80)}”. Could you tell me a little more?`,
      classification: 'genuine',
      readyForContact: messages.filter((m) => m.role === 'user').length >= 3,
    };
  }

  const res = await fetch(chatUrl(), {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    signal: options.signal,
    body: JSON.stringify({
      messages: outboundMessages,
      mode: normalizedContext.mode,
      locale: normalizedContext.locale,
      intent: normalizedContext.intent,
      source: normalizedContext.source,
      ...normalizedContext.selection,
      entryRoute: INITIAL_ENTRY_ROUTE,
      ...(normalizedContext.sessionId ? { sessionId: normalizedContext.sessionId } : {}),
      ...(normalizedContext.turnstileToken ? { turnstileToken: normalizedContext.turnstileToken } : {}),
    }),
  });
  if (!res.ok) {
    throw new ContactChatUnavailableError();
  }
  let parsed: unknown;
  try {
    parsed = await res.json();
  } catch {
    throw new ContactChatUnavailableError();
  }
  if (!isRecord(parsed)) throw new ContactChatUnavailableError();
  return parseChatResult(parsed, normalizedContext.locale);
}

/**
 * Starts an intake conversation after the visitor chooses an intent.
 * The selected intent and the validated entry source are the start context.
 * The industry question is not copied into this request: the Worker writes
 * the first reply, and a second copy here would sit beside that reply.
 */
export async function postContactChatStart(
  messages: ContactChatMessage[],
  context: ContactChatStartContext,
  options: ContactChatRequestOptions = {},
): Promise<ChatResult> {
  const normalizedContext = normalizeChatContext(context);
  const outboundMessages = messages.slice(-20);
  if (isContactChatMock()) {
    return {
      reply: normalizedContext.locale === 'ja'
        ? 'ご相談の目的を確認しました。まず、業種やお役割、現在のお困りごとを教えてください。'
        : 'Thanks, I have your inquiry purpose. First, could you tell me about your industry, role, and current challenge?',
      classification: 'genuine',
      readyForContact: false,
    };
  }

  const res = await fetch(chatStartUrl(), {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    signal: options.signal,
    body: JSON.stringify({
      messages: outboundMessages,
      mode: normalizedContext.mode,
      locale: normalizedContext.locale,
      intent: normalizedContext.intent,
      source: normalizedContext.source,
      ...normalizedContext.selection,
      entryRoute: INITIAL_ENTRY_ROUTE,
      ...(normalizedContext.sessionId ? { sessionId: normalizedContext.sessionId } : {}),
      ...(normalizedContext.turnstileToken ? { turnstileToken: normalizedContext.turnstileToken } : {}),
      start: true,
      event: 'intent_selected',
    }),
  });
  if (!res.ok) {
    throw new ContactChatUnavailableError();
  }

  let parsed: unknown;
  try {
    parsed = await res.json();
  } catch {
    throw new ContactChatUnavailableError();
  }
  if (!isRecord(parsed)) throw new ContactChatUnavailableError();
  return parseChatResult(parsed, normalizedContext.locale);
}

export async function postContactSubmit(
  payload: SubmitPayload,
  options: ContactChatRequestOptions = {},
): Promise<SubmitResult> {
  // Worker 未対応の intent でも届くよう summary / message 先頭にも intent を埋め込む
  const intentTag = payload.intent ? `[intent:${payload.intent}] ` : '';
  const body = {
    sessionId: payload.sessionId || undefined,
    ...(!payload.fromMessageForm && isIndustryEntrySource(parseEntrySourceValue(payload.entrySource ?? payload.source))
      ? { shareConversation: false }
      : {}),
    idempotencyKey: payload.idempotencyKey,
    name: payload.name,
    email: payload.email,
    company: payload.company ?? '',
    message: intentTag + (payload.message || ''),
    // Worker側で検証済み要約として扱う。生トランスクリプトはここへ渡さない。
    // entry_source は許可した enum だけを足す。クエリの生値は足さない。
    summaryText: summaryWithEntrySource(
      payload.summaryText ?? payload.conversationSummary ?? '',
      payload.entrySource ?? payload.source,
    ),
    ...(payload.structuredLead && Object.keys(payload.structuredLead).length > 0
      ? { structuredLead: payload.structuredLead }
      : {}),
    classification: payload.classification ?? '',
    intent: payload.intent ?? undefined,
    source: resolveChatTrafficSource(payload.entrySource ?? payload.source),
    entryRoute: INITIAL_ENTRY_ROUTE,
    turnstileToken: normalizeTurnstileToken(payload.turnstileToken),
    website: payload.website ?? '',
  };

  if (isContactChatMock()) {
    return { ok: true, status: 200, body: { ok: true, mock: true } };
  }

  const res = await fetch(submitUrl(), {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    signal: options.signal,
    body: JSON.stringify(body),
  });
  let parsed: unknown;
  try {
    parsed = await res.json();
  } catch {
    parsed = undefined;
  }
  if (!res.ok) {
    if (isRecord(parsed) && BOT_CHECK_CODES.includes(parsed.code)) throw new BotCheckRejectedError();
    throw new ContactChatUnavailableError();
  }
  const receiptId = parseReceiptId(parsed);
  return { ok: true, status: res.status, body: parsed, ...(receiptId ? { receiptId } : {}) };
}
