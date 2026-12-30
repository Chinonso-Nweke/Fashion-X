import { useState } from 'react';
import Head from 'next/head';
import { supabase } from '../lib/supabase';

export default function NewPassword({ onDone }) {
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setMsg(''); setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMsg(error.message); else onDone();
  }

  return (
    <>
      <Head><title>Fashion X</title></Head>
      <main className="auth-screen">
        <div className="auth-header">
          <h1 className="logo">FASHION X</h1>
          <p className="tagline">Choose a new password.</p>
        </div>
        <form onSubmit={submit} className="auth-form">
          <input type="password" aria-label="New password" placeholder="New password (6+ characters)" autoComplete="new-password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="input" required />
          {msg && <p role="alert" className="error-msg">{msg}</p>}
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'One moment...' : 'Save new password'}</button>
        </form>
      </main>
    </>
  );
}
