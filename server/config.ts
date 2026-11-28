import { deploymentDataset, deploymentTarget, siteOrigin } from './deploymentEnvironment.js';

export type PreviewConfig = { projectId: string; dataset: string; origin: string; token: string; secret: string; allowLegacyQuery: boolean };
export const SANITY_API_VERSION = '2026-10-01';

export function getConfig(env: NodeJS.ProcessEnv = process.env): PreviewConfig {
  const projectId = env.SANITY_PROJECT_ID;
  const dataset = env.SANITY_DATASET;
  const token = env.SANITY_API_READ_TOKEN;
  const secret = env.PREVIEW_SESSION_SECRET;
  const target = deploymentTarget(env);
  if (!projectId || !/^[a-z0-9]+$/.test(projectId) || !dataset || !/^[a-z0-9_-]+$/.test(dataset) ||
    (target && dataset !== deploymentDataset(target)) ||
    !token || !secret || secret.length < 32) throw new Error('Preview is not configured');
  const origin = siteOrigin(env, target);
  return { projectId, dataset, origin, token, secret, allowLegacyQuery: !target && origin === 'https://localhost:3000' };
}
