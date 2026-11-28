import { phase1Seeds, fingerprint, type Body, type Seed } from './transform';
import { phase2Seeds } from './writingTransform';
import { phase3Seeds } from './aboutTransform';
import { phase4Seeds } from './homeTransform';
import { phase5Seeds } from './siteSettingsTransform';
import { changedSeedFields, hasSeedIdentityConflict, pendingSeedId, validatePhaseSeeds, validateSeedBody, type ImportPhase } from './importPlan';

const target = { projectId: 'oir24qey', dataset: 'production', mode: 'dry-run' } as const;
const clientConfig = {
  projectId: target.projectId, dataset: target.dataset, apiVersion: '2026-10-01',
  useCdn: false, perspective: 'raw', timeout: 10_000,
} as const;

type TargetDocument = Record<string, unknown> & { _id: string; _type: string; _rev: string };
type Status = 'managed' | 'asset' | 'published' | 'draft' | 'version' | 'private';
type DocumentReport = { id: string; type: string; revision: string; status: Status; changedFields?: string[]; extraFields?: string[] };
type Conflict = 'source-identity' | 'route-slug' | 'unpublished-target' | 'blocked-dependencies';
type Action = 'create' | 'match' | 'preserve' | 'conflict';
type AssetType = 'sanity.imageAsset' | 'sanity.fileAsset';
type AssetStatus = 'missing' | 'retained' | 'conflict';
type Reference = { id: string; assetType?: AssetType };
interface ReadClient {
  fetch: (query: string) => Promise<TargetDocument[]>;
}

const metadataFields = new Set(['_id', '_rev', '_createdAt', '_updatedAt']);
const assetTypes = new Set(['sanity.imageAsset', 'sanity.fileAsset']);

function status(document: TargetDocument): Status {
  if (document._id.startsWith('_.')) return 'managed';
  if (assetTypes.has(document._type)) return 'asset';
  if (/^drafts\.[^.]+$/.test(document._id)) return 'draft';
  if (/^versions\.[^.]+\.[^.]+$/.test(document._id)) return 'version';
  return document._id.includes('.') ? 'private' : 'published';
}

const summarize = (document: TargetDocument) => ({
  id: document._id, type: document._type, revision: document._rev, status: status(document),
});

const documentId = (id: string) => id.replace(/^(drafts\.|versions\.[^.]+\.)/, '');

