import './styles/base.css';
import {
  FALLBACK_EDUCATION,
  FALLBACK_EXPERIENCE,
  FALLBACK_POLAROIDS,
  FALLBACK_PROFILE,
  FALLBACK_SHOWCASE_ITEMS,
  FALLBACK_SOCIALS,
  INITIAL_GUESTBOOK_COMMENTS,
  TECH_STACK_ITEMS,
} from './lib/data-fallback.js';
import {
  initSectionReveals,
  initSmoothScroll,
  initTactileControls,
  refreshMotion,
} from './lib/motion-engine.js';
import { safeUrl } from './lib/sanitize.js';
import {
  buildFoldersFromShowcase,
  fetchPortfolioBundle,
  submitContactMessage,
  submitGuestbookComment,
} from './lib/portfolio-api.js';
import { initNavbar } from './components/navbar.js';
import { initHeroParallax } from './components/hero-parallax.js';
import { initSpotlightAvatar } from './components/spotlight-avatar.js';
import { initTelemetryClock } from './components/telemetry-clock.js';
import { initBentoAbout } from './components/bento-about.js';
import { initFolders3D } from './components/folders-3d.js';
import { initShowcase } from './components/showcase.js';
import { initPolaroidScatter } from './components/polaroid-scatter.js';
import { initContactGuestbook } from './components/contact-guestbook.js';
import { initPortfolioBot } from './components/portfolio-bot.js';
import { createPreloader } from './components/preloader.js';

function hydrateProfileFields(profile) {
  const heroDisplayEl = document.getElementById('hero-display-name');
  const heroFullEl = document.getElementById('hero-full-name');
  const heroLocEl = document.getElementById('hero-location');
  const heroCutoutImg = document.getElementById('hero-cutout-img');
  const avatarNormalImg = document.getElementById('avatar-normal-img');
  const avatarAlterImg = document.getElementById('avatar-alter-img');

  const displayNameEl = document.getElementById('profile-display-name');
  const fullNameEl = document.getElementById('profile-full-name');
  const handleEl = document.getElementById('profile-handle');
  const taglineEl = document.getElementById('profile-tagline');
  const bioEl = document.getElementById('profile-bio');
  const statusEl = document.getElementById('profile-status-text');
  const availDotEl = document.getElementById('profile-availability-dot');
  const locationEl = document.getElementById('profile-location');

  const findMeFullName = document.getElementById('find-me-fullname');
  const findMeTagline = document.getElementById('find-me-tagline');
  const findMeStatus = document.getElementById('find-me-status');

  if (heroDisplayEl) heroDisplayEl.textContent = profile.displayName.toUpperCase();
  if (heroFullEl) heroFullEl.textContent = profile.fullName;
  if (heroLocEl) heroLocEl.textContent = profile.location;

  const safeHeroUrl = safeUrl(profile.heroCutoutUrl);
  if (heroCutoutImg && safeHeroUrl) heroCutoutImg.src = safeHeroUrl;

  const safeNormalUrl = safeUrl(profile.avatarNormalUrl);
  if (avatarNormalImg && safeNormalUrl) avatarNormalImg.src = safeNormalUrl;

  const safeAlterUrl = safeUrl(profile.avatarAlterUrl);
  if (avatarAlterImg && safeAlterUrl) avatarAlterImg.src = safeAlterUrl;

  if (displayNameEl) displayNameEl.textContent = profile.displayName;
  if (fullNameEl) fullNameEl.textContent = profile.fullName;
  if (handleEl) handleEl.textContent = profile.handle;
  if (taglineEl) taglineEl.textContent = profile.tagline;
  if (bioEl) bioEl.textContent = profile.bio;
  if (statusEl) statusEl.textContent = profile.statusText;
  if (locationEl) locationEl.textContent = profile.location;

  if (availDotEl) {
    availDotEl.classList.toggle('bg-[#10B981]', Boolean(profile.isAvailable));
    availDotEl.classList.toggle('bg-[#64748B]', !profile.isAvailable);
  }

  if (findMeFullName) findMeFullName.textContent = profile.fullName;
  if (findMeTagline) findMeTagline.textContent = `${profile.handle} · ${profile.tagline}`;
  if (findMeStatus) {
    findMeStatus.textContent = profile.isAvailable ? 'ACTIVE' : 'BUSY';
    findMeStatus.classList.toggle('text-[#065F46]', Boolean(profile.isAvailable));
    findMeStatus.classList.toggle('text-[#334155]', !profile.isAvailable);
  }
}

