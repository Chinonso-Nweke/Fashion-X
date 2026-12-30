import { useEffect, useState, useCallback } from 'react';
import Head from 'next/head';
import { supabase } from '../lib/supabase';
import Auth from '../components/Auth';
import NewPassword from '../components/NewPassword';
import Wardrobe from '../components/Wardrobe';
import Stylist from '../components/Stylist';
import Saved from '../components/Saved';
import Care from '../components/Care';

const TABS = [['wardrobe', 'Wardrobe'], ['stylist', 'Stylist'], ['saved', 'Saved'], ['care', 'Care']];

export default function Home() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [wardrobe, setWardrobe] = useState([]);
  const [tab, setTab] = useState('wardrobe');
  const [toast, setToast] = useState('');
  const [savedKey, setSavedKey] = useState(0);

  const notify = useCallback((m) => { setToast(m); clearTimeout(notify.t); notify.t = setTimeout(() => setToast(''), 3500); }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { setSession(session); setLoading(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecovering(true); setSession(s); });
    return () => subscription.unsubscribe();
  }, []);

  const reload = useCallback(async () => {
    const { data, error } = await supabase.from('wardrobe_items').select('*').order('created_at', { ascending: false });
    if (error) notify('Could not load your wardrobe.'); else setWardrobe(data || []);
  }, [notify]);

  useEffect(() => { if (session) reload(); }, [session, reload]);

  async function removeItem(item) {
    const path = item.image_url.split('/wardrobe/')[1];
    if (path) await supabase.storage.from('wardrobe').remove([path]);
    const { error } = await supabase.from('wardrobe_items').delete().eq('id', item.id);
    if (error) { notify('Could not delete.'); return; }
    setWardrobe((w) => w.filter((i) => i.id !== item.id));
    notify('Item deleted.');
  }

  async function signOut() { await supabase.auth.signOut(); setWardrobe([]); setTab('wardrobe'); }

  if (loading) return <div className="loader-screen"><div className="loader-dot" /></div>;
  if (!session) return <Auth />;
  if (recovering) return <NewPassword onDone={() => { setRecovering(false); notify('Password updated.'); }} />;

  return (
    <>
      <Head>
        <title>Fashion X</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#080808" />
      </Head>
      <div className="app">
        <header className="app-header">
          <h1 className="logo">FASHION X</h1>
          <button onClick={signOut} className="signout-btn">Sign out</button>
        </header>
        <main>
          {tab === 'wardrobe' && <Wardrobe session={session} wardrobe={wardrobe} setWardrobe={setWardrobe} reload={reload} notify={notify} />}
          <div hidden={tab !== 'stylist'}><Stylist wardrobe={wardrobe} notify={notify} onSaved={() => setSavedKey((k) => k + 1)} /></div>
          {tab === 'saved' && <Saved wardrobe={wardrobe} notify={notify} refreshKey={savedKey} />}
          {tab === 'care' && <Care wardrobe={wardrobe} remove={removeItem} notify={notify} />}
        </main>
        <footer className="foot">Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></footer>
        {toast && <div className="toast" role="status">{toast}</div>}
        <nav className="bottom-nav" aria-label="Main">
          {TABS.map(([k, label]) => <button key={k} className={tab === k ? 'nav-on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{label}</button>)}
        </nav>
      </div>
    </>
  );
}
