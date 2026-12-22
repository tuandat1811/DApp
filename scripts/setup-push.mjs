// One-time setup of push notifications for the web app. Run: node scripts/setup-push.mjs
//   1. Makes the signing keys and the secret, and keeps them in .env.local (never committed).
//      Run again, it reuses them: new keys would silently break every device already turned on.
//   2. Stores them in the EAS "production" environment, which the web deploy reads.
//   3. Writes supabase/push-setup.local.sql (never committed) to run in the Supabase SQL editor.
// Add --no-eas to skip step 2.
import { spawnSync } from 'node:child_process';
import { randomBytes, webcrypto } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const envFile = new URL('.env.local', root);
const migration = new URL('supabase/migrations/20261222000000_push.sql', root);
const output = new URL('supabase/push-setup.local.sql', root);

let env = existsSync(envFile) ? readFileSync(envFile, 'utf8') : '';
const read = (name) => env.match(new RegExp(`^${name}=(.+)$`, 'm'))?.[1].trim();

const names = ['EXPO_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'PUSH_SECRET'];
let values = names.map(read);
if (values.some((v) => !v)) {
  if (values.some(Boolean)) {
    console.error(`.env.local has only some of ${names.join(', ')}. Restore the missing ones, or remove all three.`);
    process.exit(1);
  }
  const keys = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const publicKey = Buffer.from(await webcrypto.subtle.exportKey('raw', keys.publicKey)).toString('base64url');
  const { d: privateKey } = await webcrypto.subtle.exportKey('jwk', keys.privateKey);
  values = [publicKey, privateKey, randomBytes(32).toString('hex')];
  if (env && !env.endsWith('\n')) env += '\n';
  env += names.map((name, i) => `${name}=${values[i]}\n`).join('');
  writeFileSync(envFile, env);
  console.log('Made new keys and saved them in .env.local');
} else {
  console.log('Using the keys already in .env.local');
}

const secret = values[2];
if (!/^[\w-]+$/.test(secret)) throw new Error('PUSH_SECRET may only contain letters, digits, - and _');
writeFileSync(
  output,
  `-- Written by scripts/setup-push.mjs. Holds a secret: do not commit or share.
-- Run all of it in the Supabase SQL editor.
do $$
declare
  v_id uuid;
begin
  select id into v_id from vault.secrets where name = 'push_secret';
  if v_id is null then
    perform vault.create_secret('${secret}', 'push_secret');
  else
    perform vault.update_secret(v_id, '${secret}');
  end if;
end;
$$;

${readFileSync(migration, 'utf8')}`,
);
console.log(`Wrote ${fileURLToPath(output)}`);

if (!process.argv.includes('--no-eas')) {
  // Not "secret" visibility: Expo Hosting cannot read those.
  const visibility = ['plaintext', 'sensitive', 'sensitive'];
  names.forEach((name, i) => {
    console.log(`Saving ${name} in EAS (production)…`);
    // The values are letters, digits, - and _ only, so the Windows shell needs no quoting.
    const args = ['eas-cli@latest', 'env:set', 'production', '--name', name, `--value=${values[i]}`,
      '--visibility', visibility[i], '--scope', 'project', '--non-interactive'];
    const result = spawnSync('npx', args, { cwd: fileURLToPath(root), stdio: 'inherit', shell: true });
    if (result.status !== 0) process.exit(result.status ?? 1);
  });
}
console.log('Next: run that SQL file in Supabase, then deploy the web app (push to main).');
