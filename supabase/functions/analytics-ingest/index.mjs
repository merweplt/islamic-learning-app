/* global Deno */
import { createHandler } from './handler.mjs';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const pilotToken = Deno.env.get('ANALYTICS_PILOT_TOKEN');

Deno.serve(createHandler({
  pilotToken,
  writeBatch: url && serviceKey ? async batch => {
    const result = await fetch(new URL('/rest/v1/rpc/analytics_ingest_pilot', url), {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        authorization: `Bearer ${serviceKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
    if (result.ok) {
      const retryAfter = await result.json();
      if (retryAfter === 0) return 'accepted';
      if (Number.isSafeInteger(retryAfter) && retryAfter > 0) return retryAfter;
    }
    if (result.status === 400 && (await result.json()).code === '22023') return 'invalid';
  } : undefined,
}));
