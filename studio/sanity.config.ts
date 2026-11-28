import { defineConfig } from 'sanity';
import { structureTool } from 'sanity/structure';
import { presentationTool } from 'sanity/presentation';
import { createPreviewSecret } from '@sanity/preview-url-secret/create-secret';
import { studioEnvironment } from './environment';
import { schemaTypes } from './schemaTypes';
import { singletonDocuments, structure } from './structure';
import { resolve } from './presentation/resolve';
import { PreviewHeader, setPreviewEntryFailed } from './presentation/PreviewHeader';

const singletonTypes = new Set(singletonDocuments.map(singleton => singleton.schemaType));
const { projectId, dataset, origin } = studioEnvironment();
export default defineConfig({
  name: 'portfolio', title: 'Dev Vachhani — Portfolio', projectId, dataset,
  basePath: '/',
  plugins: [structureTool({ structure }), presentationTool({
    resolve, allowOrigins: [origin],
    // Native preview mode adds the Sanity secret to iframe and popup URLs.
    previewUrl: {
      initial: async ({ client, origin: studioOrigin }) => {
        setPreviewEntryFailed(false);
        if (studioOrigin !== origin) return origin;
        const options = { credentials: 'same-origin', cache: 'no-store', redirect: 'error' } as const;
        try {
          const session = await fetch('/api/preview/session', options);
          if (session.ok) {
            const existing: unknown = await session.json();
            if (!existing || typeof existing !== 'object' || !('active' in existing)) throw new Error();
            if (existing.active === true && 'projectId' in existing && existing.projectId === projectId &&
              'dataset' in existing && existing.dataset === dataset && 'expiresAt' in existing &&
              typeof existing.expiresAt === 'number' && existing.expiresAt > Date.now()) return origin;
            if (existing.active !== false) throw new Error();
          } else if (session.status !== 401) {
            throw new Error();
          }

          const { secret } = await createPreviewSecret(client, 'portfolio-presentation', origin + '/studio');
          const enabled = await fetch('/api/preview/enable', { ...options, method: 'POST',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret }),
          });
          if (enabled.status !== 204) throw new Error();
        } catch {
          // Resolve the iframe even if the exchange fails so the editor gets
          // the normal toolbar and an explicit retry action.
          setPreviewEntryFailed(true);
        }
        // Presentation applies its saved route to this clean origin.
        return origin;
      },
    },
    components: {
      unstable_header: { component: PreviewHeader },
    },
  })],
  schema: { types: schemaTypes },
  document: {
    singletons: singletonDocuments,
    actions: (actions, context) => singletonTypes.has(context.schemaType)
      ? actions.filter(action => action.action !== 'duplicate' && action.action !== 'delete')
      : actions,
  },
});
