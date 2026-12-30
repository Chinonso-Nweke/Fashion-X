import { useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { shrinkImage } from '../lib/image';
import ItemModal, { CATEGORIES } from './ItemModal';

export default function Wardrobe({ session, wardrobe, setWardrobe, reload, notify }) {
  const [tab, setTab] = useState('All');
  const [cat, setCat] = useState('Tops');
  const [uploading, setUploading] = useState(false);
  const [edit, setEdit] = useState(null);
  const [favOnly, setFavOnly] = useState(false);
  const input = useRef(null);

  async function upload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    let done = 0;
    for (const file of files.slice(0, 10)) {
      const blob = await shrinkImage(file);
      const ext = blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${session.user.id}/${Date.now()}-${done}.${ext}`;
      const { error } = await supabase.storage.from('wardrobe').upload(path, blob, { contentType: blob.type || file.type });
      if (error) { notify('Upload failed: ' + error.message); break; }
      const { data: { publicUrl } } = supabase.storage.from('wardrobe').getPublicUrl(path);
      const { error: dbErr } = await supabase.from('wardrobe_items').insert({ user_id: session.user.id, image_url: publicUrl, category: cat });
      if (dbErr) { notify('Could not save item: ' + dbErr.message); break; }
      done++;
    }
    await reload();
    setUploading(false);
    if (done) notify(done === 1 ? 'Item added.' : `${done} items added.`);
    e.target.value = '';
  }

  async function save(id, patch) {
    const { error } = await supabase.from('wardrobe_items').update(patch).eq('id', id);
    if (error) { notify('Could not save: ' + error.message); return; }
    setWardrobe((w) => w.map((i) => (i.id === id ? { ...i, ...patch } : i)));
    setEdit(null); notify('Saved.');
  }

  async function remove(item) {
    const path = item.image_url.split('/wardrobe/')[1];
    if (path) await supabase.storage.from('wardrobe').remove([path]);
    const { error } = await supabase.from('wardrobe_items').delete().eq('id', item.id);
    if (error) { notify('Could not delete: ' + error.message); return; }
    setWardrobe((w) => w.filter((i) => i.id !== item.id));
    setEdit(null); notify('Item deleted.');
  }

  const shown = wardrobe.filter((i) => !i.donate && (tab === 'All' || i.category === tab) && (!favOnly || i.favourite));
  const counts = ['All', ...CATEGORIES];

  return (
    <section aria-label="Wardrobe">
      <div className="upload-section">
        <div className="upload-controls">
          <select aria-label="Category for new items" value={cat} onChange={(e) => setCat(e.target.value)} className="category-select">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button onClick={() => input.current.click()} className="btn-upload" disabled={uploading}>{uploading ? 'Uploading...' : '+ Add items'}</button>
        </div>
        <input ref={input} type="file" accept="image/*" multiple onChange={upload} style={{ display: 'none' }} aria-label="Choose photos" />
        <p className="hint">Photograph each piece on a plain background. You can pick up to 10 photos at once.</p>
      </div>

      <div className="category-tabs" role="tablist">
        {counts.map((c) => (
          <button key={c} role="tab" aria-selected={tab === c} onClick={() => setTab(c)} className={`tab ${tab === c ? 'tab-active' : ''}`}>{c}</button>
        ))}
      </div>
      <label className="check inline"><input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} /> Favourites only</label>

      {shown.length === 0 ? (
        <div className="empty-state">
          <p>{wardrobe.length ? 'Nothing here yet.' : 'Your wardrobe is empty.'}</p>
          <p className="empty-hint">{wardrobe.length ? 'Try another category.' : 'Tap "+ Add items" to start building it.'}</p>
        </div>
      ) : (
        <div className="wardrobe-grid">
          {shown.map((item) => (
            <button key={item.id} className="wardrobe-item" onClick={() => setEdit(item)} aria-label={`Edit ${item.name || item.category}`}>
              <img src={item.image_url} alt="" loading="lazy" />
              {item.favourite && <span className="star" aria-label="Favourite">★</span>}
              <span className="item-label">{item.name || item.category}</span>
            </button>
          ))}
        </div>
      )}
      {edit && <ItemModal item={edit} onSave={save} onDelete={remove} onClose={() => setEdit(null)} />}
    </section>
  );
}
