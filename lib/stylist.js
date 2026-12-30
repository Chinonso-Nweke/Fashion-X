// Pure helpers for the AI stylist. No network, no secrets, so they can be tested.

const OCCASIONS = ['Casual', 'Work', 'Church', 'Date night', 'Party', 'Wedding guest', 'Campus', 'Traditional event'];
const MAX_ITEMS = 12;          // photos sent to the AI in one request
const DAILY_LIMIT = 15;        // AI requests per user per rolling 24 hours

function clean(s, max) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

// Picks which wardrobe items go to the AI. Favourites first, then newest. Donate-pile items are left out.
function pickItems(items, focusId) {
  const usable = (items || []).filter((i) => i && i.image_url && !i.donate);
  const rank = (i) => (i.id === focusId ? 0 : i.favourite ? 1 : 2);
  const sorted = usable.slice().sort((a, b) => rank(a) - rank(b) || String(b.created_at).localeCompare(String(a.created_at)));
  // keep a spread of categories so one big category does not crowd out the rest
  const out = [], perCat = {};
  for (const i of sorted) {
    if (out.length >= MAX_ITEMS) break;
    const c = i.category || 'Other';
    if ((perCat[c] || 0) >= 4 && i.id !== focusId) continue;
    perCat[c] = (perCat[c] || 0) + 1; out.push(i);
  }
  return out;
}

function describeItem(i, n) {
  const bits = [i.category, i.name && clean(i.name, 40), i.colour && clean(i.colour, 20), i.notes && 'note: ' + clean(i.notes, 80)].filter(Boolean);
  return `Item ${n}: ${bits.join(', ')}`;
}

function weatherLine(w) {
  if (!w) return '';
  const t = Number(w.tempC), parts = [];
  if (Number.isFinite(t)) parts.push(`${Math.round(t)}°C`);
  if (w.rain === true) parts.push('rain expected');
  if (w.label) parts.push(clean(w.label, 40));
  return parts.length ? 'Weather today: ' + parts.join(', ') + '.' : '';
}

function buildOutfitPrompt({ items, occasion, weather, focusId }) {
  const lines = items.map((i, k) => describeItem(i, k + 1)).join('\n');
  const focus = items.findIndex((i) => i.id === focusId);
  return [
    'You are Fashion X, a personal stylist for people in Nigeria. You can see photos of the user\'s own clothes, numbered in order.',
    `Occasion: ${OCCASIONS.includes(occasion) ? occasion : 'Casual'}.`,
    weatherLine(weather),
    focus >= 0 ? `Build the outfit around Item ${focus + 1}.` : '',
    'Use only items from the list. Mix categories sensibly: one top and one bottom (or one full piece), shoes if available, and add a bag or accessory when it improves the look. Pay attention to colour pairing and fit for the weather.',
    '',
    lines,
    '',
    'Reply with JSON only, no other text, in exactly this shape:',
    '{"title": "a short name for the look (max 5 words)", "items": [item numbers used], "description": "2-3 confident sentences on how to wear it", "tip": "one practical styling tip"}'
  ].filter((l) => l !== '').join('\n');
}

function buildGapsPrompt({ items, budget, occasion }) {
  const lines = items.map((i, k) => describeItem(i, k + 1)).join('\n');
  const b = Math.max(0, Math.min(10000000, Math.round(Number(budget) || 0)));
  return [
    'You are Fashion X, a budget-conscious personal stylist for people in Nigeria. You can see photos of the user\'s clothes, numbered in order.',
    `Their main need: ${OCCASIONS.includes(occasion) ? occasion : 'everyday'} outfits.`,
    b ? `Their budget is about ₦${b.toLocaleString('en-NG')} in total.` : 'They have a small budget.',
    'Find the 3 cheapest, highest-impact pieces they should buy next: the ones that unlock the most new outfits with what they already own. Suggest the kind of piece and colour (for example "plain white tee" or "black straight trousers"). Mention that second-hand (okrika) or local market options are good value. Do NOT quote prices, and do not name shops or brands.',
    '',
    lines,
    '',
    'Reply with JSON only, no other text, in exactly this shape:',
    '{"summary": "one sentence on what the wardrobe is missing", "buy": [{"piece": "what to buy", "why": "one sentence on what it unlocks"}]}'
  ].join('\n');
}

function extractJson(text) {
  const s = String(text || '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}

// Turns the AI's reply into something safe to show: only real item numbers, trimmed strings.
function parseOutfit(text, items) {
  const j = extractJson(text);
  if (!j || typeof j.description !== 'string') return null;
  const nums = Array.isArray(j.items) ? j.items : [];
  const chosen = [...new Set(nums.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= items.length))].map((n) => items[n - 1]);
  if (!chosen.length) return null;
  return { title: clean(j.title, 60) || 'Your look', description: clean(j.description, 600), tip: clean(j.tip, 240), itemIds: chosen.map((i) => i.id) };
}

function parseGaps(text) {
  const j = extractJson(text);
  if (!j || !Array.isArray(j.buy)) return null;
  const buy = j.buy.map((b) => ({ piece: clean(b && b.piece, 80), why: clean(b && b.why, 200) })).filter((b) => b.piece).slice(0, 3);
  return buy.length ? { summary: clean(j.summary, 240), buy } : null;
}

// rows = created_at timestamps (ms) of this user's recent requests
function overLimit(timestampsMs, nowMs, limit = DAILY_LIMIT) {
  return timestampsMs.filter((t) => nowMs - t < 24 * 3600 * 1000).length >= limit;
}

module.exports = { OCCASIONS, MAX_ITEMS, DAILY_LIMIT, clean, pickItems, buildOutfitPrompt, buildGapsPrompt, extractJson, parseOutfit, parseGaps, overLimit, weatherLine };
