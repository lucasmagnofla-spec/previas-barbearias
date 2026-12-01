(() => {
  const cfg = window.__BARBER_CFG__;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Trigger hero load stagger
  requestAnimationFrame(() => {
    document.body.classList.add('is-loaded');
  });

  // 1. Live opening status + local time
  const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  function fmtHour(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
  }

  function updateLiveStatus() {
    const now = new Date();
    const dayIdx = now.getDay();
    const mins = now.getHours() * 60 + now.getMinutes();
    const today = cfg.schedule[dayIdx];
    let statusText = '';

    if (today && mins >= today.openMin && mins < today.closeMin) {
      statusText = `Aberto agora · fecha às ${fmtHour(today.close)}`;
    } else if (today && mins < today.openMin) {
      statusText = `Abre hoje às ${fmtHour(today.open)}`;
    } else {
      for (let off = 1; off <= 7; off++) {
        const nextIdx = (dayIdx + off) % 7;
        const nextS = cfg.schedule[nextIdx];
        if (nextS) {
          const dayLabel = off === 1 ? 'amanhã' : DAY_NAMES[nextIdx].toLowerCase();
          statusText = `Abre ${dayLabel} às ${fmtHour(nextS.open)}`;
          break;
        }
      }
    }

    const heroStatus = document.getElementById('hero-status');
    if (heroStatus && statusText) heroStatus.textContent = statusText;
    const factStatus = document.getElementById('fact-status');
    if (factStatus && statusText) factStatus.textContent = statusText;
  }
  updateLiveStatus();

  // 2. Mobile drawer
  const menuBtn = document.getElementById('menu-toggle');
  const drawer = document.getElementById('mobile-drawer');
  const closeBtn = document.getElementById('drawer-close');
  function toggleDrawer(open) {
    if (!drawer) return;
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
  }
  if (menuBtn) menuBtn.addEventListener('click', () => toggleDrawer(true));
  if (closeBtn) closeBtn.addEventListener('click', () => toggleDrawer(false));
  if (drawer) {
    drawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => toggleDrawer(false));
    });
  }

  // 3. Scroll choreography (Hero window opening + Rising Triptych + Header + Progress)
  const header = document.getElementById('site-header');
  const progressBar = document.getElementById('scroll-progress');
  const heroWrap = document.getElementById('inicio');
  const heroMedia = document.getElementById('hero-media');
  const heroLeft = document.getElementById('hero-left');
  const heroRight = document.getElementById('hero-right');
  const heroHint = document.getElementById('hero-hint');
  const tripWrap = document.getElementById('ambiente');
  const tripCenter = document.getElementById('trip-center');
  const tripLeft = document.getElementById('trip-left');
  const tripRight = document.getElementById('trip-right');

  let ticking = false;
  function onScrollFrame() {
    ticking = false;
    const scrollY = window.scrollY || window.pageYOffset;
    const vh = window.innerHeight || 900;
    const vw = window.innerWidth || 1440;
    const docMax = Math.max(1, document.documentElement.scrollHeight - vh);

    if (progressBar) {
      progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / docMax))})`;
    }
    if (header) {
      header.classList.toggle('scrolled', scrollY > vh * 0.72);
    }

    if (reduced) return;

    // Hero window-opens-to-the-edges
    if (heroWrap && heroMedia) {
      const rect = heroWrap.getBoundingClientRect();
      const travel = Math.max(1, heroWrap.offsetHeight - vh);
      const rawP = Math.min(1, Math.max(0, -rect.top / travel));
      const openP = Math.min(1, rawP / 0.72);
      const eased = 1 - Math.pow(1 - openP, 2.4);

      const isMobile = vw <= 768;
      const startTop = isMobile ? vh * 0.27 : vh * 0.135;
      const startBot = isMobile ? vh * 0.31 : vh * 0.135;
      const startSide = isMobile ? vw * 0.11 : vw * 0.315;

      const curTop = Math.max(0, startTop * (1 - eased));
      const curBot = Math.max(0, startBot * (1 - eased));
      const curSide = Math.max(0, startSide * (1 - eased));

      heroMedia.style.clipPath = `inset(${curTop.toFixed(1)}px ${curSide.toFixed(1)}px ${curBot.toFixed(1)}px ${curSide.toFixed(1)}px)`;
      heroMedia.style.setProperty('--img-scale', (1.05 - 0.05 * eased).toFixed(4));

      // Fade and lift hero side texts before the window reaches them
      const textFade = Math.min(1, rawP / 0.28);
      const textOpacity = Math.max(0, 1 - textFade * 1.15);
      const textShift = -26 * textFade;
      if (heroLeft) {
        heroLeft.style.opacity = textOpacity.toFixed(3);
        heroLeft.style.transform = `translate3d(0, ${textShift.toFixed(1)}px, 0)`;
      }
      if (heroRight) {
        heroRight.style.opacity = textOpacity.toFixed(3);
        heroRight.style.transform = `translate3d(0, ${textShift.toFixed(1)}px, 0)`;
      }
      if (heroHint) {
        heroHint.style.opacity = Math.max(0, 1 - rawP * 5).toFixed(3);
      }
    }

    // Gallery rising triptych
    if (tripWrap && tripCenter && tripLeft && tripRight) {
      const r = tripWrap.getBoundingClientRect();
      const travel = Math.max(1, tripWrap.offsetHeight - vh);
      const p = Math.min(1, Math.max(0, -r.top / travel));

      const centerY = (1 - p) * 145;
      const centerScale = 0.92 + 0.08 * p;
      const leftY = (1 - p) * 210;
      const rightY = (1 - p) * 240;

      tripCenter.style.transform = `translate3d(0, ${centerY.toFixed(1)}px, 0) scale(${centerScale.toFixed(4)})`;
      tripLeft.style.transform = `translate3d(${(-10 * p).toFixed(1)}px, ${leftY.toFixed(1)}px, 0)`;
      tripRight.style.transform = `translate3d(${(10 * p).toFixed(1)}px, ${rightY.toFixed(1)}px, 0)`;
    }
  }

  function requestScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScrollFrame);
    }
  }
  window.addEventListener('scroll', requestScroll, { passive: true });
  window.addEventListener('resize', requestScroll, { passive: true });
  onScrollFrame();

  // 4. IntersectionObserver for staggered section reveals
  const revealEls = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // 5. Interactive Online Booking Studio (synced with real Google hours + Services table)
  const state = {
    service: 'Combo corte e barba',
    dayLabel: '',
    dayIndex: null,
    slot: '',
  };

  const serviceContainer = document.getElementById('booking-services');
  const dayContainer = document.getElementById('booking-days');
  const slotContainer = document.getElementById('booking-slots');
  const nameInput = document.getElementById('booking-name');
  const submitBtn = document.getElementById('booking-submit');
  const copyLinkBtn = document.getElementById('copy-booking-link');

  function getUpcomingOpenDays() {
    const days = [];
    const now = new Date();
    for (let off = 0; off < 10 && days.length < 4; off++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + off);
      const idx = d.getDay();
      const sched = cfg.schedule[idx];
      if (!sched) continue;
      // If today and less than 60 mins before close, skip today
      if (off === 0 && (now.getHours() * 60 + now.getMinutes() + 60) >= sched.closeMin) continue;
      const dateStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = off === 0 ? `Hoje (${dateStr})` : off === 1 ? `Amanhã (${dateStr})` : `${DAY_SHORT[idx]} (${dateStr})`;
      days.push({ label, dayIndex: idx, sched, isToday: off === 0 });
    }
    return days;
  }

  function buildSlotsForDay(dayObj) {
    const slots = [];
    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();
    const start = dayObj.sched.openMin;
    const end = dayObj.sched.closeMin - 30;
    const step = (end - start) > 480 ? 90 : 60;
    for (let m = start; m <= end && slots.length < 8; m += step) {
      if (dayObj.isToday && m <= curMin + 30) continue;
      const hh = String(Math.floor(m / 60)).padStart(2, '0');
      const mm = String(m % 60).padStart(2, '0');
      slots.push(`${hh}:${mm}`);
    }
    if (!slots.length) {
      const hh = String(Math.floor(start / 60)).padStart(2, '0');
      slots.push(`${hh}:00`);
    }
    return slots;
  }

  function renderSlots(dayObj) {
    if (!slotContainer) return;
    const slots = buildSlotsForDay(dayObj);
    state.slot = slots[0];
    slotContainer.innerHTML = '';
    slots.forEach((sl, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice-chip tabular' + (i === 0 ? ' active' : '');
      b.textContent = sl;
      b.addEventListener('click', () => {
        state.slot = sl;
        slotContainer.querySelectorAll('.choice-chip').forEach((c) => c.classList.remove('active'));
        b.classList.add('active');
      });
      slotContainer.appendChild(b);
    });
  }

  const openDays = getUpcomingOpenDays();
  if (dayContainer && openDays.length) {
    openDays.forEach((d, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice-chip tabular' + (i === 0 ? ' active' : '');
      b.textContent = d.label;
      b.addEventListener('click', () => {
        state.dayLabel = d.label;
        state.dayIndex = d.dayIndex;
        dayContainer.querySelectorAll('.choice-chip').forEach((c) => c.classList.remove('active'));
        b.classList.add('active');
        renderSlots(d);
      });
      dayContainer.appendChild(b);
    });
    state.dayLabel = openDays[0].label;
    state.dayIndex = openDays[0].dayIndex;
    renderSlots(openDays[0]);
  }

  function selectServiceChip(serviceName) {
    state.service = serviceName;
    if (!serviceContainer) return;
    let matched = false;
    serviceContainer.querySelectorAll('.choice-chip').forEach((c) => {
      const isMatch = c.dataset.service === serviceName;
      c.classList.toggle('active', isMatch);
      if (isMatch) matched = true;
    });
    if (!matched) {
      // Map extended services from table to primary chips visually while keeping exact service name
      const first = serviceContainer.querySelector('.choice-chip');
      if (first) first.classList.add('active');
    }
  }

  if (serviceContainer) {
    serviceContainer.querySelectorAll('.choice-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        selectServiceChip(chip.dataset.service);
      });
    });
  }

  // Wire service table rows to select service and scroll smoothly to #agendar
  document.querySelectorAll('[data-pick-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = btn.getAttribute('data-pick-service');
      state.service = picked;
      if (serviceContainer) {
        serviceContainer.querySelectorAll('.choice-chip').forEach((c) => {
          const m = picked.toLowerCase().includes(c.dataset.service.toLowerCase().split(' ')[0]);
          c.classList.toggle('active', m);
        });
      }
      const target = document.getElementById('agendar');
      if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });
  });

  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      const clientName = nameInput && nameInput.value.trim() ? `Meu nome é ${nameInput.value.trim()}. ` : '';
      const text = `Olá! ${clientName}Gostaria de agendar *${state.service}* na ${cfg.name} para *${state.dayLabel}* às *${state.slot}*. Esse horário está disponível?`;
      const url = `https://wa.me/55${cfg.phoneClean}?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  }

  if (copyLinkBtn) {
    copyLinkBtn.addEventListener('click', async () => {
      const link = window.location.href.split('#')[0] + '#agendar';
      try {
        await navigator.clipboard.writeText(link);
        copyLinkBtn.textContent = 'Link copiado';
        setTimeout(() => { copyLinkBtn.textContent = 'Copiar link de agendamento'; }, 2200);
      } catch {
        copyLinkBtn.textContent = 'Use a barra de endereço';
      }
    });
  }
})();