async function bootstrapPortfolio() {
  initSmoothScroll();
  const preloader = createPreloader();

  initNavbar();
  initSpotlightAvatar();
  initTelemetryClock();
  initTactileControls();

  let bundle = {
    isLive: false,
    profile: FALLBACK_PROFILE,
    socials: FALLBACK_SOCIALS,
    education: FALLBACK_EDUCATION,
    experience: FALLBACK_EXPERIENCE,
    showcaseItems: FALLBACK_SHOWCASE_ITEMS,
    showcaseIsLive: false,
    polaroids: FALLBACK_POLAROIDS,
    guestbookComments: INITIAL_GUESTBOOK_COMMENTS,
    guestbookIsLive: false,
  };

  try {
    bundle = await fetchPortfolioBundle();
  } catch {
    // Fallback bundle remains active on network errors
  }

  hydrateProfileFields(bundle.profile);

  const sourceBadge = document.getElementById('showcase-source-badge');
  const hasRealShowcase = bundle.showcaseItems.some((item) => !item.isSample);
  if (sourceBadge) {
    sourceBadge.textContent =
      bundle.showcaseIsLive || hasRealShowcase
        ? `ARCHIVE · ${bundle.showcaseItems.length} KARYA`
        : `ARCHIVE · ${bundle.showcaseItems.length} PRATINJAU`;
  }

  initBentoAbout({
    education: bundle.education,
    experience: bundle.experience,
    techStack: TECH_STACK_ITEMS,
  });

  initFolders3D({
    folders: buildFoldersFromShowcase(bundle.showcaseItems, bundle.showcaseIsLive),
  });

  initShowcase({ items: bundle.showcaseItems });
  initPolaroidScatter({ photos: bundle.polaroids });

  initContactGuestbook({
    socials: bundle.socials,
    initialComments: bundle.guestbookComments,
    isLive: bundle.guestbookIsLive,
    onSubmitContact: submitContactMessage,
    onSubmitGuestbook: submitGuestbookComment,
  });

  initPortfolioBot({
    profile: bundle.profile,
    showcaseItems: bundle.showcaseItems,
    education: bundle.education,
    experience: bundle.experience,
    techStack: TECH_STACK_ITEMS,
    socials: bundle.socials,
  });

  initFooterShortcut();

  // Wait for critical images (Hero, Spotlight, Showcase, Polaroids) + fonts to finish decoding
  await preloader.preloadBundleAssets(bundle);
  await preloader.finish();

  initHeroParallax();
  initSectionReveals();
  refreshMotion();

  window.requestAnimationFrame(() => {
    refreshMotion();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      refreshMotion();
    });
  }
}

function initFooterShortcut() {
  const rawBase = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const adminUrl = `${normalizedBase}admin`;

  const yearEl = document.getElementById('footer-year-label');
  if (yearEl) {
    let clickCount = 0;
    let resetTimer = 0;

    yearEl.addEventListener('click', () => {
      clickCount += 1;
      if (resetTimer) window.clearTimeout(resetTimer);

      if (clickCount >= 5) {
        clickCount = 0;
        window.location.assign(adminUrl);
        return;
      }

      resetTimer = window.setTimeout(() => {
        clickCount = 0;
        resetTimer = 0;
      }, 1000);
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const isKeyA =
      event.code === 'KeyA' || (typeof event.key === 'string' && event.key.toLowerCase() === 'a');
    if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey || !isKeyA) {
      return;
    }

    const active = document.activeElement;
    const tag = active?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active?.isContentEditable) {
      return;
    }

    event.preventDefault();
    window.location.assign(adminUrl);
  });
}

bootstrapPortfolio();
