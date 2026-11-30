import {
  gsap,
  pauseSmoothScroll,
  prefersReducedMotion,
  resumeSmoothScroll,
} from '../lib/motion-engine.js';
import { safeUrl } from '../lib/sanitize.js';

const PER_IMAGE_TIMEOUT_MS = 4500;
const HARD_PRELOAD_TIMEOUT_MS = 8500;
const MIN_DISPLAY_MS = 950;

function preloadSingleImage(url) {
  return new Promise((resolve) => {
    const cleanUrl = safeUrl(url);
    if (!cleanUrl) {
      resolve();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };

    const timer = window.setTimeout(finish, PER_IMAGE_TIMEOUT_MS);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };
    img.onerror = finish;
    img.src = cleanUrl;
  });
}

/**
 * Create the full-screen Satrio Bot Preloader controller.
 * Keeps the #page-preloader curtain visible from the very first HTML frame,
 * tracks real progress across Supabase data hydration, fonts, and critical images,
 * and smoothly reveals the fully hydrated portfolio only at 100%.
 */
export function createPreloader() {
  const root = document.getElementById('page-preloader');
  const pctEl = document.getElementById('preloader-pct');
  const barFillEl = document.getElementById('preloader-bar-fill');
  const barTrackEl = document.getElementById('preloader-bar-track');
  const statusEl = document.getElementById('preloader-status');
  const mascotEl = document.getElementById('preloader-mascot');

  const startedAt = Date.now();
  const state = { value: 0 };
  let currentTarget = 0;
  let activeTween = null;
  let mascotFloatTween = null;
  let isFinished = false;

  pauseSmoothScroll();

  if (mascotEl && !prefersReducedMotion()) {
    mascotFloatTween = gsap.to(mascotEl, {
      y: -5,
      duration: 0.9,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
    });
  }

  function applyProgressVisual(val) {
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    if (pctEl) {
      pctEl.textContent = String(clamped);
    }
    if (barFillEl) {
      barFillEl.style.transform = `scaleX(${(clamped / 100).toFixed(4)})`;
    }
    if (barTrackEl) {
      barTrackEl.setAttribute('aria-valuenow', String(clamped));
    }
  }

  function setStatus(text) {
    if (statusEl && text) {
      statusEl.textContent = text;
    }
  }

  function setProgress(targetValue, statusText = '', duration = 0.35) {
    if (isFinished) return;
    const clampedTarget = Math.max(currentTarget, Math.min(100, targetValue));
    currentTarget = clampedTarget;
    if (statusText) setStatus(statusText);

    if (prefersReducedMotion()) {
      state.value = clampedTarget;
      applyProgressVisual(clampedTarget);
      return;
    }

    if (activeTween) {
      activeTween.kill();
    }

    activeTween = gsap.to(state, {
      value: clampedTarget,
      duration,
      ease: 'power2.out',
      onUpdate: () => applyProgressVisual(state.value),
    });
  }

  // Start creeping immediately while waiting for Supabase network response
  setProgress(18, 'Menghubungkan data portfolio...', 0.45);

  async function preloadBundleAssets(bundle) {
    setProgress(34, 'Menyiapkan profil & teks...', 0.3);

    const urlSet = new Set();
    const profile = bundle?.profile || {};

    for (const raw of [profile.heroCutoutUrl, profile.avatarNormalUrl, profile.avatarAlterUrl]) {
      const valid = safeUrl(raw);
      if (valid) urlSet.add(valid);
    }

    // Preload top visible showcase thumbnails across categories (first 8 items)
    const showcaseList = Array.isArray(bundle?.showcaseItems) ? bundle.showcaseItems : [];
    for (const item of showcaseList.slice(0, 8)) {
      const valid = safeUrl(item?.thumbnail_url);
      if (valid) urlSet.add(valid);
    }

    // Preload all 6 Polaroid visual snapshots
    const polaroidList = Array.isArray(bundle?.polaroids) ? bundle.polaroids : [];
    for (const photo of polaroidList.slice(0, 6)) {
      const valid = safeUrl(photo?.image_url);
      if (valid) urlSet.add(valid);
    }

    // Also include already-assigned live DOM images in Hero, Spotlight, Showcase & Polaroid
    const domImgs = document.querySelectorAll(
      '#hero-cutout-img, #avatar-normal-img, #avatar-alter-img, #showcase-track .showcase-thumb-img, #polaroid-stage img'
    );
    for (const imgEl of domImgs) {
      const src = imgEl.getAttribute('src');
      const valid = safeUrl(src);
      if (valid && !valid.includes('-placeholder.svg')) {
        urlSet.add(valid);
      }
    }

    const urls = Array.from(urlSet);
    const totalTasks = urls.length + 1; // +1 for web fonts
    let completedTasks = 0;

    const bumpTask = (label) => {
      completedTasks += 1;
      const ratio = Math.min(1, completedTasks / totalTasks);
      const mappedPct = Math.round(36 + ratio * 58); // 36% -> 94%
      setProgress(mappedPct, label, 0.25);
    };

    setStatus('Memuat gambar & visual karya...');

    const fontTask = (
      document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()
    )
      .catch(() => {})
      .then(() => bumpTask('Memuat tipografi & karya visual...'));

    const imageTasks = urls.map((u) =>
      preloadSingleImage(u).then(() => bumpTask('Memuat gambar & visual karya...'))
    );

    await Promise.race([
      Promise.allSettled([fontTask, ...imageTasks]),
      new Promise((resolve) => window.setTimeout(resolve, HARD_PRELOAD_TIMEOUT_MS)),
    ]);
  }

  async function finish() {
    if (isFinished) return;

    const elapsed = Date.now() - startedAt;
    const minWait = prefersReducedMotion() ? 0 : Math.max(0, MIN_DISPLAY_MS - elapsed);
    if (minWait > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, minWait));
    }

    setStatus('Siap ditampilkan');

    await new Promise((resolve) => {
      if (prefersReducedMotion()) {
        state.value = 100;
        applyProgressVisual(100);
        resolve();
        return;
      }

      if (activeTween) activeTween.kill();
      gsap.to(state, {
        value: 100,
        duration: 0.28,
        ease: 'power2.out',
        onUpdate: () => applyProgressVisual(state.value),
        onComplete: () => {
          applyProgressVisual(100);
          window.setTimeout(resolve, 120);
        },
      });
    });

    isFinished = true;
    if (mascotFloatTween) {
      mascotFloatTween.kill();
      mascotFloatTween = null;
    }

    document.body.classList.remove('is-preloading');
    resumeSmoothScroll();

    if (!root) return;

    if (prefersReducedMotion()) {
      root.hidden = true;
      root.remove();
      return;
    }

    await new Promise((resolve) => {
      gsap.to(root, {
        opacity: 0,
        yPercent: -4,
        duration: 0.52,
        ease: 'expo.out',
        overwrite: 'auto',
        onComplete: () => {
          root.hidden = true;
          root.remove();
          resolve();
        },
      });
    });
  }

  return {
    setProgress,
    preloadBundleAssets,
    finish,
  };
}
