const API_BASE = 'https://panel.partilot.es/api';

// Header scroll state
const header = document.getElementById('site-header');
if (header) {
  const syncHeader = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', syncHeader, { passive: true });
  syncHeader();
}

// Progressive-enhancement fallback for browsers without CSS scroll-driven animations
const supportsScrollTimeline =
  typeof CSS !== 'undefined' &&
  CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!supportsScrollTimeline && !prefersReducedMotion) {
  const revealTargets = document.querySelectorAll('.reveal-on-scroll');
  revealTargets.forEach((el) => el.classList.add('reveal-fallback'));

  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealTargets.forEach((el) => revealObserver.observe(el));

  const parallaxSections = Array.from(document.querySelectorAll('.parallax-section')).map((section) => ({
    section,
    layer: section.querySelector('.parallax-layer'),
  })).filter((item) => item.layer);

  const updateParallax = () => {
    const vh = window.innerHeight;
    for (const { section, layer } of parallaxSections) {
      const rect = section.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > vh) continue;
      const progress = (vh - rect.top) / (vh + rect.height);
      const offset = (progress - 0.5) * 70;
      layer.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0) scale(1.08)`;
    }
  };

  window.addEventListener('scroll', updateParallax, { passive: true });
  updateParallax();
}

// Mobile navigation drawer
const mobileNavToggle = document.getElementById('mobile-nav-toggle');
const mobileNavMenu = document.getElementById('mobile-nav-menu');
if (mobileNavToggle && mobileNavMenu) {
  const closeMobileNav = () => {
    mobileNavMenu.hidden = true;
    mobileNavToggle.setAttribute('aria-expanded', 'false');
    mobileNavToggle.textContent = '☰';
  };
  mobileNavToggle.addEventListener('click', () => {
    const willOpen = mobileNavMenu.hidden;
    mobileNavMenu.hidden = !willOpen;
    mobileNavToggle.setAttribute('aria-expanded', String(willOpen));
    mobileNavToggle.textContent = willOpen ? '✕' : '☰';
  });
  mobileNavMenu.querySelectorAll('a, button').forEach((item) => {
    item.addEventListener('click', closeMobileNav);
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 960) closeMobileNav();
  });
}

// Native dialog helpers & closedby="any" Safari fallback
const appDialog = document.getElementById('app-dialog');
document.querySelectorAll('[data-open-dialog="app-dialog"]').forEach((btn) => {
  btn.addEventListener('click', () => appDialog?.showModal());
});

if (appDialog && !('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  appDialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e, appDialog);
  });
  appDialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e, appDialog)) appDialog.close();
  });
}

// Public Participation Checker
const IS_LOCAL_HOST = (() => {
  const h = window.location.hostname;
  return (
    ['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]'].includes(h) ||
    h.startsWith('192.168.') ||
    h.startsWith('10.') ||
    h.endsWith('.local') ||
    window.location.port === '8090'
  );
})();

const checkerForm = document.getElementById('checker-form');
const checkerInput = document.getElementById('checker-ref');
const checkerResult = document.getElementById('checker-result');

function setCheckerMessage(html, isError = false) {
  if (!checkerResult) return;
  checkerResult.hidden = false;
  checkerResult.style.borderColor = isError ? '#dc3545' : '#f49200';
  checkerResult.innerHTML = html;
}

function renderCheckerSuccess(p, ref) {
  const entity = p.entity_name || p.entity?.name || 'Entidad colaboradora';
  const lottery = p.lottery_name || p.lottery?.name || 'Sorteo Lotería Nacional';
  const number = p.number || p.lottery_number || '—';
  const prize = Number(p.prize_amount || 0);
  const prizeText =
    prize > 0
      ? `<span class="pill pill-green" style="font-size:1.12rem;font-weight:800;padding:0.55rem 1.15rem;border-radius:999px">Premiada: ${prize.toFixed(2)} €</span>`
      : `<span class="pill pill-orange" style="font-size:1rem;font-weight:700;padding:0.45rem 1rem;border-radius:999px">Sin premio</span>`;

  setCheckerMessage(
    `<div style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
      <div>
        <div style="font-size:0.95rem"><strong>${entity}</strong> · ${lottery}</div>
        <div style="font-size:1.75rem;font-weight:800;letter-spacing:0.05em;color:#111317;line-height:1.15;margin:0.35rem 0 0.2rem">${number}</div>
        <small style="color:#6c757d">Nº seguridad: ${ref.replace(/[<>&"]/g, '')}</small>
      </div>
      ${prizeText}
    </div>`
  );
}

if (checkerForm && checkerInput) {
  checkerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ref = checkerInput.value.trim();
    if (!ref) return;

    if (IS_LOCAL_HOST && (ref === '533748362332119235283' || ref.toUpperCase() === 'DEMO')) {
      renderCheckerSuccess(
        {
          entity_name: 'Peña Cultural El Mirador',
          lottery_name: 'Sorteo Extraordinario de Navidad (22/12/2026)',
          number: '48219',
          prize_amount: 100,
        },
        ref
      );
      return;
    }

    setCheckerMessage('Consultando participación en Partilot…');
    try {
      const res = await fetch(`${API_BASE}/public/participation-check?ref=${encodeURIComponent(ref)}`);
      const data = await res.json();
      if (!res.ok || data?.success === false) {
        setCheckerMessage(
          `<strong>No se encontró la referencia "${ref.replace(/[<>&"]/g, '')}".</strong> Comprueba el código impreso en tu participación física o digital.`,
          true
        );
        return;
      }
      const p = data.participation || data.data || data;
      renderCheckerSuccess(p, ref);
    } catch {
      setCheckerMessage(
        'No se pudo conectar en este momento con el comprobador oficial.',
        true
      );
    }
  });
}

// Manual checker ready
