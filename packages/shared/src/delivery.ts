import { DEFAULT_RESEARCH_SETTINGS, normalizeSettings, type ResearchSettings } from './index.ts';

/*
 * Who a daily pick is for. The research run tags each pick with filter-group ids, or with "default" when it
 * researched the default filters without knowing the groups (it couldn't read the queue, or nobody had signed up).
 * Nobody's own group is called "default", so both the server (delivery) and the app (what counts as yours) use these.
 */

/** The research run's name for "the default filters" (research/GUIDE.md, step 2). */
export const DEFAULT_GROUP = 'default';

/** Do these filters match the defaults exactly? Missing filters count as default. */
export function usesDefaultFilters(s: Partial<ResearchSettings> | undefined): boolean {
  return JSON.stringify(normalizeSettings(s ?? {})) === JSON.stringify(normalizeSettings(DEFAULT_RESEARCH_SETTINGS));
}

/** The day's pick for one person: made for their group, else the default-filter pick if those are their filters. */
export function pickForReader<T>(byGroup: ReadonlyMap<string, T>, group: string, defaultFilters: boolean): T | undefined {
  return byGroup.get(group) ?? (defaultFilters ? byGroup.get(DEFAULT_GROUP) : undefined);
}
