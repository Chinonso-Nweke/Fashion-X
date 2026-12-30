const S = require('./stylist');

// Everything outside this file (database, AI, clock) is injected so the handler can be tested.
function createHandler(deps = {}) {
  const env = deps.env || process.env;
  const now = deps.now || Date.now;
  const fetchImpl = deps.fetchImpl || ((...a) => fetch(...a));
  const makeClient = deps.makeClient || ((token) => {
    const { createClient } = require('@supabase/supabase-js');
    return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: 'Bearer ' + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  });

  return async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return res.status(401).json({ error: 'Please sign in first.' });
    if (!env.ANTHROPIC_API_KEY) return res.status(503).json({ error: 'The stylist is not set up yet.' });

    const body = req.body || {};
    const mode = body.mode === 'gaps' ? 'gaps' : 'outfit';
    const db = makeClient(token);

    // 1. who is asking? The token is checked by Supabase, never trusted from the browser.
    const { data: auth, error: authErr } = await db.auth.getUser(token);
    if (authErr || !auth || !auth.user) return res.status(401).json({ error: 'Your session expired. Sign in again.' });

    // 2. daily limit per user
    const since = new Date(now() - 24 * 3600 * 1000).toISOString();
    const { data: recent, error: logErr } = await db.from('suggest_log').select('created_at').gte('created_at', since);
    if (logErr) return res.status(500).json({ error: 'Could not check your daily limit. Try again.' });
    if (S.overLimit((recent || []).map((r) => Date.parse(r.created_at)), now())) {
      return res.status(429).json({ error: `You have used your ${S.DAILY_LIMIT} style requests for today. Come back tomorrow.` });
    }

    // 3. the wardrobe comes from the database (row-level security), not from the request
    const { data: rows, error: wErr } = await db.from('wardrobe_items').select('*').order('created_at', { ascending: false }).limit(200);
    if (wErr) return res.status(500).json({ error: 'Could not read your wardrobe.' });
    const prefix = String(env.NEXT_PUBLIC_SUPABASE_URL || '') + '/storage/v1/object/public/wardrobe/';
    const own = (rows || []).filter((i) => typeof i.image_url === 'string' && i.image_url.startsWith(prefix));
    const items = S.pickItems(own, typeof body.focusId === 'string' ? body.focusId : null);
    if (items.length < 2) return res.status(400).json({ error: 'Add at least 2 items (not in your donate pile) first.' });

    const { error: insErr } = await db.from('suggest_log').insert({ user_id: auth.user.id });
    if (insErr) return res.status(500).json({ error: 'Could not record your request. Try again.' });

    const prompt = mode === 'gaps'
      ? S.buildGapsPrompt({ items, budget: body.budget, occasion: body.occasion })
      : S.buildOutfitPrompt({ items, occasion: body.occasion, weather: body.weather, focusId: body.focusId });

    const content = [];
    items.forEach((it, k) => {
      content.push({ type: 'text', text: `Item ${k + 1} photo:` });
      content.push({ type: 'image', source: { type: 'url', url: it.image_url } });
    });
    content.push({ type: 'text', text: prompt });

    let text = '';
    try {
      const r = await fetchImpl('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: env.ANTHROPIC_MODEL || 'claude-sonnet-4-6', max_tokens: 600, messages: [{ role: 'user', content }] }),
        signal: AbortSignal.timeout(50000),
      });
      const j = await r.json();
      if (!r.ok || j.error) { console.error('anthropic error', r.status, j.error && j.error.type); return res.status(502).json({ error: 'The stylist is unavailable right now. Try again in a moment.' }); }
      text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    } catch (e) {
      console.error('anthropic failed', e && e.name);
      return res.status(502).json({ error: 'The stylist took too long. Try again.' });
    }

    if (mode === 'gaps') {
      const gaps = S.parseGaps(text);
      return gaps ? res.json({ gaps }) : res.status(502).json({ error: 'The stylist gave an unreadable answer. Try again.' });
    }
    const outfit = S.parseOutfit(text, items);
    return outfit ? res.json({ outfit }) : res.status(502).json({ error: 'The stylist gave an unreadable answer. Try again.' });
  };
}

module.exports = { createHandler };
