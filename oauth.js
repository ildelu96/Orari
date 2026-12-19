'use strict';
// Ritorno dall'accesso a Google: controlla che la richiesta sia partita dall'app (state),
// salva il token di accesso (valido 1 ora) solo su questo dispositivo e torna all'app.
(() => {
  const h = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname); // il token non resta nell'indirizzo né nella cronologia
  let st = {};
  try { st = JSON.parse(localStorage.getItem('orari-set-oauth')) || {}; } catch(e) {}
  localStorage.removeItem('orari-set-oauth');
  const t = h.get('access_token') || '';
  const okState = typeof st.s === 'string' && st.s.length === 32 && h.get('state') === st.s && Date.now() - (st.t || 0) < 600000;
  if (okState && t && /^[\w.~+/-]+=*$/.test(t) && t.length < 4096) {
    if (!(h.get('scope') || '').split(' ').includes('https://www.googleapis.com/auth/drive.appdata')) localStorage.setItem('orari-set-oauth-err', 'scope');
    else {
      const sec = Math.min(Math.max(+h.get('expires_in') || 3600, 60), 3600);
      localStorage.setItem('orari-set-token', JSON.stringify({t, exp: Date.now() + sec * 1000}));
      localStorage.setItem('orari-set-oauth-ok', '1');
    }
  } else {
    const e = h.get('error') || 'stato';
    localStorage.setItem('orari-set-oauth-err', st.silent && /interaction_required|login_required|consent_required|account_selection_required/.test(e) ? 'silent' : e);
  }
  const back = typeof st.back === 'string' && /^#\/[A-Za-z0-9_\/-]*$/.test(st.back) ? st.back : '';
  location.replace('./' + back);
})();
