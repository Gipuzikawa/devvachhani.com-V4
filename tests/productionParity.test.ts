import { describe, expect, it } from 'vitest';
import { buildProductionParity, runProductionParity } from '../scripts/sanity/productionParity';
import { phase1Seeds } from '../scripts/sanity/transform';
import { phase4Seeds } from '../scripts/sanity/homeTransform';

const args = ['--project', 'oir24qey', '--dataset', 'production', '--mode', 'dry-run'];
const projectKey = 'project-rc-f35-vtol';
const homeKey = 'home-page';
const disciplineKey = 'discipline-embedded';

describe('production parity from the Phase 1–5 fixtures', () => {
  it('plans twelve creates with stable, report-only placeholders on an empty production dataset', () => {
    const report = buildProductionParity([
      { _id: '_.groups.owners', _type: 'system.group', _rev: 'managed' },
    ]);
    expect(report).toMatchObject({
      projectId: 'oir24qey', dataset: 'production', mode: 'dry-run',
      inventory: { total: 1, managed: 1, published: 0, drafts: 0, versions: 0, assets: 0 },
      totals: { create: 12, match: 0, preserve: 0, conflict: 0 },
    });
    expect(report.rows.map(row => row.phase)).toEqual([1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 4, 5]);
    expect(report.rows.find(row => row.sourceKey === homeKey)).toMatchObject({
      sourceKey: homeKey, action: 'create',
      referenceIds: {
        [projectKey]: 'pending:project-rc-f35-vtol',
        'project-guest-registration': 'pending:project-guest-registration',
        'project-dcs-companion': 'pending:project-dcs-companion',
      },
    });
    expect(report.rows.find(row => row.sourceKey === projectKey)?.referenceIds)
      .toEqual({ [disciplineKey]: 'pending:discipline-embedded' });
    expect(buildProductionParity([]).rows).toEqual(report.rows);
  });

  it('uses production IDs across phases and reports changed fields without including editor content', () => {
    const ids = new Map([
      [disciplineKey, 'prod-embedded'], [projectKey, 'prod-f35'],
      ['project-guest-registration', 'prod-registration'], ['project-dcs-companion', 'prod-dcs'],
    ]);
    const [home] = phase4Seeds();
    const project = phase1Seeds().find(seed => seed.sourceKey === projectKey)!;
    const discipline = phase1Seeds().find(seed => seed.sourceKey === disciplineKey)!;
    const report = buildProductionParity([
      { ...discipline.build(ids), _id: 'prod-embedded', _rev: '1' },
      { ...project.build(ids), _id: 'prod-f35', _rev: '2', title: 'Private editor copy', extra: 'Private value' },
      { _type: 'project', sourceKey: 'project-guest-registration', _id: 'prod-registration', _rev: '3' },
      { _type: 'project', sourceKey: 'project-dcs-companion', _id: 'prod-dcs', _rev: '4' },
      { ...home.build(ids), _id: 'homePage', _rev: '5' },
      { ...home.build(ids), _id: 'drafts.homePage', _rev: '6', aboutIntro: 'Private draft copy' },
      { ...home.build(ids), _id: 'versions.release.homePage', _rev: '7', heroLead: 'Private release copy' },
    ]);
    expect(report.rows.find(row => row.sourceKey === disciplineKey)).toMatchObject({ action: 'match' });
    expect(report.rows.find(row => row.sourceKey === projectKey)).toMatchObject({
      action: 'preserve', changedFields: ['title'], extraFields: ['extra'],
      referenceIds: { [disciplineKey]: 'prod-embedded' },
    });
    expect(report.rows.find(row => row.sourceKey === homeKey)).toMatchObject({
      action: 'preserve', changedFields: [], referenceIds: {
        [projectKey]: 'prod-f35', 'project-guest-registration': 'prod-registration', 'project-dcs-companion': 'prod-dcs',
      },
      documents: [
        { id: 'drafts.homePage', status: 'draft', changedFields: ['aboutIntro'] },
        { id: 'homePage', status: 'published', changedFields: [] },
        { id: 'versions.release.homePage', status: 'version', changedFields: ['heroLead'] },
      ],
    });
    expect(JSON.stringify(report)).not.toContain('Private');
  });

  it('does not trust copied reference IDs when the source-key target is missing', () => {
    const existingIds = new Map([
      [projectKey, 'dev-f35'], ['project-guest-registration', 'dev-registration'], ['project-dcs-companion', 'dev-dcs'],
    ]);
    const [home] = phase4Seeds();
    const report = buildProductionParity([{ ...home.build(existingIds), _id: 'homePage', _rev: 'fixture-revision' }]);
    expect(report.rows.find(row => row.sourceKey === homeKey)).toMatchObject({
      action: 'preserve', changedFields: ['featuredProjects'], referenceIds: { [projectKey]: 'pending:project-rc-f35-vtol' },
    });
    expect(JSON.stringify(report)).not.toContain('dev-');
  });

  it('reports singleton and article route collisions and inventories editor documents outside the fixtures', () => {
    const report = buildProductionParity([
      { _id: 'homePage', _type: 'article', _rev: '1' },
      { _id: 'another-about', _type: 'aboutPage', _rev: '2' },
      { _id: 'editor-article', _type: 'article', _rev: '3', slug: { current: 'f35-development-update' } },
      { _id: 'editor-unknown', _type: 'futureType', _rev: '4' },
    ]);
    expect(report.totals.conflict).toBe(3);
    expect(report.rows.find(row => row.sourceKey === homeKey)).toMatchObject({ action: 'conflict', conflicts: ['source-identity'] });
    expect(report.rows.find(row => row.sourceKey === 'about-page')).toMatchObject({ action: 'conflict', conflicts: ['source-identity'] });
    expect(report.rows.find(row => row.sourceKey === 'article-f35-development-update')).toMatchObject({
      action: 'conflict', conflicts: ['route-slug'], documents: [{ id: 'editor-article' }],
    });
    expect(report.editorDocuments).toEqual([{ id: 'editor-unknown', type: 'futureType', revision: '4', status: 'published' }]);
  });

  it('blocks references to draft-only, release-only, and duplicate identities', () => {
    const report = buildProductionParity([
      { _id: 'drafts.editor-f35', _type: 'project', _rev: '1', sourceKey: projectKey },
      { _id: 'versions.launch.editor-registration', _type: 'project', _rev: '2', sourceKey: 'project-guest-registration' },
      { _id: 'dcs-a', _type: 'project', _rev: '3', sourceKey: 'project-dcs-companion' },
      { _id: 'dcs-b', _type: 'project', _rev: '4', sourceKey: 'project-dcs-companion' },
      { _id: 'homePage', _type: 'homePage', _rev: '5', sourceKey: homeKey, heroLead: 'Editor text' },
    ]);
    expect(report.inventory).toMatchObject({ drafts: 1, versions: 1 });
    expect(report.rows.find(row => row.sourceKey === projectKey)).toMatchObject({ action: 'conflict', conflicts: ['unpublished-target'] });
    expect(report.rows.find(row => row.sourceKey === 'project-guest-registration')).toMatchObject({ action: 'conflict', conflicts: ['unpublished-target'] });
    expect(report.rows.find(row => row.sourceKey === 'project-dcs-companion')).toMatchObject({ action: 'conflict', conflicts: ['source-identity'] });
    expect(report.rows.find(row => row.sourceKey === homeKey)).toMatchObject({
      action: 'conflict', conflicts: ['blocked-dependencies'],
      blockedDependencies: [projectKey, 'project-guest-registration', 'project-dcs-companion'], referenceIds: {},
      changedFields: null, extraFields: null,
      documents: [{ id: 'homePage', type: 'homePage', revision: '5', status: 'published' }],
    });
    expect(JSON.stringify(report)).not.toContain('Editor text');
  });

  it('surfaces editor assets and flags missing or invalid asset references', () => {
    const report = buildProductionParity([
      { _id: 'image-prodAsset-600x400-png', _type: 'sanity.imageAsset', _rev: 'a', url: 'private-url' },
      { _id: 'file-wrongType-pdf', _type: 'project', _rev: 'b' },
      { _id: 'editor', _type: 'project', _rev: '1', images: [
        { _type: 'image', asset: { _type: 'reference', _ref: 'image-prodAsset-600x400-png' } },
        { _type: 'image', asset: { _type: 'reference', _ref: 'image-missing-600x400-png' } },
        { _type: 'file', asset: { _type: 'reference', _ref: 'file-wrongType-pdf' } },
      ] },
    ]);
    expect(report.inventory.assets).toBe(1);
    expect(report.assets).toEqual([{ id: 'image-prodAsset-600x400-png', type: 'sanity.imageAsset', revision: 'a', status: 'asset' }]);
    expect(report.assetReferences).toEqual([
      { ownerId: 'editor', assetId: 'file-wrongType-pdf', status: 'conflict' },
      { ownerId: 'editor', assetId: 'image-missing-600x400-png', status: 'missing' },
      { ownerId: 'editor', assetId: 'image-prodAsset-600x400-png', status: 'retained' },
    ]);
    expect(JSON.stringify(report)).not.toContain('private-url');
  });

  it('checks the asset type required by each owner, including aliased images', () => {
    const report = buildProductionParity([
      { _id: 'file-actual-pdf', _type: 'sanity.fileAsset', _rev: '1' },
      { _id: 'file-aliased-pdf', _type: 'sanity.fileAsset', _rev: '2' },
      { _id: 'image-actual-600x400-png', _type: 'sanity.imageAsset', _rev: '3' },
      { _id: 'other-attachment', _type: 'project', _rev: '4' },
      { _id: 'editor', _type: 'project', _rev: '4',
        image: { _type: 'image', asset: { _type: 'reference', _ref: 'file-actual-pdf' } },
        download: { _type: 'file', asset: { _type: 'reference', _ref: 'image-actual-600x400-png' } },
        photo: {
          _type: 'captionedMedia', crop: { _type: 'sanity.imageCrop', top: 0, right: 0, bottom: 0, left: 0 },
          asset: { _type: 'reference', _ref: 'file-aliased-pdf' },
        },
        poster: {
          _type: 'captionedMedia', hotspot: { x: 0.5, y: 0.5, width: 1, height: 1 },
          asset: { _type: 'reference', _ref: 'other-attachment' },
        },
        genericLinks: [{ _type: 'reference', _ref: 'file-actual-pdf' }],
      },
    ]);
    expect(report.assetReferences).toEqual([
      { ownerId: 'editor', assetId: 'file-actual-pdf', status: 'conflict' },
      { ownerId: 'editor', assetId: 'file-aliased-pdf', status: 'conflict' },
      { ownerId: 'editor', assetId: 'image-actual-600x400-png', status: 'conflict' },
      { ownerId: 'editor', assetId: 'other-attachment', status: 'conflict' },
    ]);
  });

  it('reports dangling asset references with nonstandard IDs', () => {
    const report = buildProductionParity([
      { _id: 'file-generic-pdf', _type: 'sanity.fileAsset', _rev: '1' },
      { _id: 'editor', _type: 'project', _rev: '2',
        image: { _type: 'image', asset: { _type: 'reference', _ref: 'missing-image' } },
        file: { _type: 'file', asset: { _type: 'reference', _ref: 'missing-download' } },
        links: [
          { _type: 'reference', _ref: 'file-generic-pdf' },
          { _type: 'reference', _ref: 'unrelated-document' },
        ],
      },
    ]);
    expect(report.assetReferences).toEqual([
      { ownerId: 'editor', assetId: 'file-generic-pdf', status: 'retained' },
      { ownerId: 'editor', assetId: 'missing-download', status: 'missing' },
      { ownerId: 'editor', assetId: 'missing-image', status: 'missing' },
    ]);
  });
});

describe('production parity command boundary', () => {
  it('requests only one uncached raw snapshot from the exact production target', async () => {
    const calls: unknown[] = [];
    const report = await runProductionParity(args, config => ({
      fetch(query) {
        calls.push({ config, query });
        return Promise.resolve([]);
      },
    }));
    expect(calls).toEqual([{
      config: { projectId: 'oir24qey', dataset: 'production', apiVersion: '2026-10-01', useCdn: false, perspective: 'raw', timeout: 10_000 },
      query: '*',
    }]);
    expect(report.totals.create).toBe(12);
  });

  it.each([
    ['another project', ['--project', 'another', '--dataset', 'production', '--mode', 'dry-run']],
    ['development', ['--project', 'oir24qey', '--dataset', 'development', '--mode', 'dry-run']],
    ['create mode', ['--project', 'oir24qey', '--dataset', 'production', '--mode', 'create-missing']],
    ['update mode', ['--project', 'oir24qey', '--dataset', 'production', '--mode', 'update-reviewed']],
    ['an auth argument', [...args, '--token', 'fixture-token']],
  ])('rejects %s before opening any client', async (_, input) => {
    await expect(runProductionParity(input, () => { throw new Error('client was opened'); })).rejects.toThrow('production dry-run');
  });
});
