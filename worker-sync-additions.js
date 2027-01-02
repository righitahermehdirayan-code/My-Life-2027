// إضافة لـ Worker my-life-api: مسارات المزامنة السحابية.
// 1) أنشئ KV Namespace باسم SYNC_KV من Cloudflare.
// 2) في Worker: Settings > Bindings > Add > KV Namespace، الاسم Variable name = SYNC_KV.
// 3) أضف هذه الدالة واستدعِها داخل fetch() الرئيسي:
//      if (url.pathname.startsWith('/sync/')) return handleSync(request, env, url);
// لا تغيّر أي مسار آخر.

const SYNC_CORS = {
  'Access-Control-Allow-Origin': 'https://righitahermehdirayan-code.github.io',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};
const HEX64 = /^[0-9a-f]{64}$/;

export async function handleSync(request, env, url) {
  const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...SYNC_CORS, 'Content-Type': 'application/json' } });
  if (request.method === 'OPTIONS') return new Response(null, { headers: SYNC_CORS });

  if (url.pathname === '/sync/put' && request.method === 'POST') {
    const b = await request.json().catch(() => null);
    if (!b || !HEX64.test(b.id || '') || typeof b.iv !== 'string' || typeof b.data !== 'string' || typeof b.updated !== 'number') return j({ ok: false }, 400);
    if (b.data.length > 20000000) return j({ ok: false, error: 'too_large' }, 413);
    const cur = await env.SYNC_KV.get('s:' + b.id, 'json');
    if (cur && cur.updated > b.updated) return j({ ok: false, error: 'stale' }, 409);
    await env.SYNC_KV.put('s:' + b.id, JSON.stringify({ iv: b.iv, data: b.data, updated: b.updated }));
    return j({ ok: true });
  }

  if (url.pathname === '/sync/get' && request.method === 'GET') {
    const id = url.searchParams.get('id') || '';
    if (!HEX64.test(id)) return j({ error: 'bad_id' }, 400);
    const v = await env.SYNC_KV.get('s:' + id, 'json');
    if (!v) return j({ error: 'not_found' }, 404);
    return j(v);
  }

  return j({ error: 'not_found' }, 404);
}
