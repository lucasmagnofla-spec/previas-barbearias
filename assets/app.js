(() => {
  const cfg = window.__BARBER_CFG__;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // 1. Live open/closed status from real Google Maps hours
  const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const fmtH = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
  };

  function updateStatus() {
    const now = new Date();
    const d = now.getDay();
    const mins = now.getHours() * 60 + now.getMinutes();
    const today = cfg.schedule[d];
    let text = 'Horário marcado pelo WhatsApp';
    if (today && mins >= today.openMin && mins < today.closeMin) {
      text = `Aberto agora · fecha às ${fmtH(today.close)}`;
    } else if (today && mins < today.openMin) {
      text = `Abre hoje às ${fmtH(today.open)}`;
    } else {
      for (let off = 1; off <= 7; off++) {
        const nxt = (d + off) % 7;
        const s = cfg.schedule[nxt];
        if (s) {
          text = `Abre ${off === 1 ? 'amanhã' : DAY_NAMES[nxt].toLowerCase()} às ${fmtH(s.open)}`;
          break;
        }
      }
    }
    const el = document.getElementById('live-status');
    if (el) el.textContent = text;
    const tLive = document.getElementById('ticket-live');
    if (tLive) tLive.textContent = today && mins >= today.openMin && mins < today.closeMin ? 'Aberto agora' : 'Agenda online';
  }
  updateStatus();

  // 2. Nav solid + Floating WhatsApp + Scroll Progress
  const nav = document.getElementById('nav');
  const waFloat = document.getElementById('waFloat');
  const prog = document.getElementById('scrollProgress');
  function updateChrome() {
    const y = window.scrollY || window.pageYOffset;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (prog) prog.style.transform = `scaleX(${Math.min(1, Math.max(0, y / max))})`;
    if (nav) nav.classList.toggle('solid', y > 40);
    if (waFloat) waFloat.classList.toggle('show', y > window.innerHeight * 0.55);
  }
  window.addEventListener('scroll', updateChrome, { passive: true });
  updateChrome();

  // 3. Sliding Pill Tabs (Pizzareira pattern)
  const tabs = [...document.querySelectorAll('.tab-btn')];
  const pill = document.getElementById('tabPill');
  const panels = [...document.querySelectorAll('.menu-grid')];
  function movePill(btn) {
    if (!pill || !btn) return;
    pill.style.width = btn.offsetWidth + 'px';
    pill.style.transform = `translateX(${btn.offsetLeft - 5}px)`;
  }
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabs.forEach((o) => o.setAttribute('aria-selected', o === btn ? 'true' : 'false'));
      const targetId = btn.getAttribute('aria-controls');
      panels.forEach((p) => { p.hidden = p.id !== targetId; });
      movePill(btn);
      if (window.gsap) {
        const activePanel = document.getElementById(targetId);
        if (activePanel) {
          gsap.fromTo(activePanel.querySelectorAll('.menu-item'),
            { opacity: 0, y: 18 },
            { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out' }
          );
        }
      }
    });
  });
  requestAnimationFrame(() => movePill(tabs[0]));
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const active = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
      movePill(active);
    });
  }
  window.addEventListener('load', () => {
    const active = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    movePill(active);
  });
  window.addEventListener('resize', () => {
    const active = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    movePill(active);
  });

  // 4. Live Interactive Booking Studio + Dynamic Boarding Ticket
  const state = {
    service: 'Combo Corte + Barba',
    price: 'R$ 100',
    dayLabel: '',
    slot: '',
    name: '',
  };
  const serviceWrap = document.getElementById('pick-services');
  const dayWrap = document.getElementById('pick-days');
  const slotWrap = document.getElementById('pick-slots');
  const nameInput = document.getElementById('pick-name');
  const tService = document.getElementById('t-service');
  const tDay = document.getElementById('t-day');
  const tSlot = document.getElementById('t-slot');
  const tPrice = document.getElementById('t-price');
  const submitBtn = document.getElementById('booking-submit');
  const copyBtn = document.getElementById('copy-booking-link');

  function syncTicket() {
    if (tService) tService.textContent = state.service;
    if (tDay) tDay.textContent = state.dayLabel || 'A definir';
    if (tSlot) tSlot.textContent = state.slot || 'A definir';
    if (tPrice) tPrice.textContent = state.price;
  }

  function getOpenDays() {
    const out = [];
    const now = new Date();
    for (let off = 0; off < 10 && out.length < 4; off++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off);
      const idx = dt.getDay();
      const s = cfg.schedule[idx];
      if (!s) continue;
      if (off === 0 && (now.getHours() * 60 + now.getMinutes() + 60) >= s.closeMin) continue;
      const dStr = `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = off === 0 ? `Hoje (${dStr})` : off === 1 ? `Amanhã (${dStr})` : `${DAY_SHORT[idx]} (${dStr})`;
      out.push({ label, sched: s, isToday: off === 0 });
    }
    return out;
  }

  function buildSlots(dayObj) {
    const slots = [];
    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();
    const start = dayObj.sched.openMin;
    const end = dayObj.sched.closeMin - 30;
    const step = (end - start) > 480 ? 90 : 60;
    for (let m = start; m <= end && slots.length < 8; m += step) {
      if (dayObj.isToday && m <= curMin + 30) continue;
      slots.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    }
    if (!slots.length) slots.push(`${String(Math.floor(start / 60)).padStart(2, '0')}:00`);
    return slots;
  }

  const bookedKey = `barber_booked_${cfg.phoneClean}`;
  let bookedSlots = new Set();
  try {
    bookedSlots = new Set(JSON.parse(localStorage.getItem(bookedKey) || '[]'));
  } catch {}
  const saveBooked = () => {
    try { localStorage.setItem(bookedKey, JSON.stringify([...bookedSlots])); } catch {}
  };
  let currentDayObj = null;

  function renderSlots(dayObj) {
    if (!slotWrap) return;
    currentDayObj = dayObj;
    const slots = buildSlots(dayObj);
    slotWrap.innerHTML = '';
    let firstAvail = null;
    slots.forEach((sl) => {
      const slotId = `${dayObj.label}|${sl}`;
      const isBooked = bookedSlots.has(slotId);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick-chip tabular' + (isBooked ? ' booked' : '');
      b.textContent = isBooked ? `${sl} (Ocup.)` : sl;
      b.disabled = isBooked;
      if (!isBooked && !firstAvail) {
        firstAvail = { el: b, sl };
      }
      b.addEventListener('click', () => {
        if (b.disabled) return;
        state.slot = sl;
        slotWrap.querySelectorAll('.pick-chip').forEach((c) => c.classList.remove('active'));
        b.classList.add('active');
        syncTicket();
      });
      slotWrap.appendChild(b);
    });
    if (firstAvail) {
      firstAvail.el.classList.add('active');
      state.slot = firstAvail.sl;
    } else {
      state.slot = 'Sem horário livre';
    }
    syncTicket();
  }

  const openDays = getOpenDays();
  if (dayWrap && openDays.length) {
    openDays.forEach((d, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick-chip tabular' + (i === 0 ? ' active' : '');
      b.textContent = d.label;
      b.addEventListener('click', () => {
        state.dayLabel = d.label;
        dayWrap.querySelectorAll('.pick-chip').forEach((c) => c.classList.remove('active'));
        b.classList.add('active');
        renderSlots(d);
      });
      dayWrap.appendChild(b);
    });
    state.dayLabel = openDays[0].label;
    renderSlots(openDays[0]);
  }

  function pickService(name, price) {
    state.service = name;
    if (price) state.price = price;
    if (serviceWrap) {
      let matched = false;
      serviceWrap.querySelectorAll('.pick-chip').forEach((c) => {
        const isM = c.dataset.service === name;
        c.classList.toggle('active', isM);
        if (isM) matched = true;
      });
      if (!matched) {
        serviceWrap.querySelectorAll('.pick-chip').forEach((c) => {
          const isM = name.toLowerCase().includes(c.dataset.service.toLowerCase().split(' ')[0]);
          c.classList.toggle('active', isM);
        });
      }
    }
    syncTicket();
  }

  if (serviceWrap) {
    serviceWrap.querySelectorAll('.pick-chip').forEach((c) => {
      c.addEventListener('click', () => pickService(c.dataset.service, c.dataset.price));
    });
  }

  let lenisInstance = null;
  function scrollToTarget(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    if (lenisInstance) lenisInstance.scrollTo(el, { offset: -64, duration: 1.35 });
    else el.scrollIntoView({ behavior: 'smooth' });
  }

  document.querySelectorAll('[data-pick-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pickService(btn.dataset.pickService, btn.dataset.pickPrice || 'Sob consulta');
      scrollToTarget('#agendar');
    });
  });

  const bookingFeedback = document.getElementById('booking-feedback');
  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      if (!state.slot || state.slot === 'Sem horário livre') return;
      const chosenSlot = state.slot;
      const chosenDay = state.dayLabel;
      const nm = nameInput && nameInput.value.trim() ? `Meu nome é ${nameInput.value.trim()}. ` : '';
      const msg = `Olá, ${cfg.brandFull}! ${nm}Quero agendar *${state.service}* para *${chosenDay}* às *${chosenSlot}*. Pode confirmar minha reserva?`;
      window.open(`https://wa.me/55${cfg.phoneClean}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');

      // Demonstrate automatic slot blocking in real time
      bookedSlots.add(`${chosenDay}|${chosenSlot}`);
      saveBooked();
      if (currentDayObj) renderSlots(currentDayObj);
      if (bookingFeedback) {
        bookingFeedback.innerHTML = `<strong>Horário ${chosenSlot} (${chosenDay}) bloqueado automaticamente!</strong>Assim que o barbeiro confirmar no WhatsApp, ninguém mais consegue reservar esse mesmo horário no site. <button type="button" class="copy-btn" id="reset-demo-slots" style="margin-left:4px">Liberar teste</button>`;
        bookingFeedback.classList.add('show');
        const rst = document.getElementById('reset-demo-slots');
        if (rst) {
          rst.addEventListener('click', () => {
            bookedSlots.clear();
            saveBooked();
            if (currentDayObj) renderSlots(currentDayObj);
            bookingFeedback.classList.remove('show');
          });
        }
      }
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const url = window.location.href.split('#')[0] + '#agendar';
      try {
        await navigator.clipboard.writeText(url);
        copyBtn.textContent = 'Link copiado!';
        setTimeout(() => { copyBtn.textContent = 'Copiar link de agendamento'; }, 2200);
      } catch {
        prompt('Copie o link:', url);
      }
    });
  }

  syncTicket();

  // ================= GSAP + SCROLLTRIGGER + LENIS CHOREOGRAPHY =================
  // Follows Magno Scale decision: site stays alive and responsive even if Windows has OS animations toggled off.
  if (!window.gsap || !window.ScrollTrigger) {
    document.querySelectorAll('.reveal').forEach((e) => { e.style.opacity = 1; e.style.transform = 'none'; });
    document.querySelectorAll('.manifesto-word').forEach((w) => { w.style.opacity = 1; });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  // Smooth scroll with Lenis synced to ScrollTrigger
  if (window.Lenis) {
    lenisInstance = new Lenis({ lerp: 0.095, smoothWheel: true });
    lenisInstance.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenisInstance.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id && id.length > 1 && document.querySelector(id)) {
        e.preventDefault();
        scrollToTarget(id);
      }
    });
  });

  // A. HERO CINEMATIC ENTRANCE TIMELINE
  const heroTl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  heroTl
    .from('.nav-inner', { y: -22, opacity: 0, duration: 0.75 })
    .from('.hero-title .line > span', { yPercent: 115, rotation: 2.5, duration: 1.05, stagger: 0.11 }, 0.12)
    .from('[data-hero-in]', { y: 26, opacity: 0, duration: 0.85, stagger: 0.09 }, 0.35)
    .from('.hero-card', { scale: 0.88, y: 40, opacity: 0, duration: 1.15, ease: 'power3.out' }, 0.22)
    .from('.barber-stamp', { scale: 0, rotation: -120, duration: 0.95, ease: 'back.out(1.7)' }, 0.65);

  // Continuous barber stamp rotation
  gsap.to('.barber-stamp svg.ring-txt', { rotation: 360, duration: 22, ease: 'none', repeat: -1 });

  // Interactive 3D tilt + mouse parallax on Hero Card
  const heroCard = document.getElementById('heroCard');
  if (finePointer && heroCard) {
    const qRx = gsap.quickTo(heroCard, 'rotationX', { duration: 0.7, ease: 'power3.out' });
    const qRy = gsap.quickTo(heroCard, 'rotationY', { duration: 0.7, ease: 'power3.out' });
    const qAx = gsap.quickTo('.hero-aura', 'x', { duration: 1.4, ease: 'power2.out' });
    const qAy = gsap.quickTo('.hero-aura', 'y', { duration: 1.4, ease: 'power2.out' });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      qRy(nx * 10);
      qRx(-ny * 8);
      qAx(nx * 45);
      qAy(ny * 35);
    }, { passive: true });
  }

  // Hero scroll-out parallax (card rises, watermark glides horizontally)
  gsap.to('.hero-card img', {
    yPercent: 14,
    scale: 1.16,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
  gsap.to('.hero-watermark', {
    xPercent: -18,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });

  // B. KINETIC MARQUEE (infinite loop + scroll-velocity acceleration)
  const mqTrack = document.getElementById('marqueeTrack');
  if (mqTrack) {
    const mqTween = gsap.to(mqTrack, { xPercent: -50, duration: 24, ease: 'none', repeat: -1 });
    ScrollTrigger.create({
      trigger: 'body',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        const boost = 1 + Math.min(3.5, Math.abs(self.getVelocity()) / 900);
        gsap.to(mqTween, { timeScale: self.direction === -1 ? -boost : boost, duration: 0.25, overwrite: true });
      },
    });
  }

  // C. DIAGONAL RAZOR-SLICE TRANSITION (Magno Scale [data-sheet] pattern)
  document.querySelectorAll('[data-sheet]').forEach((el) => {
    gsap.fromTo(
      el,
      { clipPath: 'polygon(0% 14vh, 100% 0%, 100% 100%, 0% 100%)' },
      {
        clipPath: 'polygon(0% 0vh, 100% 0%, 100% 100%, 0% 100%)',
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 25%', scrub: true },
      }
    );
  });

  // D. SCROLL-ILLUMINATED MANIFESTO (words light up as you scroll)
  const words = document.querySelectorAll('.manifesto-word');
  if (words.length) {
    gsap.to(words, {
      opacity: 1,
      stagger: 0.08,
      ease: 'none',
      scrollTrigger: {
        trigger: '.manifesto-text',
        start: 'top 82%',
        end: 'bottom 42%',
        scrub: 0.5,
      },
    });
  }

  // Story photo parallax + live count-up metrics
  gsap.fromTo('.story-photo-frame img',
    { yPercent: -12 },
    { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.story-photo-frame', start: 'top bottom', end: 'bottom top', scrub: true } }
  );

  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = el.dataset.decimals ? parseInt(el.dataset.decimals, 10) : 0;
    const suffix = el.dataset.suffix || '';
    const obj = { val: 0 };
    ScrollTrigger.create({
      trigger: el,
      start: 'top 88%',
      once: true,
      onEnter: () => {
        gsap.to(obj, {
          val: target,
          duration: 1.5,
          ease: 'power3.out',
          onUpdate: () => {
            el.textContent = obj.val.toFixed(decimals).replace('.', ',') + suffix;
          },
        });
      },
    });
  });

  // E. CUBERTO STICKY STACKING CARDS (ported directly from Magno Scale stack.ts!)
  const stackEl = document.getElementById('cubertoStack');
  if (stackEl) {
    const cards = [...stackEl.querySelectorAll('[data-card]')];
    const naturalTop = (i) => {
      let off = stackEl.getBoundingClientRect().top + window.scrollY;
      for (let k = 0; k < i; k++) off += cards[k].offsetHeight + 32;
      return off;
    };
    const stickTop = (i) => parseFloat(getComputedStyle(cards[i]).top) || 82;
    const stuckAt = (i) => naturalTop(i) - stickTop(i);

    cards.forEach((card, i) => {
      const next = cards[i + 1];
      if (!next) return;
      const inner = card.querySelector('[data-card-in]');
      const veil = card.querySelector('[data-veil]');
      const st = {
        start: () => naturalTop(i + 1) - window.innerHeight,
        end: () => stuckAt(i + 1),
        scrub: true,
        invalidateOnRefresh: true,
      };
      gsap.fromTo(inner, { scale: 1 }, { scale: 0.91, ease: 'none', scrollTrigger: st });
      gsap.fromTo(veil, { opacity: 0 }, { opacity: 0.56, ease: 'power1.in', scrollTrigger: { ...st } });
    });
  }

  // F. SECTION & CARD REVEALS
  ScrollTrigger.batch('.reveal', {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.85, stagger: 0.08, ease: 'power3.out' }),
  });

  // G. GIANT FOOTER WORDMARK RISE ON SCROLL
  gsap.from('.footer-giant span', {
    yPercent: 105,
    duration: 1.1,
    ease: 'expo.out',
    scrollTrigger: { trigger: '.site-footer', start: 'top 85%', once: true },
  });

  // H. CUSTOM ALIVE CURSOR + MAGNETIC BUTTONS (Magno Scale / Cuberto pattern)
  if (finePointer) {
    document.documentElement.classList.add('has-cursor');
    const dot = document.createElement('div');
    dot.className = 'cur-dot';
    const tag = document.createElement('div');
    tag.className = 'cur-tag';
    document.body.append(dot, tag);

    const m = { x: -300, y: -300, seen: false, down: false };
    const s = { x: -300, y: -300, d: 0.45, l: 0 };
    let mode = 'idle';

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      m.x = e.clientX; m.y = e.clientY;
      if (!m.seen) { m.seen = true; s.x = m.x; s.y = m.y; }
      document.documentElement.classList.add('cursor-on');
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => document.documentElement.classList.remove('cursor-on'));
    window.addEventListener('pointerdown', () => { m.down = true; });
    window.addEventListener('pointerup', () => { m.down = false; });

    document.addEventListener('pointerover', (e) => {
      const t = e.target;
      const lab = t && t.closest ? t.closest('[data-cursor]') : null;
      const el = t && t.closest ? t.closest('a, button, input, .pick-chip, .menu-item') : null;
      if (lab) {
        mode = 'label';
        tag.textContent = lab.getAttribute('data-cursor') || 'VER';
      } else if (el) {
        mode = 'link';
      } else {
        mode = 'idle';
      }
    }, { passive: true });

    gsap.ticker.add(() => {
      if (!m.seen) return;
      s.x += (m.x - s.x) * 0.32;
      s.y += (m.y - s.y) * 0.32;
      const goalD = mode === 'label' ? 0 : mode === 'link' ? 1.15 : 0.45;
      s.d += ((goalD * (m.down ? 0.8 : 1)) - s.d) * 0.22;
      s.l += ((mode === 'label' ? (m.down ? 0.92 : 1) : 0) - s.l) * 0.24;
      dot.style.transform = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0) translate(-50%,-50%) scale(${s.d.toFixed(3)})`;
      tag.style.transform = `translate3d(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px,0) translate(-50%,-50%) scale(${Math.max(s.l, 0.001).toFixed(3)})`;
      tag.style.opacity = Math.min(1, s.l * 1.5).toFixed(2);
    });

    // Magnetic buttons
    document.querySelectorAll('[data-magnet]').forEach((b) => {
      const bx = gsap.quickTo(b, 'x', { duration: 0.48, ease: 'elastic.out(1, 0.45)' });
      const by = gsap.quickTo(b, 'y', { duration: 0.48, ease: 'elastic.out(1, 0.45)' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        bx((e.clientX - (r.left + r.width / 2)) * 0.24);
        by((e.clientY - (r.top + r.height / 2)) * 0.30);
      });
      b.addEventListener('pointerleave', () => { bx(0); by(0); });
    });
  }

  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
