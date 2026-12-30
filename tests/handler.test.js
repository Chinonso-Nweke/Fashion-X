const assert = require('assert');
const { createHandler } = require('../lib/suggestHandler');

const URL = 'https://proj.supabase.co';
const img = (n) => `${URL}/storage/v1/object/public/wardrobe/u1/${n}.jpg`;
const rows = [
  { id: 'a', category: 'Tops', image_url: img(1), name: 'White tee', created_at: '2026-12-01' },
  { id: 'b', category: 'Bottoms', image_url: img(2), created_at: '2026-12-02' },
  { id: 'c', category: 'Shoes', image_url: 'https://evil.example/x.jpg', created_at: '2026-12-03' },
];
const run = async (handler, { method = 'POST', headers = { authorization: 'Bearer t' }, body = {} } = {}) => {
  let code = 200, out; const res = { status(c) { code = c; return res; }, json(o) { out = o; return res; } };
  await handler({ method, headers, body }, res); return { code, out };
};
function fakeDb({ user = { id: 'u1' }, log = [], wardrobe = rows, logErr = null, insErr = null } = {}) {
  const inserted = [];
  const chain = (data, err) => { const q = { select: () => q, order: () => q, limit: () => q, gte: () => q, then: (r) => r({ data, error: err }) }; return q; };
  return { inserted, auth: { getUser: async () => (user ? { data: { user } } : { data: {}, error: { message: 'bad' } }) },
    from: (t) => t === 'suggest_log'
      ? { select: () => chain(log, logErr), insert: async (r) => { inserted.push(r); return { error: insErr }; } }
      : { select: () => chain(wardrobe, null) } };
}
const aiOk = (text) => async (url, opts) => ({ ok: true, json: async () => ({ content: [{ type: 'text', text }] }), _opts: opts });
const env = { ANTHROPIC_API_KEY: 'k', NEXT_PUBLIC_SUPABASE_URL: URL };

(async () => {
  const mk = (o) => createHandler({ env, now: () => Date.parse('2026-12-30T10:00:00Z'), ...o });

  assert.strictEqual((await run(mk({}), { method: 'GET' })).code, 405);
  assert.strictEqual((await run(mk({}), { headers: {} })).code, 401, 'no token');
  assert.strictEqual((await run(createHandler({ env: { ...env, ANTHROPIC_API_KEY: '' } }))).code, 503, 'no AI key');
  assert.strictEqual((await run(mk({ makeClient: () => fakeDb({ user: null }) }))).code, 401, 'bad token');

  // daily limit
  const recent = Array.from({ length: 15 }, () => ({ created_at: '2026-12-30T09:00:00Z' }));
  const lim = await run(mk({ makeClient: () => fakeDb({ log: recent }), fetchImpl: aiOk('{}') }));
  assert.strictEqual(lim.code, 429);

  // too few usable items: the foreign-host image is ignored, leaving only 2... make it 1
  assert.strictEqual((await run(mk({ makeClient: () => fakeDb({ wardrobe: rows.slice(0, 1) }) }))).code, 400);
  assert.strictEqual((await run(mk({ makeClient: () => fakeDb({ wardrobe: [rows[0], rows[2]] }) }))).code, 400, 'foreign image host ignored');

  // happy path: images are sent, foreign url never is, the request is logged, result maps to ids
  let sent; const db = fakeDb();
  const ok = await run(mk({ makeClient: () => db, fetchImpl: async (u, o) => { sent = JSON.parse(o.body); return { ok: true, json: async () => ({ content: [{ type: 'text', text: '{"title":"Easy Day","items":[2,1],"description":"Tee with trousers.","tip":"Roll the sleeves."}' }] }) }; } }),
    { body: { occasion: 'Work', weather: { tempC: 30 } } });
  assert.strictEqual(ok.code, 200); assert.deepStrictEqual(ok.out.outfit.itemIds, ['a', 'b']); // items are numbered newest first: 1=b, 2=a
  const imgs = sent.messages[0].content.filter((c) => c.type === 'image').map((c) => c.source.url);
  assert.deepStrictEqual(imgs.sort(), [img(1), img(2)].sort()); assert.ok(!imgs.some((u) => /evil/.test(u)));
  assert.deepStrictEqual(db.inserted, [{ user_id: 'u1' }]);
  assert.ok(/Occasion: Work/.test(sent.messages[0].content.at(-1).text));

  // gaps mode
  const gaps = await run(mk({ makeClient: () => fakeDb(), fetchImpl: aiOk('{"summary":"s","buy":[{"piece":"Black trousers","why":"w"}]}') }), { body: { mode: 'gaps', budget: 20000 } });
  assert.strictEqual(gaps.out.gaps.buy[0].piece, 'Black trousers');

  // AI failures give friendly errors and never leak details
  const down = await run(mk({ makeClient: () => fakeDb(), fetchImpl: async () => ({ ok: false, status: 500, json: async () => ({ error: { type: 'api_error', message: 'secret detail' } }) }) }));
  assert.strictEqual(down.code, 502); assert.ok(!/secret/.test(JSON.stringify(down.out)));
  const junk = await run(mk({ makeClient: () => fakeDb(), fetchImpl: aiOk('sorry, no json') }));
  assert.strictEqual(junk.code, 502);
  const boom = await run(mk({ makeClient: () => fakeDb(), fetchImpl: async () => { throw Object.assign(new Error('x'), { name: 'TimeoutError' }); } }));
  assert.strictEqual(boom.code, 502);
  assert.strictEqual((await run(mk({ makeClient: () => fakeDb({ logErr: { message: 'no table' } }) }))).code, 500);

  console.log('HANDLER ALL PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
