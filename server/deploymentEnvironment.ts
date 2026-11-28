type DeploymentTarget = 'preview' | 'production';

export const SERVER_CREDENTIALS = ['SANITY_API_READ_TOKEN', 'PREVIEW_SESSION_SECRET', 'SANITY_IMPORT_TOKEN'] as const;

export function deploymentTarget(env: NodeJS.ProcessEnv, cloudBuild = false): DeploymentTarget | undefined {
  const target = env.VERCEL_ENV;
  if (target === 'preview' || target === 'production') return target;
  if (!cloudBuild && (target === 'development' || (!target && env.VERCEL !== '1'))) return undefined;
  throw new Error('VERCEL_ENV must identify a Preview or Production deployment.');
}

function exactHttpsOrigin(origin: string): string {
  if (!URL.canParse(origin)) throw new Error('An exact HTTPS origin is required.');
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.origin !== origin) throw new Error('An exact HTTPS origin is required.');
  return origin;
}

export function siteOrigin(env: NodeJS.ProcessEnv, target: DeploymentTarget | undefined): string {
  const explicit = env.SITE_ORIGIN;
  let origin: string;
  if (explicit !== undefined) {
    origin = exactHttpsOrigin(explicit);
  } else if (target === 'preview') {
    const host = env.VERCEL_URL;
    if (!host || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(host)) {
      throw new Error('Preview requires VERCEL_URL to be an exact vercel.app deployment hostname.');
    }
    origin = exactHttpsOrigin('https://' + host);
  } else {
    throw new Error('An explicit HTTPS SITE_ORIGIN is required.');
  }
  if (target && env.SANITY_STUDIO_PREVIEW_ORIGIN !== undefined && env.SANITY_STUDIO_PREVIEW_ORIGIN !== origin) {
    throw new Error('The site and Studio preview origins must match.');
  }
  return origin;
}

export function deploymentDataset(target: DeploymentTarget): string {
  return target === 'preview' ? 'development' : 'production';
}

export function previewCredentials(env: NodeJS.ProcessEnv) {
  const token = env.SANITY_API_READ_TOKEN;
  const secret = env.PREVIEW_SESSION_SECRET;
  if (!token || !secret || secret.length < 32) throw new Error('Preview server credentials are missing or invalid.');
  return { token, secret };
}

export function validateDeployEnvironment(env: NodeJS.ProcessEnv, target: DeploymentTarget): string {
  const projectId = env.SANITY_PROJECT_ID;
  if (!projectId || !/^[a-z0-9]+$/.test(projectId) ||
    env.VITE_SANITY_PROJECT_ID !== projectId || env.SANITY_STUDIO_PROJECT_ID !== projectId) {
    throw new Error('The browser, Studio and server Sanity project IDs must match.');
  }

  const dataset = deploymentDataset(target);
  if ([env.VITE_SANITY_DATASET, env.SANITY_STUDIO_DATASET, env.SANITY_DATASET].some(value => value !== dataset)) {
    throw new Error('The browser, Studio and server must use the ' + dataset + ' Sanity dataset.');
  }

  if (env.SANITY_IMPORT_TOKEN) throw new Error('SANITY_IMPORT_TOKEN must stay outside deployment environments.');
  previewCredentials(env);
  const credentials = SERVER_CREDENTIALS.map(name => env[name]).filter(Boolean);
  const credentialName = /token|secret|password|passwd|credential|(?:api|private|access|auth|signing)[_-]?key/i;
  for (const [name, value] of Object.entries(env)) {
    if (value && /^(?:VITE_|SANITY_STUDIO_)/.test(name) &&
      (credentialName.test(name) || credentials.includes(value))) {
      throw new Error('A server credential was configured in the public environment.');
    }
  }

  return siteOrigin(env, target);
}
