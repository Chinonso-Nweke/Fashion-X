import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { fetchWeather, geocode } from '../lib/weather';
import { OCCASIONS } from '../lib/stylist';

export default function Stylist({ wardrobe, notify, onSaved }) {
  const usable = wardrobe.filter((i) => !i.donate);
  const [occasion, setOccasion] = useState('Casual');
  const [weather, setWeather] = useState(null);
  const [place, setPlace] = useState('');
  const [wBusy, setWBusy] = useState(false);
  const [focusId, setFocusId] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [outfit, setOutfit] = useState(null);
  const [budget, setBudget] = useState('');
  const [gaps, setGaps] = useState(null);
  const [saved, setSaved] = useState(false);

  async function useMyWeather() {
    setWBusy(true); setErr('');
    try {
      const pos = await new Promise((res, rej) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000 }) : rej(new Error('no geolocation')));
      setWeather(await fetchWeather(pos.coords.latitude, pos.coords.longitude));
    } catch (e) { setErr('Could not get your location. Type your city below instead.'); }
    setWBusy(false);
  }
  async function cityWeather(e) {
    e.preventDefault();
    if (!place.trim()) return;
    setWBusy(true); setErr('');
    try { const g = await geocode(place.trim()); const w = await fetchWeather(g.lat, g.lon); setWeather({ ...w, place: g.name }); }
    catch (x) { setErr(x.message); }
    setWBusy(false);
  }

  async function ask(mode) {
    setBusy(true); setErr(''); setSaved(false);
    if (mode === 'outfit') setOutfit(null); else setGaps(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Please sign in again.');
      const r = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ mode, occasion, weather: weather && { tempC: weather.tempC, rain: weather.rain, label: weather.label }, focusId: focusId || undefined, budget: Number(budget) || 0 }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.');
      if (mode === 'outfit') setOutfit(j.outfit); else setGaps(j.gaps);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }

  async function saveOutfit() {
    const { data: { session } } = await supabase.auth.getSession();
    const { error } = await supabase.from('outfits').insert({
      user_id: session.user.id, title: outfit.title, description: outfit.description + (outfit.tip ? ' Tip: ' + outfit.tip : ''), item_ids: outfit.itemIds, occasion,
    });
    if (error) { notify('Could not save: ' + error.message); return; }
    setSaved(true); notify('Outfit saved.'); onSaved && onSaved();
  }

  const byId = Object.fromEntries(wardrobe.map((i) => [i.id, i]));
  const tooFew = usable.length < 2;

  return (
    <section aria-label="Stylist" className="pad">
      {tooFew && <p className="note-card">Add at least 2 items to your wardrobe first, then the stylist can build looks from your photos.</p>}

      <h2 className="h2">What's the occasion?</h2>
      <div className="chips" role="group" aria-label="Occasion">
        {OCCASIONS.map((o) => <button key={o} className={`chip ${occasion === o ? 'chip-on' : ''}`} aria-pressed={occasion === o} onClick={() => setOccasion(o)}>{o}</button>)}
      </div>

      <h2 className="h2">Weather <span className="opt">(optional)</span></h2>
      {weather
        ? <p className="wx">{weather.place ? weather.place + ': ' : ''}{Math.round(weather.tempC)}°C{weather.label ? ', ' + weather.label : ''}{weather.rain ? ' (take an umbrella)' : ''} <button className="link" onClick={() => setWeather(null)}>Clear</button></p>
        : <>
            <button className="btn-upload full" onClick={useMyWeather} disabled={wBusy}>{wBusy ? 'Checking...' : 'Use my location'}</button>
            <form className="row" onSubmit={cityWeather}>
              <input className="input" aria-label="City" placeholder="or type your city, e.g. Enugu" value={place} onChange={(e) => setPlace(e.target.value)} />
              <button className="btn-upload" type="submit" disabled={wBusy}>Go</button>
            </form>
          </>}

      {usable.length > 0 && (
        <label className="field">Build around (optional)
          <select className="input" value={focusId} onChange={(e) => setFocusId(e.target.value)}>
            <option value="">Let the stylist choose</option>
            {usable.map((i) => <option key={i.id} value={i.id}>{(i.favourite ? '★ ' : '') + (i.name || i.category) + (i.colour ? ' (' + i.colour + ')' : '')}</option>)}
          </select>
        </label>
      )}

      <button className="btn-primary full" onClick={() => ask('outfit')} disabled={busy || tooFew}>{busy ? 'Styling your look...' : '✦ Suggest an outfit'}</button>
      {err && <p role="alert" className="error-msg">{err}</p>}

      {outfit && (
        <article className="suggestion-card" aria-label="Your look">
          <p className="suggestion-label">YOUR LOOK</p>
          <h3 className="look-title">{outfit.title}</h3>
          <div className="look-items">
            {outfit.itemIds.map((id) => byId[id] && <figure key={id}><img src={byId[id].image_url} alt={byId[id].name || byId[id].category} /><figcaption>{byId[id].name || byId[id].category}</figcaption></figure>)}
          </div>
          <p className="suggestion-text">{outfit.description}</p>
          {outfit.tip && <p className="tip">Tip: {outfit.tip}</p>}
          <div className="row">
            <button className="btn-upload" onClick={saveOutfit} disabled={saved}>{saved ? 'Saved ✓' : 'Save outfit'}</button>
            <button className="btn-upload" onClick={() => ask('outfit')} disabled={busy}>Another look</button>
          </div>
        </article>
      )}

      <h2 className="h2 spaced">On a budget?</h2>
      <p className="hint">The stylist looks at what you own and names the 3 cheapest pieces that unlock the most outfits. It never quotes prices or names shops.</p>
      <div className="row">
        <input className="input" inputMode="numeric" aria-label="Budget in naira" placeholder="Budget in ₦ (optional)" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))} />
        <button className="btn-upload" onClick={() => ask('gaps')} disabled={busy || tooFew}>What to buy</button>
      </div>
      {gaps && (
        <article className="suggestion-card" aria-label="What to buy next">
          <p className="suggestion-label">BUY NEXT</p>
          {gaps.summary && <p className="suggestion-text">{gaps.summary}</p>}
          <ol className="buy">{gaps.buy.map((b, k) => <li key={k}><strong>{b.piece}</strong><span>{b.why}</span></li>)}</ol>
          <p className="hint">Tip: check second-hand (okrika) stalls and local markets first.</p>
        </article>
      )}
    </section>
  );
}
