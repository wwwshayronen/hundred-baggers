import { describe, expect, it } from 'vitest';
import { knownList, loadErrorCopy, loadProblem, NotFoundError, OfflineError } from './loadError.ts';

const snap = (docs: string[], fromCache: boolean) => ({ empty: !docs.length, docs, metadata: { fromCache } });

describe('loadProblem', () => {
  it('knows offline from its own error, the phone, and Firestore’s wording', () => {
    expect(loadProblem(new OfflineError(), true)).toBe('offline');
    expect(loadProblem(new Error('boom'), false)).toBe('offline');
    expect(loadProblem(new Error('Failed to get document because the client is offline.'), true)).toBe('offline');
  });
  it('calls anything else a failure, and a missing report missing even offline', () => {
    expect(loadProblem(new Error('permission-denied'), true)).toBe('failed');
    expect(loadProblem(new NotFoundError('We can’t find that research'), false)).toBe('missing');
  });
});

describe('loadErrorCopy', () => {
  it('names what failed, says what is safe, and never shows the raw error', () => {
    const c = loadErrorCopy('your 10', new Error('FirebaseError: [code=unavailable]'), true, 'Your stocks and notes are safe');
    expect(c.title).toBe('Couldn’t load your 10');
    expect(c.body.startsWith('Your stocks and notes are safe — we just can’t reach it')).toBe(true);
    expect(c.body).not.toContain('Firebase');
    expect(c.canRetry).toBe(true);
  });
  it('starts with a capital when there is nothing to reassure about', () => {
    expect(loadErrorCopy('History', new OfflineError(), false).body).toBe('You’re offline. This loads by itself once you’re connected.');
  });
  it('offers no retry for something that isn’t there', () => {
    const c = loadErrorCopy('this research', new NotFoundError('We can’t find that research'), true);
    expect(c.title).toBe('We can’t find that research');
    expect(c.canRetry).toBe(false);
  });
});

describe('knownList', () => {
  it('trusts the server’s empty list and any saved copy that has something in it', () => {
    expect(knownList(snap([], false))).toEqual([]);
    expect(knownList(snap(['TIDE'], true))).toEqual(['TIDE']);
  });
  it('refuses an empty list that only came from the phone', () => {
    expect(() => knownList(snap([], true))).toThrow(OfflineError);
  });
});
