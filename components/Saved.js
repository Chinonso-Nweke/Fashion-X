import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Saved({ wardrobe, notify, refreshKey }) {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let live = true;
    supabase.from('outfits').select('*').order('created_at', { ascending: false }).then(({ data, error }) => {
      if (!live) return;
      if (error) { notify('Could not load saved outfits.'); setRows([]); } else setRows(data || []);
    });
    return () => { live = false; };
  }, [refreshKey]);

  async function remove(id) {
    const { error } = await supabase.from('outfits').delete().eq('id', id);
    if (error) { notify('Could not delete.'); return; }
    setRows((r) => r.filter((o) => o.id !== id));
  }
  const byId = Object.fromEntries(wardrobe.map((i) => [i.id, i]));

  if (!rows) return <div className="empty-state"><p>Loading...</p></div>;
  if (!rows.length) return <div className="empty-state"><p>No saved outfits yet.</p><p className="empty-hint">Ask the stylist for a look and tap "Save outfit".</p></div>;
  return (
    <section aria-label="Saved outfits" className="pad">
      {rows.map((o) => (
        <article key={o.id} className="suggestion-card saved">
          <p className="suggestion-label">{(o.occasion || 'LOOK').toUpperCase()}</p>
          <h3 className="look-title">{o.title}</h3>
          <div className="look-items">
            {(o.item_ids || []).map((id) => byId[id] && <figure key={id}><img src={byId[id].image_url} alt={byId[id].name || byId[id].category} /></figure>)}
          </div>
          <p className="suggestion-text">{o.description}</p>
          <button className="btn-ghost danger" onClick={() => remove(o.id)}>Delete outfit</button>
        </article>
      ))}
    </section>
  );
}
