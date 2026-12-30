import { useEffect, useRef, useState } from 'react';

export const CATEGORIES = ['Tops', 'Bottoms', 'Shoes', 'Bags', 'Accessories', 'Jewelry', 'Hats'];

export default function ItemModal({ item, onSave, onDelete, onClose }) {
  const [f, setF] = useState({ name: item.name || '', colour: item.colour || '', notes: item.notes || '', category: item.category, favourite: !!item.favourite, donate: !!item.donate });
  const [confirmDel, setConfirmDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const first = useRef(null);
  useEffect(() => {
    first.current && first.current.focus();
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function save() { setBusy(true); await onSave(item.id, { ...f, name: f.name.trim().slice(0, 40), colour: f.colour.trim().slice(0, 20), notes: f.notes.trim().slice(0, 120) }); setBusy(false); }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Edit item" onClick={(e) => e.stopPropagation()}>
        <img className="modal-img" src={item.image_url} alt={item.name || item.category} />
        <label className="field">Name<input ref={first} className="input" value={f.name} onChange={set('name')} maxLength={40} placeholder="e.g. Blue ankara shirt" /></label>
        <div className="two">
          <label className="field">Colour<input className="input" value={f.colour} onChange={set('colour')} maxLength={20} placeholder="e.g. navy" /></label>
          <label className="field">Category<select className="input" value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        </div>
        <label className="field">Notes for the stylist<input className="input" value={f.notes} onChange={set('notes')} maxLength={120} placeholder="e.g. slightly tight, wedding only" /></label>
        <label className="check"><input type="checkbox" checked={f.favourite} onChange={set('favourite')} /> Favourite (the stylist uses these first)</label>
        <label className="check"><input type="checkbox" checked={f.donate} onChange={set('donate')} /> Move to my donate pile (hidden from outfits)</label>
        <div className="modal-actions">
          <button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
          {!confirmDel
            ? <button className="btn-ghost danger" onClick={() => setConfirmDel(true)}>Delete item</button>
            : <button className="btn-ghost danger" onClick={() => onDelete(item)}>Tap again to delete for good</button>}
          <button className="btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
