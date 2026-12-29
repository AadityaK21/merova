// Same enquiry endpoint and fields as before. The access key is public by design (web3forms.com).
const KEY = '37772fc7-8593-4118-9602-67d28a2ed094', EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function initForm(form, { onSent, sound, ok = "Got it. I'll write back to you by email.", fail = "That didn't go through. Please email hello@merova.app instead." } = {}) {
  if (!form) return; const status = form.querySelector('[role=status]'), btn = form.querySelector('[type=submit]'), idle = status.dataset.idle || ''; const show = (s, t) => { status.dataset.state = s; status.textContent = t; };
  // the idea gets as much room as it needs, up to a point
  const idea = form.querySelector('textarea'), grow = () => { if (!idea) return; idea.style.height = 'auto'; idea.style.height = `${idea.scrollHeight}px`; }; idea?.addEventListener('input', grow); form.addEventListener('reset', () => setTimeout(grow)); if (idea?.value) grow();
  form.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); show('', idle); } });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    for (const f of form.querySelectorAll('[required]')) { const v = f.value.trim(), bad = !v || (f.type === 'email' && !EMAIL.test(v)); if (!bad) continue; f.setAttribute('aria-invalid', 'true'); f.focus(); const n = (f.labels?.[0]?.textContent || 'this').trim().toLowerCase().replace(/ is$/, ''); show('error', f.type === 'email' && v ? "That email address doesn't look right." : `Please add ${n}.`); return; }
    const data = new FormData(form); data.append('access_key', KEY); if (form.dataset.form === 'waitlist') { const p = data.getAll('interest'); if (!p.length) { show('error', 'Pick at least one launch to hear about.'); return; } data.delete('interest'); data.append('interest', p.join(', ')); }
    btn.disabled = true; show('', 'Sending…');
    try { const r = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: data }), b = await r.json(); if (!r.ok || !b.success) throw 0; form.reset(); show('ok', ok); sound?.play('pop', 0, 1); onSent?.(); } catch { show('error', fail); } finally { btn.disabled = false; }
  });
}
