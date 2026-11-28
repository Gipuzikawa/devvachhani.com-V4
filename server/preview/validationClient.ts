import type { SanityClient } from '@sanity/client';
import type { SanityClientLike } from '@sanity/preview-url-secret';

// In development the official helper logs malformed Studio URLs together with
// the secret URL. Reject malformed records before that diagnostic path runs.
export function validationClient(client: SanityClient, origin: string, allowSharedAccess = true): SanityClientLike {
  return {
    config: () => client.config(),
    withConfig: options => validationClient(client.withConfig(options), origin, allowSharedAccess),
    async fetch<R, Q>(query: string, params: Q, options: { tag?: string }): Promise<R> {
      // client.fetch uses GET for short GROQ queries. Keep the grant in the
      // body so the outbound request URL contains no credentials.
      let result: unknown;
      try {
        ({ result } = await client.request<{ result: unknown }>({
          uri: '/data/query/' + client.config().dataset,
          method: 'POST',
          body: { query, params },
          tag: options.tag,
          headers: { 'Cache-Control': 'no-store' },
          maxRedirects: 0,
        }));
      } catch {
        throw new Error('Preview secret validation request failed.');
      }
      if (result && typeof result === 'object') {
        // The official validator also accepts a persistent Share secret. The
        // signed exchange accepts only the short-lived private record.
        const records = !allowSharedAccess && 'public' in result ? { ...result, public: null } : result;
        for (const record of Object.values(records)) {
          if (!record || typeof record !== 'object' || !('secret' in record) || !record.secret) continue;
          if (!('studioUrl' in record) || typeof record.studioUrl !== 'string' || URL.parse(record.studioUrl)?.origin !== origin) {
            throw new Error('Invalid Studio origin');
          }
        }
        return records as R;
      }
      return result as R;
    },
  };
}
