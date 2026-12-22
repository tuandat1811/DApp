import { sendWebPush, type PushTarget } from '@/features/push/web-push';

/**
 * POST /api/push { subscription, message } → sends one notification to one browser.
 *
 * Called only by the database (push_send_due in supabase/migrations), which knows what is due
 * and proves itself with PUSH_SECRET. This server holds the signing key and nothing else: it
 * has no access to anyone's data.
 */

/** A reminder older than this is no use: the push service drops it if the phone stays offline. */
const TTL_SECONDS = 60 * 60;

/** The browser makers' push services. Nothing else is ever contacted. */
const PUSH_HOSTS = ['push.apple.com', 'googleapis.com', 'push.services.mozilla.com', 'notify.windows.com'];

function isPushService(endpoint: string): boolean {
  try {
    const { protocol, hostname } = new URL(endpoint);
    return protocol === 'https:' && PUSH_HOSTS.some((host) => hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

/** Compares without giving away, through timing, how much of the secret was right. */
function sameSecret(a: string, b: string): boolean {
  let different = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) different |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return different === 0;
}

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

export async function POST(request: Request) {
  const secret = process.env.PUSH_SECRET;
  const publicKey = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !publicKey || !privateKey) {
    return Response.json({ error: 'notConfigured' }, { status: 503 });
  }
  if (!sameSecret(request.headers.get('Authorization') ?? '', `Bearer ${secret}`)) {
    return Response.json({ error: 'forbidden' }, { status: 403 });
  }

  const input = (await request.json().catch(() => null)) as {
    subscription?: Partial<PushTarget>;
    message?: { title?: unknown; body?: unknown; tag?: unknown };
  } | null;
  const target = input?.subscription;
  const message = input?.message;
  if (
    !isText(target?.endpoint) ||
    !isText(target.p256dh) ||
    !isText(target.auth) ||
    !isText(message?.title) ||
    !isPushService(target.endpoint)
  ) {
    return Response.json({ error: 'badRequest' }, { status: 400 });
  }

  let answer: Response;
  try {
    answer = await sendWebPush(
      { endpoint: target.endpoint, p256dh: target.p256dh, auth: target.auth },
      { title: message.title, body: message.body, tag: message.tag },
      { publicKey, privateKey, subject: 'https://dapp.expo.app' },
      TTL_SECONDS,
    );
  } catch (error) {
    return Response.json({ error: 'sendFailed', detail: String(error) }, { status: 502 });
  }
  if (answer.ok) return Response.json({ ok: true });
  // Gone for good: 410 tells the database to forget this subscription.
  if (answer.status === 404 || answer.status === 410) {
    return Response.json({ error: 'gone' }, { status: 410 });
  }
  const detail = (await answer.text().catch(() => '')).slice(0, 300);
  return Response.json({ error: 'refused', status: answer.status, detail }, { status: 502 });
}
