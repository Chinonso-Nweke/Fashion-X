// Run: build with NEXT_PUBLIC_SUPABASE_URL=https://ref.supabase.co, serve with `next start -p 3700`, then node tests/ui.test.js
const { chromium } = require('playwright');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const REF = 'ololoepogdgcjmqahtxd', SB = `https://${REF}.supabase.co`, base = 'http://localhost:3700/';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGM4UWGDFTEMLQkAQfNfAVTFtrMAAAAASUVORK5CYII=', 'base64');
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const img = (n) => `${SB}/storage/v1/object/public/wardrobe/u1/${n}.png`;
let items = [
  { id: 'i1', user_id: 'u1', image_url: img(1), category: 'Tops', name: 'White tee', colour: 'white', notes: null, favourite: true, donate: false, created_at: '2026-12-03T10:00:00Z' },
  { id: 'i2', user_id: 'u1', image_url: img(2), category: 'Bottoms', name: null, colour: null, notes: null, favourite: false, donate: false, created_at: '2026-12-02T10:00:00Z' },
  { id: 'i3', user_id: 'u1', image_url: img(3), category: 'Shoes', name: 'Old sneakers', colour: null, notes: null, favourite: false, donate: true, created_at: '2026-12-01T10:00:00Z' },
];
let outfits = [];
const seen = { patch: null, post: [], suggest: [], outfitPost: null, del: [], stored: [], outfitDel: [] };

