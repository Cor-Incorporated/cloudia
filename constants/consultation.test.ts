import { describe, expect, it } from 'vitest';
import contract from './fixtures/consultation-selection.v1.json';
import {
  CONSULTATION_INDUSTRIES,
  CONSULTATION_TOPICS,
  industryFromEntrySource,
  needsSalesNote,
  readConsultationEntry,
} from './consultation';
import { CONTACT_INTENT_DISPLAY_OPTIONS } from './intents';
import { INDUSTRY_ENTRY_SOURCES } from './entrySources';

describe('consultation choices', () => {
  it('match the contract shared with the contact Worker', () => {
    expect(CONSULTATION_INDUSTRIES).toEqual(contract.industries);
    expect(CONSULTATION_TOPICS).toEqual(contract.topics);
  });

  it('start only with intents that are still offered', () => {
    const offered = CONTACT_INTENT_DISPLAY_OPTIONS.map((option) => option.primaryIntent);
    for (const topic of CONSULTATION_TOPICS) expect(offered).toContain(topic.intent);
    expect(offered).not.toContain('grift-paid-trial');
    expect(offered).not.toContain('estimate-audit');
  });

  it('take the industry from every industry page and from no other entry', () => {
    for (const source of INDUSTRY_ENTRY_SOURCES) expect(`industry-${industryFromEntrySource(source)}`).toBe(source);
    expect(industryFromEntrySource('corsweb-launcher')).toBeNull();
    expect(industryFromEntrySource(null)).toBeNull();
  });

  it('read only allow-listed deep-link values', () => {
    expect(readConsultationEntry('?form=message&topic=grift-trial&industry=recruiting')).toEqual({
      industry: 'recruiting', topic: 'grift-trial', openMessageForm: true,
    });
    expect(readConsultationEntry('?form=chat&topic=constructor&industry=medical&industry=shigyo')).toEqual({
      industry: null, topic: null, openMessageForm: false,
    });
  });

  it('show the sales note only for the two open-ended choices', () => {
    expect(needsSalesNote({ industry: 'other', topic: 'find-records' })).toBe(true);
    expect(needsSalesNote({ industry: 'medical', topic: 'press-other' })).toBe(true);
    expect(needsSalesNote({ industry: 'medical', topic: 'grift-trial' })).toBe(false);
  });
});
