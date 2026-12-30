import { useState } from 'react';

const maps = (what, where) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(what + (where ? ' near ' + where : ' near me'));

export default function Care({ wardrobe, remove, notify }) {
  const [where, setWhere] = useState('');
  const pile = wardrobe.filter((i) => i.donate);

  function copyList() {
    const by = {};
    pile.forEach((i) => { const k = i.category; by[k] = (by[k] || 0) + 1; });
    const text = 'Clothes to donate: ' + Object.entries(by).map(([k, n]) => `${n} ${k.toLowerCase()}`).join(', ') + '.';
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => notify('List copied.'), () => notify(text)); else notify(text);
  }

  return (
    <section aria-label="Care and donate" className="pad">
      <h2 className="h2">Tailors and dry cleaners</h2>
      <p className="hint">Opens Google Maps with results near you. Check reviews and ask for a price before you hand over a garment.</p>
      <input className="input" aria-label="Area" placeholder="Area or city (leave blank for near me)" value={where} onChange={(e) => setWhere(e.target.value)} />
      <div className="row">
        <a className="btn-upload full center" href={maps('tailor', where.trim())} target="_blank" rel="noopener noreferrer">Find a tailor</a>
        <a className="btn-upload full center" href={maps('dry cleaner', where.trim())} target="_blank" rel="noopener noreferrer">Find a dry cleaner</a>
      </div>

      <h2 className="h2 spaced">Donate pile</h2>
      <p className="hint">Items you mark "Move to my donate pile" are hidden from outfits and collected here.</p>
      {pile.length === 0
        ? <p className="note-card">Your donate pile is empty. Open an item in your wardrobe and tick "Move to my donate pile".</p>
        : <>
            <div className="wardrobe-grid">
              {pile.map((i) => (
                <div key={i.id} className="wardrobe-item static">
                  <img src={i.image_url} alt={i.name || i.category} loading="lazy" />
                  <span className="item-label">{i.name || i.category}</span>
                </div>
              ))}
            </div>
            <div className="row pad-x">
              <button className="btn-upload full" onClick={copyList}>Copy my list</button>
            </div>
            <ul className="tips">
              <li>Wash and fold everything. Give only what you would be happy to give a friend.</li>
              <li>Ask a nearby church, school, community centre or relatives who need clothes. Call first to check they want them.</li>
              <li>Once handed over, delete the item from your wardrobe so your outfits stay accurate.</li>
            </ul>
            <details className="pile-edit"><summary>Remove donated items from the app</summary>
              {pile.map((i) => <div key={i.id} className="row between"><span>{i.name || i.category}</span><button className="btn-ghost danger" onClick={() => remove(i)}>Delete</button></div>)}
            </details>
          </>}
    </section>
  );
}