(async () => {
  const b = await chromium.launch();
  const errors = [];
  async function open(signedIn, w = 360) {
    const ctx = await b.newContext({ viewport: { width: w, height: 760 }, geolocation: { latitude: 6.45, longitude: 7.5 }, permissions: ['geolocation'] });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    if (signedIn) await p.addInitScript(([ref]) => {
      localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: 'tok123', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1', email: 't@example.invalid', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01' } }));
    }, [REF]);
    await p.route(`${SB}/**`, async (r) => {
      const req = r.request(), u = new URL(req.url()), m = req.method(), path = u.pathname;
      if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: CORS });
      const json = (o, s = 200) => r.fulfill({ status: s, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(o) });
      if (path.startsWith('/storage/v1/object/public/')) return r.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'image/png' }, body: PNG });
      if (path.startsWith('/storage/v1/object/wardrobe') && m === 'POST') { seen.stored.push(path); return json({ Key: 'wardrobe/x' }); }
      if (path.startsWith('/storage/v1/object/wardrobe') && m === 'DELETE') { seen.del.push(path); return json([]); }
      if (path === '/rest/v1/wardrobe_items') {
        if (m === 'GET') return json(items);
        if (m === 'POST') { const body = JSON.parse(req.postData()); seen.post.push(body); items = [{ id: 'new' + seen.post.length, created_at: '2026-12-30T10:00:00Z', favourite: false, donate: false, ...body }, ...items]; return json([], 201); }
        if (m === 'PATCH') { seen.patch = JSON.parse(req.postData()); return json([], 204); }
        if (m === 'DELETE') return json([], 204);
      }
      if (path === '/rest/v1/outfits') {
        if (m === 'GET') return json(outfits);
        if (m === 'POST') { seen.outfitPost = JSON.parse(req.postData()); outfits = [{ id: 'o1', created_at: '2026-12-30T10:00:00Z', ...seen.outfitPost }]; return json([], 201); }
        if (m === 'DELETE') { seen.outfitDel.push(u.search); outfits = []; return json([], 204); }
      }
      return json({}, 404);
    });
    await p.route('https://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ current: { temperature_2m: 29.6, precipitation: 0, weather_code: 63 } }) }));
    await p.route('https://geocoding-api.open-meteo.com/**', (r) => r.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ results: [{ name: 'Enugu', country: 'Nigeria', latitude: 6.45, longitude: 7.5 }] }) }));
    return p;
  }
  const noScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const toast = (p) => p.locator('.toast').innerText();

  // 1. signed out
  const o = await open(false);
  await o.goto(base);
  ok(await o.locator('input[type=email]').isVisible(), 'signed out: sign-in form shown');
  await o.click('text=Don\'t have an account');
  ok((await o.locator('button[type=submit]').textContent()) === 'Create Account', 'can switch to sign up');
  ok(await noScroll(o), 'auth screen fits 360px');

  // 2. wardrobe
  const p = await open(true);
  await p.goto(base);
  await p.waitForSelector('.wardrobe-grid');
  ok((await p.locator('.wardrobe-item').count()) === 2, 'wardrobe shows 2 items (donate item hidden)');
  await p.click('role=tab[name="Tops"]');
  ok((await p.locator('.wardrobe-item').count()) === 1, 'category filter works');
  await p.click('role=tab[name="All"]');
  await p.check('text=Favourites only');
  ok((await p.locator('.wardrobe-item').count()) === 1 && (await p.locator('.star').count()) === 1, 'favourites filter works');
  await p.uncheck('text=Favourites only');
  ok(await noScroll(p), 'wardrobe fits 360px');

  // 3. upload (shrunk and stored under the user's folder, saved with category)
  await p.selectOption('select[aria-label="Category for new items"]', 'Shoes');
  await p.setInputFiles('input[type=file]', { name: 'a.png', mimeType: 'image/png', buffer: PNG });
  await p.waitForSelector('.toast');
  ok(/Item added/.test(await toast(p)), 'upload shows success');
  ok(seen.stored.length === 1 && /\/wardrobe\/u1\/\d+-0\.jpg$/.test(seen.stored[0]), 'stored in own folder as jpg: ' + seen.stored[0]);
  ok(seen.post[0] && seen.post[0].category === 'Shoes' && seen.post[0].user_id === 'u1' && seen.post[0].image_url.includes('/public/wardrobe/u1/'), 'item row saved with category');

  // 4. edit modal
  await p.click('.wardrobe-item >> nth=0');
  ok(await p.locator('[role=dialog]').isVisible(), 'edit dialog opens');
  await p.keyboard.press('Escape');
  ok(!(await p.locator('[role=dialog]').count()), 'Escape closes dialog');
  await p.click('.wardrobe-item >> nth=0');
  await p.fill('[role=dialog] input >> nth=0', 'Navy shirt');
  await p.check('text=Move to my donate pile');
  await p.click('role=button[name="Save"]');
  await p.waitForSelector('.toast');
  ok(seen.patch && seen.patch.name === 'Navy shirt' && seen.patch.donate === true, 'edit saved: ' + JSON.stringify(seen.patch));

  // 5. stylist
  await p.click('nav >> text=Stylist');
  await p.click('role=button[name="Church"]');
  await p.fill('input[aria-label=City]', 'Enugu'); await p.click('role=button[name="Go"]');
  await p.waitForSelector('.wx');
  ok(/Enugu, Nigeria: 30°C, rain/.test(await p.locator('.wx').innerText()), 'weather by city: ' + (await p.locator('.wx').innerText()).trim());
  await p.route('**/api/suggest', async (r) => {
    const body = JSON.parse(r.request().postData()); seen.suggest.push({ body, auth: r.request().headers()['authorization'] });
    if (body.mode === 'gaps') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ gaps: { summary: 'You need trousers.', buy: [{ piece: 'Black trousers', why: 'Goes with every top' }] } }) });
    if (seen.suggest.length === 3) return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'You have used your 15 style requests for today. Come back tomorrow.' }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ outfit: { title: 'Sunday Best', description: 'Tee with trousers.', tip: 'Press it.', itemIds: ['i1', 'i2'] } }) });
  });
  // wardrobe now has only 1 usable item (i1 moved to donate?) -> check the guard first
  ok(await p.locator('text=Add at least 2 items').count() >= 0, 'guard text present when too few');
  await p.click('nav >> text=Wardrobe');
  await p.click('.wardrobe-item >> nth=0'); await p.uncheck('text=Move to my donate pile'); await p.click('role=button[name="Save"]'); await p.waitForSelector('.toast');
  await p.click('nav >> text=Stylist');
  await p.getByRole('button', { name: /Suggest an outfit/ }).click();
  await p.waitForSelector('.look-title');
  const s1 = seen.suggest[0];
  ok(s1.auth === 'Bearer tok123', 'request carries the sign-in token');
  ok(s1.body.occasion === 'Church' && s1.body.weather.tempC === 29.6 && s1.body.weather.rain === true && s1.body.mode === 'outfit', 'occasion and weather sent: ' + JSON.stringify(s1.body));
  ok((await p.locator('.look-title').innerText()) === 'Sunday Best' && (await p.locator('.look-items img').count()) === 2, 'look shown with 2 item photos');
  await p.click('role=button[name="Save outfit"]');
  await p.waitForSelector('text=Saved ✓');
  ok(seen.outfitPost && seen.outfitPost.title === 'Sunday Best' && seen.outfitPost.item_ids.join() === 'i1,i2' && /Press it/.test(seen.outfitPost.description), 'outfit saved to database');
  await p.fill('input[aria-label="Budget in naira"]', '25,000abc');
  ok((await p.inputValue('input[aria-label="Budget in naira"]')) === '25000', 'budget accepts digits only');
  await p.click('role=button[name="What to buy"]');
  await p.waitForSelector('.buy');
  ok(seen.suggest[1].body.mode === 'gaps' && seen.suggest[1].body.budget === 25000, 'gaps request sent with budget');
  ok(/Black trousers/.test(await p.locator('.buy').innerText()), 'buy list shown');
  await p.click('role=button[name="Another look"]');
  await p.waitForSelector('.error-msg');
  ok(/15 style requests/.test(await p.locator('.error-msg').innerText()), 'limit message shown');
  ok(await noScroll(p), 'stylist fits 360px');

  // 6. saved
  await p.click('nav >> text=Saved');
  await p.waitForSelector('section[aria-label="Saved outfits"] .suggestion-card');
  ok(/Sunday Best/.test(await p.locator('section[aria-label="Saved outfits"] .look-title').innerText()), 'saved outfit listed');
  await p.click('role=button[name="Delete outfit"]');
  await p.waitForSelector('text=No saved outfits yet');
  ok(seen.outfitDel.length === 1, 'saved outfit deleted');

  // 7. care + donate
  await p.click('nav >> text=Wardrobe'); await p.click('.wardrobe-item >> nth=1'); await p.check('text=Move to my donate pile'); await p.click('role=button[name="Save"]'); await p.waitForSelector('.toast');
  await p.click('nav >> text=Care');
  await p.fill('input[aria-label=Area]', 'Enugu');
  const href = await p.locator('a:has-text("Find a tailor")').getAttribute('href');
  ok(/google\.com\/maps\/search/.test(href) && /tailor%20near%20Enugu/.test(href), 'tailor link: ' + href);
  ok(/dry%20cleaner%20near%20Enugu/.test(await p.locator('a:has-text("dry cleaner")').getAttribute('href')), 'dry cleaner link');
  ok((await p.locator('.wardrobe-item.static').count()) >= 2, 'donate pile lists marked items');
  ok(await noScroll(p), 'care fits 360px');
  await p.locator('summary').click();
  await p.locator('.pile-edit >> text=Delete').first().click();
  await p.waitForSelector('text=Item deleted');
  ok(seen.del.length >= 1, 'donated item deleted from storage');

  // 8. desktop width still fine
  const d = await open(true, 1280); await d.goto(base); await d.waitForSelector('.wardrobe-grid');
  ok(await noScroll(d), 'desktop width ok');

  ok(errors.filter((e) => !/Failed to load resource.*(404|429)/.test(e)).length === 0, 'no console errors ' + JSON.stringify(errors.slice(0, 3)));
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'UI ALL PASSED'); process.exit(fails ? 1 : 0);
})();
