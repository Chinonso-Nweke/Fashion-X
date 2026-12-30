# Fashion X

You style yourself. AI helps you make the most of what you have.

- **Wardrobe**: photograph your clothes (shrunk on your phone before upload), name and tag them, mark favourites.
- **Stylist**: pick an occasion and optional weather (Open-Meteo, by location or city). The AI looks at your actual photos and builds a look from your own clothes.
- **Budget**: names the 3 cheapest pieces that would unlock the most outfits. No prices, no shop names.
- **Saved**: keep looks you like.
- **Care**: opens Google Maps for tailors and dry cleaners near you, and keeps a donate pile.

## Setup
Environment variables (Vercel): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `ANTHROPIC_API_KEY`. Optional: `ANTHROPIC_MODEL`.

The AI route (`/api/suggest`) needs a signed-in user, reads that user's wardrobe itself, and allows 15 requests per user per day. Tables: `wardrobe_items`, `outfits`, `suggest_log`; storage bucket `wardrobe` (users can only write to their own folder). Row-level security is on for all of them.

Tests: `npm test` (stylist logic, API handler, weather). `tests/ui.test.js` is a Playwright browser test with mocked services.
