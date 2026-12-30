import { useState } from 'react';
import Head from 'next/head';
import { supabase } from '../lib/supabase';

export default function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('login');
  const [msg, setMsg] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setMsg({ text: '', ok: false }); setBusy(true);
    if (mode === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
      setBusy(false);
      setMsg(error
        ? { text: error.message, ok: false }
        : { text: 'If that email has an account, a reset link is on its way. Check your inbox and spam.', ok: true });
      return;
    }
    const { error } = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (error) setMsg({ text: error.message, ok: false });
    else if (mode === 'signup') setMsg({ text: 'Check your email to confirm your account, then sign in.', ok: true });
  }

  return (
    <>
      <Head><title>Fashion X</title></Head>
      <main className="auth-screen">
        <div className="auth-header">
          <h1 className="logo">FASHION X</h1>
          <p className="tagline">You style yourself. AI helps you make the most of what you have.</p>
        </div>
        <form onSubmit={submit} className="auth-form">
          <input type="email" aria-label="Email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" required />
          {mode !== 'forgot' && <input type="password" aria-label="Password" placeholder="Password (6+ characters)" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="input" required />}
          {msg.text && <p role="alert" className={msg.ok ? 'success-msg' : 'error-msg'}>{msg.text}</p>}
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'One moment...' : mode === 'login' ? 'Sign In' : mode === 'forgot' ? 'Send reset link' : 'Create Account'}</button>
          {mode === 'login' && <button type="button" className="btn-ghost" onClick={() => { setMode('forgot'); setMsg({ text: '', ok: false }); }}>Forgot password?</button>}
          <button type="button" className="btn-ghost" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMsg({ text: '', ok: false }); }}>
            {mode === 'login' ? "Don't have an account? Sign up" : mode === 'forgot' ? 'Back to sign in' : 'Already have an account? Sign in'}
          </button>
        </form>
      </main>
    </>
  );
}
