import { SITE_SETTINGS_ID, SITE_SETTINGS_SOURCE_KEY, validateSiteSettings } from '../../src/sanity/siteSettingsValidation';
import { validateHome } from '../../src/sanity/homeValidation';
import { readAbout } from '../../src/sanity/aboutContent';
import { validateEnabledDetail } from '../../studio/schemaTypes/projectValidation';
import { validateArticle, validateWritingPage } from '../../src/sanity/articleValidation';
import { canonical, type Body, type Seed } from './transform';

export type ImportPhase = 1 | 2 | 3 | 4 | 5;

export function validatePhaseSeeds(seeds: Seed[], phase: ImportPhase) {
  const allowedTypes = { 1: ['discipline', 'project', 'workPage'], 2: ['article', 'writingPage'], 3: ['aboutPage'], 4: ['homePage'], 5: ['siteSettings'] }[phase];
  if (seeds.some(seed => !allowedTypes.includes(seed.type))) throw new Error('Source types do not match the selected phase.');
  if (phase === 5 && seeds.some(seed => seed.singletonId !== SITE_SETTINGS_ID ||
    seed.sourceKey !== SITE_SETTINGS_SOURCE_KEY || seed.dependencies.length)) {
    throw new Error('Phase 5 requires the fixed site-settings singleton without dependencies.');
  }
  if (new Set(seeds.map(seed => seed.sourceKey)).size !== seeds.length) throw new Error('Duplicate source keys in import input.');
}

export function validateSeedBody(seed: Seed, body: Body) {
  if (body._type !== seed.type || body.sourceKey !== seed.sourceKey ||
    (body._type === 'project' && validateEnabledDetail(body) !== true) ||
    (body._type === 'siteSettings' && validateSiteSettings(body) !== true) ||
    (body._type === 'homePage' && validateHome(body) !== true) ||
    (body._type === 'aboutPage' && readAbout(body).gaps.length > 0) ||
    (body._type === 'article' && validateArticle(body) !== true) ||
    (body._type === 'writingPage' && validateWritingPage(body) !== true)) throw new Error('Invalid transformed source document.');
}

export const pendingSeedId = (seed: Seed) => seed.singletonId ?? `pending:${seed.sourceKey}`;

export function hasSeedIdentityConflict(seed: Seed, records: ReadonlyArray<{ id: string; type: string; sourceKey: unknown }>) {
  return new Set(records.map(record => record.id)).size > 1 || records.some(record =>
    record.type !== seed.type || record.sourceKey !== seed.sourceKey || (seed.singletonId && record.id !== seed.singletonId));
}

export function changedSeedFields(existing: Record<string, unknown>, body: Body) {
  return Object.keys(body).filter(key => canonical(existing[key]) !== canonical(body[key])).sort();
}