function slug(body: Record<string, unknown>) {
  const value = body.slug;
  return value && typeof value === 'object' && 'current' in value && typeof value.current === 'string'
    ? value.current : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isImageGeometry(value: unknown, type: string, coordinates: readonly string[]): boolean {
  return isRecord(value) && (value._type === type ||
    (value._type === undefined && coordinates.every(key => typeof value[key] === 'number')));
}

function ownerAssetType(owner: Record<string, unknown>): AssetType | undefined {
  if (owner._type === 'file') return 'sanity.fileAsset';
  // Sanity can store image objects under an alias while retaining the crop and hotspot types.
  if (owner._type === 'image' ||
    isImageGeometry(owner.crop, 'sanity.imageCrop', ['top', 'right', 'bottom', 'left']) ||
    isImageGeometry(owner.hotspot, 'sanity.imageHotspot', ['x', 'y', 'width', 'height'])) return 'sanity.imageAsset';
  return undefined;
}

function references(value: unknown, expectedAssetType?: AssetType): Reference[] {
  if (Array.isArray(value)) return value.flatMap(item => references(item));
  if (!isRecord(value)) return [];
  if (value._type === 'reference' && typeof value._ref === 'string') {
    const id = value._ref;
    const assetType = expectedAssetType ?? (id.startsWith('image-') ? 'sanity.imageAsset' :
      id.startsWith('file-') ? 'sanity.fileAsset' : undefined);
    return [{ id, assetType }];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    references(child, key === 'asset' ? ownerAssetType(value) : undefined));
}

function buildSeed(seed: Seed, ids: ReadonlyMap<string, string>) {
  const body = seed.build(ids);
  validateSeedBody(seed, body);
  const expected = new Set(seed.dependencies.map(key => ids.get(key)));
  const actual = new Set(references(body).map(({ id }) => id));
  if (expected.size !== actual.size || [...actual].some(id => !expected.has(id))) {
    throw new Error('Reviewed fixture contains an undeclared reference.');
  }
  return body;
}

function findCandidates(seed: Seed, body: Body, documents: TargetDocument[]) {
  const identityMatches = documents.filter(document => document.sourceKey === seed.sourceKey ||
    (seed.singletonId && (documentId(document._id) === seed.singletonId || document._type === seed.type)));
  const roots = new Set(identityMatches.map(document => documentId(document._id)));
  const candidates = documents.filter(document => roots.has(documentId(document._id)));
  const sourceSlug = slug(body);
  const collisions = sourceSlug ? documents.filter(document => document._type === seed.type &&
    !roots.has(documentId(document._id)) && slug(document) === sourceSlug) : [];
  return { candidates, collisions };
}

export function buildProductionParity(snapshot: readonly TargetDocument[]) {
  const documents = [...snapshot].sort((a, b) => a._id.localeCompare(b._id));
  const byId = new Map(documents.map(document => [document._id, document]));
  const phases: [ImportPhase, Seed[]][] = [
    [1, phase1Seeds()], [2, phase2Seeds()], [3, phase3Seeds()], [4, phase4Seeds()], [5, phase5Seeds()],
  ];
  const fixtures = phases.flatMap(([phase, seeds]) => {
    validatePhaseSeeds(seeds, phase);
    return seeds.map(seed => ({ phase, seed }));
  });
  const placeholders = new Map(fixtures.map(({ seed }) => [seed.sourceKey, pendingSeedId(seed)]));
  if (placeholders.size !== fixtures.length) throw new Error('Duplicate source keys across production fixtures.');

  const resolvedIds = new Map<string, string>();
  const claimed = new Set<string>();
  const totals = { create: 0, match: 0, preserve: 0, conflict: 0 };
  const seen = new Set<string>();
  const rows = fixtures.map(({ phase, seed }) => {
    if (seed.dependencies.some(key => !seen.has(key))) throw new Error('Production fixtures are not in dependency order.');
    seen.add(seed.sourceKey);
    const source = buildSeed(seed, placeholders);
    const { candidates, collisions } = findCandidates(seed, source, documents);
    const published = candidates.find(document => status(document) === 'published');
    const conflicts: Conflict[] = [];
    if (hasSeedIdentityConflict(seed, candidates.map(document => ({
      id: documentId(document._id), type: document._type, sourceKey: document.sourceKey,
    }))) || candidates.some(document => ['private', 'managed', 'asset'].includes(status(document)))) conflicts.push('source-identity');
    if (collisions.length) conflicts.push('route-slug');
    if (candidates.length && !published && !conflicts.length) conflicts.push('unpublished-target');

    const ids = new Map<string, string>();
    const blockedDependencies: string[] = [];
    for (const key of seed.dependencies) {
      const id = resolvedIds.get(key);
      if (id) ids.set(key, id);
      else blockedDependencies.push(key);
    }
    if (blockedDependencies.length) conflicts.push('blocked-dependencies');
    const body = blockedDependencies.length ? undefined : buildSeed(seed, ids);
    const matches = [...candidates, ...collisions].map((document): DocumentReport => {
      const metadata = summarize(document);
      if (!body || document._type !== seed.type || document.sourceKey !== seed.sourceKey) return metadata;
      return {
        ...metadata, changedFields: changedSeedFields(document, body),
        extraFields: Object.keys(document).filter(key => !metadataFields.has(key) && !Object.hasOwn(body, key)).sort(),
      };
    }).sort((a, b) => a.id.localeCompare(b.id));
    const publishedComparison = matches.find(document => document.id === published?._id);
    const changedFields = body ? publishedComparison?.changedFields ?? [] : null;
    const extraFields = body ? publishedComparison?.extraFields ?? [] : null;
    let action: Action = 'create';
    if (conflicts.length) action = 'conflict';
    else if (published) action = changedFields?.length || extraFields?.length || candidates.length > 1 ? 'preserve' : 'match';
    if (action !== 'conflict') resolvedIds.set(seed.sourceKey, published?._id ?? pendingSeedId(seed));
    totals[action]++;

    matches.forEach(document => claimed.add(document.id));
    return {
      phase, sourceKey: seed.sourceKey, type: seed.type, singletonId: seed.singletonId,
      action, documents: matches, changedFields, extraFields, conflicts, blockedDependencies,
      referenceIds: Object.fromEntries(ids), sourceHash: body && fingerprint(body),
    };
  });

  const assetReferences = documents.flatMap(document => {
    if (['managed', 'asset'].includes(status(document))) return [];
    const statuses = new Map<string, AssetStatus>();
    for (const { id, assetType } of references(document)) {
      if (!assetType || statuses.get(id) === 'conflict') continue;
      const asset = byId.get(id);
      statuses.set(id, !asset ? 'missing' : asset._type === assetType ? 'retained' : 'conflict');
    }
    return [...statuses.keys()].sort().map(assetId => ({
      ownerId: document._id, assetId, status: statuses.get(assetId)!,
    }));
  });
  const index = documents.map(summarize);
  const count = (kind: Status) => index.filter(document => document.status === kind).length;
  return {
    ...target, totals, rows,
    inventory: {
      total: index.length, managed: count('managed'), assets: count('asset'), published: count('published'),
      drafts: count('draft'), versions: count('version'), private: count('private'),
    },
    editorDocuments: index.filter(document => !claimed.has(document.id) && document.status !== 'managed' && document.status !== 'asset'),
    assets: index.filter(document => document.status === 'asset'),
    assetReferences,
  };
}

export async function runProductionParity(args: string[], connect: (config: typeof clientConfig) => ReadClient) {
  const expected = ['--project', target.projectId, '--dataset', target.dataset, '--mode', target.mode];
  if (args.length !== expected.length || expected.some((value, index) => args[index] !== value)) {
    throw new Error('Only the explicit oir24qey production dry-run is supported.');
  }
  // A single origin query keeps source identities, drafts and assets in the same snapshot.
  const snapshot = await connect(clientConfig).fetch('*');
  return buildProductionParity(snapshot);
}
