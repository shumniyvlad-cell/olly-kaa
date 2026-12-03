(() => {
  /* ---------- движение: ?motion=1 включает на маках с «Уменьшить движение» ---------- */
  const q = new URLSearchParams(location.search);
  try { if (q.has('motion')) localStorage.setItem('motion', q.get('motion')); } catch (e) {}
  let forced = null; try { forced = localStorage.getItem('motion'); } catch (e) {}
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = forced === '1' ? true : forced === '0' ? false : !reduce;
  document.documentElement.classList.add(motion ? 'motion' : 'no-motion');

  /* ---------- мягкое появление блоков ---------- */
  const rv = document.querySelectorAll('.head, .asks li, .why li, .days li, .after, .host, .mama-in, .faq');
  if (motion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(el => { el.classList.add('rv'); io.observe(el); });
  }

  /* ---------- видео из зала ---------- */
  const hv = document.getElementById('hallVideo'), hs = document.getElementById('hallSnd'), hp = document.getElementById('hallPlay');
  if (hv) {
    let user = false; // человек сам нажал «Смотреть» — тогда играем и без «движения»
    const sync = () => { hp.hidden = !hv.paused; hs.hidden = hv.paused; hs.textContent = hv.muted ? 'Включить звук' : 'Выключить звук'; hs.setAttribute('aria-pressed', String(!hv.muted)); };
    ['play', 'pause', 'volumechange'].forEach(t => hv.addEventListener(t, sync));
    new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { if (motion || user) hv.play().catch(() => {}); } else hv.pause();
    }), { threshold: .4 }).observe(hv);
    hp.addEventListener('click', () => { user = true; hv.muted = false; hv.currentTime = 0; hv.play().catch(() => {}); });
    hv.addEventListener('click', () => { if (hv.paused) { user = true; hv.play().catch(() => {}); } else hv.pause(); });
    hs.addEventListener('click', () => { hv.muted = !hv.muted; if (!hv.muted) { user = true; hv.play().catch(() => {}); } });
    sync();
  }

  /* ---------- нижняя кнопка на телефоне: прячется у формы и в конце ---------- */
  const dock = document.getElementById('dock'), zapis = document.getElementById('zapis'), hero = document.querySelector('.hero');
  const inView = el => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; };
  let ticking = false;
  const dockPaint = () => {
    const past = scrollY > hero.offsetHeight * .8;
    const end = scrollY + innerHeight > document.documentElement.scrollHeight - 300;
    dock.classList.toggle('show', past && !inView(zapis) && !end);
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(dockPaint); } }, { passive: true });
  dockPaint();

  /* ---------- запись и оплата ---------- */
  const zf = document.getElementById('zform');
  if (zf) {
    const API = location.hostname.endsWith('github.io') ? 'https://ollykaa.ru' : '';
    const rub = v => Number(v).toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₽';
    fetch(API + '/api/info').then(r => r.ok ? r.json() : null).then(d => {
      if (!d) return;
      if (d.prices) {
        [['ottepel', 'pOttepel'], ['vip', 'pVip'], ['dvoe', 'pDvoe']].forEach(([k, id]) => { if (d.prices[k]) document.getElementById(id).textContent = rub(d.prices[k]); });
        if (d.prices.ottepel) document.getElementById('pNow').textContent = rub(d.prices.ottepel);
      }
      if (d.seats_left && +d.seats_left > 0) document.getElementById('seatsNote').textContent = `Сейчас действует первая цена, по ней осталось мест: ${d.seats_left}. Дальше цена растёт.`;
    }).catch(() => {});
    const pick = t => { const r = t && zf.querySelector(`input[name=tariff][value="${CSS.escape(t)}"]`); if (!r) return; if (t === 'dvoe') document.getElementById('optDvoe').hidden = false; r.checked = true; };
    document.querySelectorAll('[data-tariff]').forEach(a => a.addEventListener('click', () => pick(a.dataset.tariff)));
    pick(q.get('t')); // ссылки из бота: ?t=vip, ?t=dvoe
    const src = (() => { try { return q.get('src') || sessionStorage.getItem('src') || ''; } catch (e) { return ''; } })();
    try { if (src) sessionStorage.setItem('src', src); } catch (e) {}
    const msg = document.getElementById('zMsg'), btn = document.getElementById('zSubmit');
    const setErr = (id, inp, t) => { document.getElementById(id).textContent = t || ''; if (inp) inp.setAttribute('aria-invalid', t ? 'true' : 'false'); };
    zf.addEventListener('submit', async e => {
      e.preventDefault(); msg.textContent = '';
      const name = zf.name.value.trim(), phone = zf.phone.value.trim(), nick = zf.nick.value.trim(), promo = zf.promo.value.trim();
      const tariff = (zf.querySelector('input[name=tariff]:checked') || {}).value;
      const agree = document.getElementById('fAgree');
      const errs = [];
      setErr('eName', zf.name, name.length < 2 ? 'Напиши, как к тебе обращаться' : ''); if (name.length < 2) errs.push(zf.name);
      const ok = phone.replace(/\D/g, '').length >= 10;
      setErr('ePhone', zf.phone, ok ? '' : 'Нужен телефон, чтобы я могла связаться'); if (!ok) errs.push(zf.phone);
      setErr('eAgree', agree, agree.checked ? '' : 'Без согласия я не смогу записать тебя'); if (!agree.checked) errs.push(agree);
      if (errs.length) { errs[0].focus(); return; }
      btn.disabled = true; const t0 = btn.innerHTML; btn.textContent = 'Открываю оплату…';
      try {
        const r = await fetch(API + '/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tariff, name, phone, nick, src, promo }) });
        const d = await r.json().catch(() => ({}));
        if (r.ok && d.url) { location.href = d.url; return; }
        if (d.errors) { if (d.errors.name) setErr('eName', zf.name, d.errors.name); if (d.errors.phone) setErr('ePhone', zf.phone, d.errors.phone); }
        msg.textContent = d.error ? 'Оплата временно недоступна. Напиши мне в Telegram, я пришлю ссылку сама.' : 'Проверь поля выше.';
      } catch (err) {
        msg.textContent = 'Не получилось открыть оплату. Проверь интернет и нажми ещё раз.';
      }
      btn.disabled = false; btn.innerHTML = t0;
    });
  }
})();
