import { parseRecipePage } from '@/features/discover/recipe-page';

/**
 * GET /api/recipe?url=https://… → { recipe, url } read from that page's schema.org data.
 *
 * For the web app: a browser may not read another site's page (CORS), so the server
 * downloads it instead. The phone app downloads pages itself and does not use this.
 * Only the recipe found on the page is sent back, never the page itself.
 */

const TIMEOUT_MS = 12_000;
/** Recipe pages are rarely over 1–2 MB; stop reading well past that. */
const MAX_BYTES = 5 * 1024 * 1024;

type ErrorCode = 'invalidLink' | 'httpOnly' | 'blocked' | 'network' | 'noRecipeData';

function fail(error: ErrorCode, status: number, extra: Record<string, unknown> = {}) {
  return Response.json({ error, ...extra }, { status });
}

/** Hosts that only make sense inside a private network. */
function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  // Any IP address written out: recipe sites are reached by name.
  return /^[\d.]+$/.test(host) || host.includes(':');
}

async function readLimited(res: Response): Promise<string> {
  if (!res.body) return res.text();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    all.set(c.subarray(0, Math.min(c.byteLength, size - offset)), offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

export async function GET(request: Request) {
  const link = new URL(request.url).searchParams.get('url')?.trim() ?? '';
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return fail('invalidLink', 400);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return fail('httpOnly', 400);
  if (isPrivateHost(url.hostname)) return fail('invalidLink', 400);

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        // Many sites turn away requests that do not look like a browser.
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'vi,en;q=0.8',
      },
    });
  } catch {
    return fail('network', 502);
  }
  if (!res.ok) return fail('blocked', 502, { status: res.status });

  const finalUrl = res.url || url.toString();
  if (isPrivateHost(new URL(finalUrl).hostname)) return fail('invalidLink', 400);

  const recipe = parseRecipePage(await readLimited(res));
  if (!recipe) return fail('noRecipeData', 422);
  return Response.json({ recipe, url: finalUrl });
}
