import { describe, expect, it } from 'vitest';
import { getHelpTopic, helpTopics, searchHelp } from './help';

describe('help content', () => {
  it('every topic has non-empty question, answer, and at least one keyword', () => {
    for (const topic of helpTopics) {
      expect(topic.question.length).toBeGreaterThan(0);
      expect(topic.answer.length).toBeGreaterThan(0);
      expect(topic.keywords.length).toBeGreaterThan(0);
    }
  });

  it('returns all topics for an empty query', () => {
    expect(searchHelp('')).toHaveLength(helpTopics.length);
  });

  it('finds a topic by a keyword not present in its question', () => {
    const results = searchHelp('sing');
    expect(results.some((topic) => topic.id === 'mic-not-working')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(searchHelp('CAPO').some((topic) => topic.id === 'capo')).toBe(true);
  });

  it('returns an empty array when nothing matches', () => {
    expect(searchHelp('xyzzy-not-a-real-topic')).toHaveLength(0);
  });

  it('looks up a topic by id', () => {
    expect(getHelpTopic('privacy')?.question).toContain('record');
    expect(getHelpTopic('nope')).toBeUndefined();
  });
});
