// Behaviour for the sections below the scroll journey: enquiry form, export timeline, card tilt.
(function () {
  'use strict';
  const WHATSAPP_NUMBER = '919898977266';
  const EMAIL = 'contact@balarcorporation.com';
  const FORM_ID = '2399c73cbaece389689613132b7687ac'; // FormSubmit endpoint, same as the live site
  // the local demo never sends a real enquiry
  const DEMO = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';
  const $ = (id) => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  $('yr').textContent = new Date().getFullYear();

  const form = $('enquiry');
  let via = 'whatsapp';
  form.querySelectorAll('button[data-via]').forEach((b) => b.addEventListener('click', () => { via = b.dataset.via; }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (id) => $(id).value.trim();
    const kind = $('f-grade') ? 'f-grade' : 'f-product', label = $('f-grade') ? 'Grade' : 'Product';
    const text = `Enquiry from balarcorporation website\nName: ${v('f-name')}\nCompany: ${v('f-company')}\nEmail: ${v('f-email')}\nCountry: ${v('f-country')}\n${label}: ${v(kind)}\nQuantity: ${v('f-qty')}\nMessage: ${v('f-msg')}`;
    const st = $('f-status');
    const say = (m) => { st.hidden = false; st.textContent = m; };
    if (via === 'whatsapp') { window.open('https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(text), '_blank', 'noopener'); return; }
    if (via === 'copy') {
      const full = 'To: ' + EMAIL + '\n\n' + text;
      const done = (ok) => {
        say(ok ? 'Enquiry copied. Paste it into an email to ' + EMAIL + '.' : 'Could not copy automatically. Please select the text and email it to ' + EMAIL + '.');
        if (!ok) { const ta = document.createElement('textarea'); ta.readOnly = true; ta.rows = 8; ta.value = full; st.appendChild(ta); ta.focus(); ta.select(); }
      };
      const fallback = () => { const t = document.createElement('textarea'); t.value = full; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { ok = false; } t.remove(); done(ok); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(full).then(() => done(true), fallback); else fallback();
      return;
    }
    if ($('f-hp').value) return;
    if (DEMO) { say('Demo only: nothing was sent. On the live website this enquiry goes to ' + EMAIL + '.'); return; }
    const mailto = () => { location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Website enquiry – ' + v('f-company')) + '&body=' + encodeURIComponent(text); };
    say('Sending your enquiry…');
    const payload = { name: v('f-name'), company: v('f-company'), email: v('f-email'), country: v('f-country'), [label.toLowerCase()]: v(kind), quantity: v('f-qty'), message: v('f-msg'),
      _subject: 'Website enquiry: ' + v(kind) + ' – ' + v('f-company') + ' (' + v('f-country') + ')', _replyto: v('f-email'), _template: 'table', _captcha: 'false' };
    fetch('https://formsubmit.co/ajax/' + FORM_ID, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then((j) => { if (j && (j.success === true || j.success === 'true')) { say('Thank you. Your enquiry has been sent. We reply within one working day.'); form.reset(); } else throw new Error('not sent'); })
      .catch(() => { say('Could not send automatically. Opening your email app instead.'); setTimeout(mailto, 600); });
  });

  // export steps: the red line fills as you scroll
  const list = document.querySelector('.exsteps');
  const items = [...list.querySelectorAll('li')];
  function fill() {
    const r = list.getBoundingClientRect();
    const f = reduce ? 1 : Math.max(0, Math.min(1, (innerHeight * 0.78 - r.top) / (r.height * 0.9)));
    list.style.setProperty('--f', f.toFixed(3));
    items.forEach((li, i) => li.classList.toggle('on', f >= i / items.length + 0.04));
  }
  addEventListener('scroll', fill, { passive: true });
  addEventListener('resize', fill);
  fill();

  // grade cards lean towards the pointer
  if (matchMedia('(pointer:fine)').matches && !reduce) {
    document.querySelectorAll('.gr').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 7 + 'deg');
        card.style.setProperty('--rx', (0.5 - (e.clientY - r.top) / r.height) * 7 + 'deg');
        card.style.transitionDelay = '0s';
      });
      card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
    });
  }
})();
