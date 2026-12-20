import { platformArtwork } from './social-art.js';
import { balanceCard, accountTabs, mobileMarketNav, bindPasswords, hasBalance } from './account-ui.js';
import './theme.js';
import './motion.js';
import { api, ApiError, getApiBase } from './api.js';
import { downloadFile, thread, screenshotData } from './operations.js';
import { mountAdminTools } from './admin-tools.js';
import { beginLoading } from './loading.js';
import { renderNumbersPage, renderNumberOrderPage } from './numbers.js';
import { renderSupplierLogs } from './don-logs.js';
import {
  formatNaira, formatMinorNaira, sampleAdmin, sampleNotifications, sampleOrders,
  sampleProducts, sampleTransactions, sampleUser,
} from './data.js';

const LOGO = '/manus-storage/emmyjosh-logo-original-crop_1be053b9.png';
const HERO = '/manus-storage/async-images/DUkoSpJ2nXlRVxpQJjP4OK/image-1.webp';
// Supplier (Don Logs) listings are switched off: the storefront sells only Emmyjosh's own stock.
// Set to true to bring the supplier section back.
const SUPPLIER_LOGS_ENABLED = false;
const app = document.querySelector('#app');
const endInitialLoading = beginLoading('Preparing your marketplace…');
const state = {
  user: null,
  authMessage: '',
  balanceHidden: false,
  walletStatus: '',
  walletBusy: false,
  accountChecked: false,
  orderFilter: 'All orders',
  apiConnected: false,
  apiMessage: '',
  productError: '',
  productCache: getApiBase() ? [] : [...sampleProducts],
  ownProducts: [],
  ownProductError: '',
  ownProductsLoaded: false,
  productQueryKey: '',
  productsLoading: false,
  purchasePending: false,
  loaded: {},
  dashboard: null,
  wallet: null,
  orders: null,
  transactions: null,
  notifications: null,
  supportTickets: null,
  profile: null,
  currentProduct: null,
  account: null,
  orderDetail: null,
  orderDetailRequestId: '',
  delivery: null,
  deliveryModalOpen: false,
  deliveryLoading: false,
  deliveryError: '',
  numberFilters: { provider: '1', country: '', service: '', operator: '' },
  numberCatalog: null,
  numberOrder: null,
  numberLoading: false,
  numberOrderLoading: false,
  numberUpdatesPaused: false,
  numberRequest: null,
  numberOrderRefreshing: false,
  numberError: '',
  supplierQuotes: [],
  supplierStatus: null,
  supplierLoaded: false,
  supplierLoading: false,
  supplierError: '',
  signedOut: false,
  menuOpen: false,
};
let sessionCheckTimer = null;
let sessionCheckPending = false;
let hiddenAt = 0;
let numbersRequestSeq = 0;
let numberPollTimer = null;
let numberPollId = '';
let numberPollFailures = 0;
let numberRefreshInFlight = false;
const SESSION_EXPIRED_MESSAGE = 'Your session has ended. Please sign in again.';

const paths = {
  dashboard: '/dashboard', marketplace: '/marketplace', wallet: '/wallet',
  orders: '/orders', numbers: '/numbers', transactions: '/transactions', profile: '/profile',
  notifications: '/notifications', support: '/support',
};

const svgPaths = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  bag: '<path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  wallet: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v16H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 7h14a2 2 0 0 1 2 2v3h-5a2 2 0 0 0 0 4h5"/><path d="M15 14h.01"/>',
  arrows: '<path d="M7 7h13l-3-3M17 17H4l3 3"/><path d="M20 7v5M4 12v5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.6-1.4-2.4L5.5 15a8 8 0 0 1 0-1.9l-1.4-1.2 1.4-2.4 1.7.6a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.6 1.4 2.4-1.4 1.2a8 8 0 0 1-.1 1.9Z" transform="translate(1 -1) scale(.92)"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.6 1.3c-.8 1-2.2 1.3-2.2 3M12 17h.01"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/>',
  cart: '<path d="M3 4h2l2.2 11.5a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 1.9-1.4L22 9H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  zap: '<path d="m13 2-3 8h7l-6 12 1-9H5l8-11Z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  chart: '<path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  warning: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  bank: '<path d="m3 9 9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18M2 18h20"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14z"/><path d="M11 16l2 6H8l-2-7M21 11a2 2 0 0 1 0 4"/>',
  filter: '<path d="M4 6h16M7 12h10m-7 6h4"/>',
  whatsapp: '<path d="M20 12a8 8 0 0 1-11.7 7.1L4 20l1-4.2A8 8 0 1 1 20 12Z"/><path d="M9 9.5c.5 2.5 2.5 4.5 5.5 5.5l1-1.5-2-1-1 .8c-.8-.4-1.5-1.1-1.9-1.9l.8-1-1-2L9 9.5Z"/>',
  telegram: '<path d="M21 4 3 11l6 2 2 6 3-4.5 5 3.5L21 4Z"/><path d="m9 13 12-9"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};

function icon(name, size = 20, extraClass = '') {
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svgPaths[name] || svgPaths.grid}</svg>`;
}

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function logo(className = '') {
  return `<img class="brand-logo ${className}" src="${LOGO}" alt="Emmyjosh Logs" width="142" height="80">`;
}

// Match only known platform artwork. Keep number products and unknown listings on their own icon.
function productPlatform(product) {
  if (product.icon === 'phone' || product.categorySlug === 'virtual-numbers' || product.category === 'Virtual Numbers') return '';
  return platformArtwork(product.platform, product.name, product.socialCategory || product.category || product.categorySlug);
}

function productSymbol(product, size = 38) {
  const slug = productPlatform(product);
  return ['instagram', 'tiktok', 'facebook', 'x', 'telegram', 'youtube'].includes(slug)
    ? `<img class="social-product-symbol" src="/assets/social/${slug}.svg" width="${size}" height="${size}" alt="${escapeHTML(product.platform || slug)}">`
    : icon(product.icon || (product.category === 'Virtual Numbers' ? 'phone' : 'file'), size);
}

function catalogProducts() {
  const all = [...state.ownProducts, ...state.productCache.filter((product) => !state.ownProducts.some((own) => String(own.id) === String(product.id)))];
  // Past supplier purchases leave mirrored "donmarketplace:" products behind; never list those on the storefront.
  return SUPPLIER_LOGS_ENABLED ? all : all.filter((product) => !/^donmarketplace:/i.test(String(product.id || '')));
}

function previewNotice() {
  if (state.authMessage) {
    return `<div class="preview-notice">${icon('help', 17)} <span>${escapeHTML(state.authMessage)}</span><a data-link href="/login">Sign in</a></div>`;
  }
  if (state.apiConnected) return '';
  if (getApiBase()) {
    return `<div class="preview-notice">${icon('help', 17)} <span><strong>We cannot connect right now.</strong> Account information is temporarily unavailable. Please try again later.</span></div>`;
  }
  return `<div class="preview-notice">${icon('eye', 17)} <span><strong>Preview mode.</strong> Balances and activity are examples. Orders are unavailable in preview mode.</span></div>`;
}

function formatAmount(value) {
  const num = Number(value || 0);
  return formatNaira(Number.isFinite(num) ? num : 0);
}

function supportTicketHistoryPanel() {
  let content;
  if (!getApiBase()) {
    content = `<div class="empty-state"><span>${icon('eye', 23)}</span><b>Preview only</b><p>Ticket history appears here after you sign in.</p></div>`;
  } else if (!state.user) {
    content = `<div class="empty-state"><span>${icon('user', 23)}</span><b>Sign in to view ticket history</b><p>Customer support records are only loaded for a verified session.</p><a data-link class="button button-small" href="/login">Sign in</a></div>`;
  } else if (state.supportTickets === null) {
    content = state.apiMessage ? '<p role="alert">Could not load requests. Reopen Support to retry.</p>' : `<div class="empty-state"><span>${icon('clock', 23)}</span><b>Loading requests…</b><p>Retrieving your support history.</p></div>`;
  } else if (!state.supportTickets.length) {
    content = `<div class="empty-state"><span>${icon('help', 23)}</span><b>No support requests yet</b><p>Your support requests will appear here.</p></div>`;
  } else {
    content = `<div class="notification-list">${state.supportTickets.map((ticket) => `<article class="notification-item"><span class="notification-icon brown">${icon('help', 19)}</span><div class="notification-copy"><b>${escapeHTML(ticket.subject || ticket.title || 'Support request')}</b><p>Status: ${escapeHTML(ticket.status || '—')}</p><small>${escapeHTML(apiDate(ticket.updatedAt || ticket.createdAt))}</small>${thread(ticket.messages,escapeHTML)}</div></article>`).join('')}</div>`;
  }
  return `<section class="panel support-history-panel"><div class="panel-head"><div><span class="eyebrow">YOUR ACCOUNT</span><h2>Support request history</h2></div></div>${content}</section>`;
}

async function refreshSession() {
  try {
    const result = await api.me();
    const user = result.user || result.data?.user || null;
    if (!user?.id) throw new ApiError('We could not confirm your sign-in. Please sign in again.', 401, 'SESSION_NOT_ESTABLISHED');
    state.user = user;
    state.authMessage = '';
    startSessionMonitor();
    return user;
  } catch (error) {
    if ([401, 403].includes(error.status)) {
      state.user = null;
      if (state.authMessage !== SESSION_EXPIRED_MESSAGE) state.authMessage = '';
    } else {
      state.authMessage = 'We could not confirm your account right now. Please try again.';
    }
    throw error;
  }
}

function stopSessionMonitor() {
  if (sessionCheckTimer) window.clearInterval(sessionCheckTimer);
  sessionCheckTimer = null;
  sessionCheckPending = false;
}

function startSessionMonitor() {
  stopSessionMonitor();
  if (!state.user || !getApiBase()) return;
  sessionCheckTimer = window.setInterval(async () => {
    if (!state.user || document.visibilityState === 'hidden' || sessionCheckPending) return;
    sessionCheckPending = true;
    try { await api.me({ quiet: true }); }
    catch { /* 401 triggers the centralized expiry handler; transient failures stay quiet */ }
    finally { sessionCheckPending = false; }
  }, 60_000);
}

function publicHeader() {
  return `<header class="public-header"><a class="brand-wrap" data-link href="/" aria-label="Emmyjosh Logs home">${logo()}</a>
    <button class="icon-button mobile-only" data-action="menu" aria-label="Open navigation">${icon('menu', 22)}</button>
    <nav class="public-nav ${state.menuOpen ? 'open' : ''}" aria-label="Main navigation">
      <a data-link href="/">Home</a><a data-link href="/marketplace">Services</a><a data-link href="/support#about">About</a><a data-link href="/support">Support</a>
      <div class="nav-actions">${state.user ? `<a class="nav-login" data-link href="/dashboard">Account</a><button class="button button-small" data-action="logout">Sign out</button>` : `<a class="nav-login" data-link href="/login">Login</a><a class="button button-small" data-link href="/register">Register</a>`}</div>
    </nav>
  </header>`;
}

const LANDING_CSS = `
.lp{--ink:var(--brown);--o:var(--orange-dark);--o2:var(--orange);--tint1:var(--orange-soft);--tint2:#ffe5cd;--line:var(--border);--paper:var(--cream);background:#fff;color:var(--ink);overflow-x:clip}
.lp a:focus-visible,.lp button:focus-visible{outline:3px solid var(--o);outline-offset:3px;border-radius:12px}
.lp-wrap{max-width:1200px;margin:0 auto;padding:0 24px}

/* hero */
.lp-hero{display:grid;grid-template-columns:1fr 1fr;min-height:700px}
.lp-hero-copy{background:#faf5ee;display:flex;flex-direction:column;justify-content:center;padding:96px 48px 96px max(24px,calc((100vw - 1200px) / 2 + 24px))}
.lp-h1{margin:0 0 26px;font-size:clamp(2.6rem,5vw,4.6rem);line-height:1.04;letter-spacing:-.04em;font-weight:500;max-width:11em}
.lp-h1 .lp-muted{color:var(--muted)}
.lp-lead{font-size:1.125rem;line-height:1.6;max-width:34em;margin:0 0 34px}
.lp-actions{display:flex;flex-wrap:wrap;gap:12px}
.lp-pill{display:inline-flex;align-items:center;gap:8px;padding:12px 24px;border-radius:var(--radius-md);font-weight:600;text-decoration:none;background:var(--ink);color:#fff;border:1.5px solid var(--ink);transition:transform var(--dur) var(--ease),background var(--dur) var(--ease),color var(--dur) var(--ease)}
.lp-pill:hover{transform:translateY(-2px)}
.lp-pill-line{background:transparent;color:var(--ink)}
.lp-pill-line:hover{background:var(--ink);color:#fff}
.lp-pill-o{background:var(--o);border-color:var(--o)}
.lp-fine{margin:22px 0 0;font-size:.875rem;color:var(--muted)}

.lp-hero-art{position:relative;overflow:hidden;min-height:700px;background:linear-gradient(135deg,#ffb067 0%,#f47a1f 38%,#d9560a 72%,#a93f05 100%)}
.lp-hero-art::before,.lp-hero-art::after{content:"";position:absolute;border-radius:50%;filter:blur(60px);pointer-events:none}
.lp-hero-art::before{width:520px;height:520px;left:-120px;top:-140px;background:rgba(255,255,255,.5);animation:lp-drift 14s ease-in-out infinite alternate}
.lp-hero-art::after{width:560px;height:560px;right:-160px;bottom:-200px;background:rgba(110,26,0,.55);animation:lp-drift 17s ease-in-out infinite alternate-reverse}
.lp-layer{position:absolute;transform:translate3d(calc(var(--px,0) * var(--depth) * 1px),calc(var(--py,0) * var(--depth) * 1px),0);transition:transform .3s ease-out;z-index:1}
.lp-float{animation:lp-floatY 7s ease-in-out infinite}
.lp-float-b{animation-duration:9s;animation-delay:-3s}
.lp-win{width:620px;background:#fff;border-radius:16px;box-shadow:0 40px 90px -30px rgba(70,20,0,.6);overflow:hidden;font-size:11px;color:#2a1c12}
.lp-win-bar{display:flex;align-items:center;gap:6px;padding:10px 14px;background:#f6efe7}
.lp-win-bar i{width:8px;height:8px;border-radius:50%;background:#e1cfbd}
.lp-win-bar span{margin-left:14px;flex:1;background:#fff;border-radius:999px;padding:4px 12px;color:#9a8878;font-size:10px;text-align:center}
.lp-win-body{display:grid;grid-template-columns:120px 1fr;min-height:360px}
.lp-win-side{padding:18px 14px;border-right:1px solid #f1e6da;display:flex;flex-direction:column;gap:12px;color:#9a8878}
.lp-win-side b{color:#2a1c12;background:#fff1e3;border-radius:8px;padding:7px 9px}
.lp-win-main{padding:18px}
.lp-win-main h4{margin:0 0 12px;font-size:14px}
.lp-stats{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.lp-stats>div{border:1px solid #f1e6da;border-radius:10px;padding:10px 12px}
.lp-stats small,.lp-chart-card small{display:block;color:#9a8878;margin-bottom:4px}
.lp-stats strong{font-size:18px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.lp-stats em{font-style:normal;color:#1d7a46;margin-left:6px;font-size:10px}
.lp-chart-card{border:1px solid #f1e6da;border-radius:10px;padding:10px 12px;margin-bottom:12px}
.lp-bars{display:flex;align-items:flex-end;gap:5px;height:84px}
.lp-bars i{flex:1;height:var(--h);border-radius:3px 3px 0 0;background:linear-gradient(180deg,#ffb067,#e8650a);transform-origin:bottom}
.lp-split{display:flex;align-items:center;gap:18px;border:1px solid #f1e6da;border-radius:10px;padding:12px}
.lp-donut{flex:none;width:76px;height:76px;border-radius:50%;background:conic-gradient(#e8650a 0 58%,#ffb067 58% 86%,#ffe0c2 86% 100%);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 14px),#000 calc(100% - 13px));mask:radial-gradient(farthest-side,transparent calc(100% - 14px),#000 calc(100% - 13px));animation:lp-donut 1.6s cubic-bezier(.2,.8,.2,1) both}
.lp-rows{flex:1;display:grid;gap:8px}
.lp-rows div{display:flex;justify-content:space-between;gap:10px}
.lp-rows i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:7px}
.lp-phone{width:226px;padding:8px;border-radius:38px;background:rgba(255,255,255,.35);border:1px solid rgba(255,255,255,.6);box-shadow:0 40px 80px -30px rgba(70,20,0,.65);backdrop-filter:blur(10px)}
.lp-phone-screen{background:#fff;border-radius:31px;padding:16px 14px 14px;height:440px;color:#2a1c12;font-size:11px}
.lp-ph-top{display:flex;justify-content:space-between;font-weight:600;font-size:10px;margin-bottom:22px}
.lp-ph-title{text-align:center;font-weight:600;margin:0 0 18px}
.lp-ph-amount{height:50px;text-align:center;font-size:36px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;display:flex;justify-content:center;align-items:center}
.lp-type{display:inline-block;overflow:hidden;white-space:nowrap;width:6ch;border-right:3px solid var(--o);animation:lp-typing 6s steps(6) infinite,lp-caret .8s step-end infinite}
.lp-ph-chips{display:flex;justify-content:center;gap:6px;margin:6px 0 16px}
.lp-ph-chips span{padding:4px 8px;border-radius:6px;background:#f6efe7;font-size:10px;font-weight:600}
.lp-ph-pay{text-align:center;color:var(--o);font-weight:600;margin:0 0 10px}
.lp-ph-btn{text-align:center;padding:9px;border-radius:8px;background:var(--o);color:#fff;font-weight:600;margin-bottom:10px;animation:lp-press 6s ease-in-out infinite}
.lp-keys{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.lp-keys span{height:27px;border-radius:5px;background:#faf5ee;display:grid;place-items:center;font-size:12px;font-weight:500}
.lp-example{position:absolute;left:24px;bottom:22px;z-index:2;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.4);color:#fff;font-size:12px;font-weight:600;backdrop-filter:blur(8px)}

/* marquee */
.lp-marquee{overflow:hidden;padding:34px 0;-webkit-mask:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.lp-track{display:flex;width:max-content;animation:lp-marq 34s linear infinite}
.lp-marquee:hover .lp-track{animation-play-state:paused}
.lp-track a{display:inline-flex;align-items:center;gap:12px;margin:0 38px;font-size:1.25rem;font-weight:700;color:var(--ink);text-decoration:none;opacity:.8;transition:opacity .2s ease,color .2s ease}
.lp-track a:hover{opacity:1;color:var(--o)}
.lp-track img{width:28px;height:28px}

/* sections */
.lp-title{margin:72px 0 44px;font-size:clamp(2rem,4vw,3.2rem);line-height:1.1;letter-spacing:-.035em;font-weight:500;max-width:16em}
.lp-title span{color:var(--muted)}
.lp-bento{display:grid;grid-template-columns:repeat(12,1fr);gap:24px}
.lp-card{position:relative;overflow:hidden;border-radius:var(--radius-lg);background:linear-gradient(160deg,var(--tint1),var(--tint2));padding:32px;min-height:460px;display:flex;flex-direction:column;text-decoration:none;color:var(--ink);transition:transform .35s ease,box-shadow .35s ease}
.lp-card:hover{transform:translateY(-4px);box-shadow:0 30px 60px -34px rgba(120,50,0,.45)}
.lp-card h3{margin:0 0 8px;font-size:1.5rem;letter-spacing:-.02em;font-weight:500;max-width:14em}
.lp-card p{margin:0;color:#6e6055;line-height:1.55;max-width:34em}
.lp-card-vis{flex:1;display:grid;place-items:center;margin-top:24px;min-height:0}
.lp-c7{grid-column:span 7}.lp-c5{grid-column:span 5}
.lp-orbit{position:relative;width:360px;height:360px}
.lp-ring{position:absolute;border-radius:50%;border:1.5px dashed rgba(232,101,10,.3)}
.lp-ring.r1{inset:0}.lp-ring.r2{inset:60px}.lp-ring.r3{inset:120px}
.lp-spin{position:absolute;inset:0;animation:lp-rot 30s linear infinite}
.lp-sat{position:absolute;top:50%;left:50%;width:48px;height:48px;margin:-24px 0 0 -24px;transform:rotate(calc(var(--a) * 1deg)) translateY(-150px) rotate(calc(var(--a) * -1deg))}
.lp-sat>span{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:#fff;box-shadow:0 10px 24px -10px rgba(120,50,0,.5);animation:lp-rot 30s linear infinite reverse}
.lp-sat img{width:24px;height:24px}
.lp-core{position:absolute;inset:132px;border-radius:50%;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#ffa254,#e8650a);box-shadow:0 0 0 14px rgba(232,101,10,.12),0 20px 40px -14px rgba(232,101,10,.7);animation:lp-pulse 3.2s ease-in-out infinite}
.lp-mini{width:min(300px,100%);background:#fff;border-radius:18px;padding:18px;box-shadow:0 26px 50px -28px rgba(120,50,0,.5)}
.lp-mini-top{display:flex;justify-content:space-between;align-items:center;font-size:.85rem;margin-bottom:12px}
.lp-mini-top .lp-tg{display:grid}
.lp-mini-top .lp-tg span{grid-area:1/1;text-align:right;font-weight:600}
.lp-s-wait{color:var(--muted);animation:lp-wait 7s infinite}
.lp-s-got{color:#1d7a46;opacity:0;animation:lp-got 7s infinite}
.lp-mini-num{margin:0 0 14px;font-size:1.35rem;font-weight:700;font-variant-numeric:tabular-nums}
.lp-mini-sms{background:#faf5ee;border-radius:12px;padding:12px 14px;animation:lp-smsin 7s infinite}
.lp-mini-sms small{display:block;color:var(--muted);margin-bottom:4px}
.lp-mini-sms strong{font-size:1.6rem;letter-spacing:.16em;color:var(--o);font-variant-numeric:tabular-nums}
.lp-mini .lp-bars{height:92px;margin-top:12px}
.lp-mini .lp-big{display:block;font-size:1.7rem;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.lp-ok{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-size:.8rem;font-weight:600;color:#1d7a46}
.lp-vault{width:min(440px,100%);background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 26px 50px -28px rgba(120,50,0,.5)}
.lp-vault-bar{display:flex;gap:6px;padding:11px 14px;background:#f6efe7}
.lp-vault-bar i{width:8px;height:8px;border-radius:50%;background:#e1cfbd}
.lp-vault-body{padding:18px}
.lp-vault-body b{display:block;margin-bottom:12px}
.lp-secret{background:#faf5ee;border-radius:12px;padding:14px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.85rem;line-height:1.8;animation:lp-unblur 7s infinite}
.lp-reveal-btn{margin-top:14px;display:inline-flex;gap:8px;align-items:center;padding:9px 16px;border-radius:999px;background:var(--ink);color:#fff;font-weight:600;font-size:.85rem;animation:lp-press 7s ease-in-out infinite}

/* featured + closing */
.lp-featured{margin-top:96px}
.lp-head{display:flex;justify-content:space-between;align-items:end;gap:20px;margin-bottom:28px}
.lp-head h2{margin:0;font-size:clamp(1.8rem,3.2vw,2.6rem);letter-spacing:-.03em;font-weight:500}
.lp-link{color:var(--o);font-weight:700;text-decoration:none;display:inline-flex;gap:6px;align-items:center}
.lp-link:hover{text-decoration:underline;text-underline-offset:4px}
.lp-close{position:relative;overflow:hidden;margin:96px 0 80px;padding:64px 56px;border-radius:28px;background:#1c0f08;color:#fff;display:flex;justify-content:space-between;align-items:center;gap:32px}
.lp-close::before{content:"";position:absolute;width:520px;height:520px;right:-140px;top:-220px;border-radius:50%;background:radial-gradient(circle,rgba(255,138,61,.75),transparent 65%);animation:lp-drift 12s ease-in-out infinite alternate}
.lp-close>*{position:relative}
.lp-close h2{margin:0 0 10px;font-size:clamp(1.8rem,3.4vw,2.8rem);letter-spacing:-.03em;font-weight:500;max-width:14em}
.lp-close p{margin:0;color:#d9c3b0;max-width:40ch;line-height:1.55}

/* motion: only when JS marks the page and the visitor has not asked for less motion */
.lp-anim .lp-rv{opacity:0;transform:translateY(28px);transition:opacity .8s cubic-bezier(.2,.7,.2,1),transform .8s cubic-bezier(.2,.7,.2,1);transition-delay:var(--d,0ms)}
.lp-anim .lp-rv.is-in,.lp-anim.lp-seen .lp-rv{opacity:1;transform:none}
.lp-anim.lp-seen .lp-rv{transition:none}
.lp-anim .lp-bars i{transform:scaleY(0)}
.lp-anim .lp-hero-art .lp-bars i,.lp-anim .is-in .lp-bars i{animation:lp-grow 1.1s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--i) * 55ms + 250ms)}
.lp-anim.lp-seen .lp-bars i{animation:none;transform:none}

@keyframes lp-floatY{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
@keyframes lp-drift{from{transform:translate(0,0) scale(1)}to{transform:translate(60px,40px) scale(1.12)}}
@keyframes lp-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes lp-donut{from{transform:rotate(-120deg);opacity:0}to{transform:none;opacity:1}}
@keyframes lp-typing{0%{width:0}30%,82%{width:6ch}100%{width:0}}
@keyframes lp-caret{50%{border-color:transparent}}
@keyframes lp-press{0%,30%,100%{transform:scale(1)}36%{transform:scale(.95)}42%{transform:scale(1)}}
@keyframes lp-marq{to{transform:translateX(-50%)}}
@keyframes lp-rot{to{transform:rotate(360deg)}}
@keyframes lp-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes lp-wait{0%,38%{opacity:1}44%,100%{opacity:0}}
@keyframes lp-got{0%,42%{opacity:0}48%,92%{opacity:1}100%{opacity:0}}
@keyframes lp-smsin{0%,42%{opacity:.25;transform:scale(.98)}50%,92%{opacity:1;transform:none}100%{opacity:.25;transform:scale(.98)}}
@keyframes lp-unblur{0%,34%{filter:blur(7px)}44%,90%{filter:blur(0)}100%{filter:blur(7px)}}

@media (max-width:1000px){
  .lp-hero{grid-template-columns:1fr}
  .lp-hero-copy{padding:56px 24px 48px}
  .lp-hero{min-height:0}
  .lp-hero-art{min-height:400px}
  .lp-hero-art .lp-phone-layer{top:20px!important;scale:.86;transform-origin:top center}
  .lp-hero-art .lp-float{animation:none}
  .lp-win{display:none}
  .lp-phone-layer{left:50%!important;margin-left:-113px}
  .lp-c7,.lp-c5{grid-column:span 12}
  .lp-card{min-height:420px;padding:26px}
  .lp-orbit{transform:scale(.8)}
  .lp-close{flex-direction:column;align-items:flex-start;padding:40px 28px}
  .lp-head{flex-direction:column;align-items:flex-start}
}
@media (prefers-reduced-motion:reduce){
  .lp *,.lp *::before,.lp *::after{animation:none!important;transition:none!important}
  .lp-track{flex-wrap:wrap;width:auto}
}
`;

function ensureLandingStyles() {
  if (document.getElementById('lp-styles')) return;
  const style = document.createElement('style');
  style.id = 'lp-styles';
  style.textContent = LANDING_CSS;
  document.head.appendChild(style);
}

let landingAnimated = false;

function countUp(el) {
  if (el.dataset.done) return;
  el.dataset.done = '1';
  const target = Number(el.dataset.count);
  if (!Number.isFinite(target)) return;
  const decimals = Number(el.dataset.decimals || 0);
  const prefix = el.dataset.prefix || '';
  const format = (value) => `${prefix}${value.toLocaleString('en-NG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
  const duration = 1500;
  const begin = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - begin) / duration);
    el.textContent = format(target * (1 - Math.pow(1 - t, 3)));
    if (t < 1 && el.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function initLanding() {
  const root = app.querySelector('.lp');
  if (!root) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const seen = landingAnimated;
  landingAnimated = true;
  root.classList.add('lp-anim');
  if (seen) root.classList.add('lp-seen');

  if (!seen && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        el.classList.add('is-in');
        if (el.dataset.count) countUp(el);
        el.querySelectorAll('[data-count]').forEach(countUp);
        io.unobserve(el);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
    root.querySelectorAll('.lp-rv, [data-count]').forEach((el) => io.observe(el));
  } else {
    root.querySelectorAll('.lp-rv').forEach((el) => el.classList.add('is-in'));
  }

  // Gentle pointer parallax on the hero artwork (desktop pointers only).
  const art = root.querySelector('.lp-hero-art');
  if (art && window.matchMedia('(hover: hover)').matches) {
    let frame = 0;
    art.addEventListener('mousemove', (event) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = art.getBoundingClientRect();
        art.style.setProperty('--px', (((event.clientX - box.left) / box.width) - 0.5).toFixed(3));
        art.style.setProperty('--py', (((event.clientY - box.top) / box.height) - 0.5).toFixed(3));
      });
    });
    art.addEventListener('mouseleave', () => { art.style.setProperty('--px', 0); art.style.setProperty('--py', 0); });
  }
}

const FOOTER_CSS = `
.sf{--sf-ink:#1c0f08;--sf-line:rgba(255,255,255,.12);--sf-muted:#cdb9a6;--sf-o:#ff9a4d;background:var(--sf-ink);color:#fff;margin-top:72px}
.sf a{color:inherit;text-decoration:none}
.sf a:focus-visible,.sf button:focus-visible{outline:3px solid var(--sf-o);outline-offset:3px;border-radius:8px}
.sf-inner{max-width:1200px;margin:0 auto;padding:64px 24px 28px}
.sf-grid{display:grid;grid-template-columns:1.5fr repeat(3,1fr);gap:48px}
.sf-badge{display:inline-flex;background:#fff;border-radius:14px;padding:8px 16px}
.sf-badge .brand-logo{display:block;height:44px;width:auto;max-width:none}
.sf-brand p{margin:18px 0 0;max-width:30ch;line-height:1.6;color:var(--sf-muted);font-size:.9375rem}
.sf-cta{display:inline-flex;align-items:center;gap:8px;margin-top:22px;padding:11px 20px;border-radius:999px;background:var(--sf-o);color:var(--sf-ink)!important;font-weight:700;font-size:.9rem;transition:transform .2s ease}
.sf-cta:hover{transform:translateY(-2px)}
.sf-col{display:flex;flex-direction:column;gap:11px}
.sf-col h3{margin:0 0 5px;font-size:.8125rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--sf-o)}
.sf-col a{color:#f3e8dc;font-size:.9375rem;width:fit-content;background:linear-gradient(currentColor,currentColor) 0 100%/0 1px no-repeat;transition:background-size .25s ease,color .2s ease}
.sf-col a:hover{color:#fff;background-size:100% 1px}
.sf-bottom{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-top:48px;padding-top:24px;border-top:1px solid var(--sf-line);color:var(--sf-muted);font-size:.875rem}
.sf-bottom-links{display:flex;align-items:center;gap:22px;flex-wrap:wrap}
.sf-bottom a:hover{color:#fff}
.sf-top{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;border:1px solid var(--sf-line);background:transparent;color:#fff;font:inherit;font-size:.8125rem;font-weight:600;cursor:pointer;transition:background .2s ease}
.sf-top:hover{background:rgba(255,255,255,.08)}
.sf-top svg{transform:rotate(-90deg)}
@media (max-width:900px){.sf-grid{grid-template-columns:1fr 1fr;gap:36px 28px}.sf-brand{grid-column:1/-1}}
@media (max-width:520px){.sf-inner{padding-top:48px}.sf-grid{grid-template-columns:1fr}.sf-bottom{flex-direction:column;align-items:flex-start}}
@media (prefers-reduced-motion:reduce){.sf *{transition:none!important}}
`;

function ensureFooterStyles() {
  if (document.getElementById('sf-styles')) return;
  const style = document.createElement('style');
  style.id = 'sf-styles';
  style.textContent = FOOTER_CSS;
  document.head.appendChild(style);
}

// The site footer shared by the public pages (landing and support).
function siteFooter() {
  ensureFooterStyles();
  const links = (items) => items.map(([href, label]) => `<a data-link href="${href}">${label}</a>`).join('');
  const accountLinks = state.user
    ? [['/dashboard', 'Dashboard'], ['/wallet', 'Wallet'], ['/orders', 'My orders'], ['/numbers', 'Virtual numbers']]
    : [['/login', 'Login'], ['/register', 'Create an account']];
  return `<footer class="sf">
    <div class="sf-inner">
      <div class="sf-grid">
        <div class="sf-brand">
          <a class="sf-badge" data-link href="/" aria-label="Emmyjosh Logs home">${logo()}</a>
          <p>Your trusted logs and virtual number hub. Fund one Naira wallet and collect your delivery from your orders page.</p>
          <a class="sf-cta" data-link href="/marketplace">Browse the marketplace ${icon('arrow', 16)}</a>
        </div>
        <nav class="sf-col" aria-label="Marketplace"><h3>Marketplace</h3>${links([['/marketplace', 'All services'], ['/marketplace?category=logs', 'Logs'], ['/marketplace?category=virtual-numbers', 'Virtual numbers']])}</nav>
        <nav class="sf-col" aria-label="Account"><h3>Account</h3>${links(accountLinks)}</nav>
        <nav class="sf-col" aria-label="Support"><h3>Support</h3>${links([['/support#contact', 'Contact support'], ['/support#about', 'About us'], ['/support#terms', 'Terms of service'], ['/support#privacy', 'Privacy policy'], ['/support#refunds', 'Refund information'], ['/support#password', 'Password recovery']])}</nav>
      </div>
      <div class="sf-bottom">
        <span>© ${new Date().getFullYear()} Emmyjosh Logs Marketplace. All rights reserved.</span>
        <div class="sf-bottom-links"><a data-link href="/admin/login">Admin</a><button class="sf-top" type="button" data-action="scroll-top">Back to top ${icon('arrow', 14)}</button></div>
      </div>
    </div>
  </footer>`;
}

function landingPage() {
  ensureLandingStyles();
  const featured = catalogProducts().slice(0, 3);
  const platforms = ['Instagram', 'TikTok', 'Facebook', 'X', 'Telegram', 'YouTube'];
  const heights = [18, 24, 20, 28, 34, 30, 40, 36, 44, 52, 48, 58, 50, 62, 70, 64, 78, 72, 88, 80, 96, 100];
  const bars = (list) => list.map((h, i) => `<i style="--h:${h}%;--i:${i}"></i>`).join('');
  const marqueeSet = (hidden) => platforms.map((name) => `<a data-link href="/marketplace?category=logs&platform=${encodeURIComponent(name)}" ${hidden ? 'aria-hidden="true" tabindex="-1"' : ''}><img src="/assets/social/${name.toLowerCase()}.svg" alt="" width="28" height="28">${name}</a>`).join('');
  return `<div class="site-public lp">${publicHeader()}
    <section class="lp-hero">
      <div class="lp-hero-copy">
        <h1 class="lp-h1 lp-rv">Buy logs and virtual numbers <span class="lp-muted">from one Naira wallet</span></h1>
        <p class="lp-lead lp-rv" style="--d:120ms">Fund your wallet by bank transfer, pick a log or a virtual number, and collect your delivery from your orders page.</p>
        <div class="lp-actions lp-rv" style="--d:220ms">
          <a class="lp-pill" data-link href="${state.user ? '/dashboard' : '/register'}">${state.user ? 'Open dashboard' : 'Get started'}</a>
          <a class="lp-pill lp-pill-line" data-link href="/marketplace">Browse marketplace</a>
        </div>
      </div>
      ${heroArt()}
    </section>

    <nav class="lp-marquee" aria-label="Log platforms"><div class="lp-track">${marqueeSet(false)}${marqueeSet(true)}</div></nav>

    <div class="lp-wrap">
      <h2 class="lp-title lp-rv">Everything you need to buy digital services <span>from a wallet you control</span></h2>
      <section class="lp-bento" aria-label="What you can do">
        <a class="lp-card lp-c7 lp-rv" data-link href="/marketplace?category=logs">
          <h3>Browse logs for every platform</h3>
          <p>Log products for Instagram, TikTok, Facebook, X, Telegram and YouTube, with details and stock shown before you buy.</p>
          <div class="lp-card-vis"><div class="lp-orbit" aria-hidden="true"><i class="lp-ring r1"></i><i class="lp-ring r2"></i><i class="lp-ring r3"></i><div class="lp-spin">${platforms.map((name, i) => `<span class="lp-sat" style="--a:${i * 60}"><span><img src="/assets/social/${name.toLowerCase()}.svg" alt="" width="24" height="24"></span></span>`).join('')}</div><div class="lp-core">${icon('file', 34)}</div></div></div>
        </a>
        <a class="lp-card lp-c5 lp-rv" style="--d:120ms" data-link href="/marketplace?category=virtual-numbers">
          <h3>Get verification codes on virtual numbers</h3>
          <p>Choose a country and service, compare prices and check your order for messages.</p>
          <div class="lp-card-vis"><div class="lp-mini" aria-hidden="true"><div class="lp-mini-top"><b>Virtual number</b><span class="lp-tg"><span class="lp-s-wait">Waiting for SMS…</span><span class="lp-s-got">SMS received</span></span></div><p class="lp-mini-num">+1 (•••) •••-4821</p><div class="lp-mini-sms"><small>Your verification code is</small><strong>482 913</strong></div></div></div>
        </a>
        <a class="lp-card lp-c5 lp-rv" data-link href="${state.user ? '/wallet' : '/register'}">
          <h3>Fund with a bank transfer</h3>
          <p>Request a dedicated account. Your wallet is credited after your transfer is confirmed.</p>
          <div class="lp-card-vis"><div class="lp-mini" aria-hidden="true"><small style="color:var(--muted)">Wallet balance</small><strong class="lp-big" data-count="48250" data-decimals="2" data-prefix="₦">₦48,250.00</strong><div class="lp-bars">${bars(heights.slice(6))}</div><span class="lp-ok">${icon('check', 14)} Bank transfer verified</span></div></div>
        </a>
        <a class="lp-card lp-c7 lp-rv" style="--d:120ms" data-link href="${state.user ? '/orders' : '/register'}">
          <h3>Collect your delivery privately</h3>
          <p>Open your order to reveal what you bought in a secure window. Only the signed-in owner can see it.</p>
          <div class="lp-card-vis"><div class="lp-vault" aria-hidden="true"><div class="lp-vault-bar"><i></i><i></i><i></i></div><div class="lp-vault-body"><b>Your purchased logs</b><div class="lp-secret">Username: sample_account<br>Password: ••••••••••<br>Recovery: sample@mail.com</div><span class="lp-reveal-btn">${icon('eye', 15)} Reveal purchased logs</span></div></div></div>
        </a>
      </section>

      ${featured.length ? `<section class="lp-featured"><div class="lp-head lp-rv"><h2>Available now</h2><a class="lp-link" data-link href="/marketplace">Browse all ${icon('arrow', 16)}</a></div><div class="product-grid lp-rv" style="--d:100ms">${featured.map(productCard).join('')}</div></section>` : ''}

      <section class="lp-close lp-rv"><div><h2>Ready to place your first order?</h2><p>Create an account, fund your wallet, and check out in a few minutes.</p></div><a class="lp-pill lp-pill-o" data-link href="${state.user ? '/marketplace' : '/register'}">${state.user ? 'Go to the marketplace' : 'Create an account'} ${icon('arrow', 16)}</a></section>
    </div>
    ${siteFooter()}
  </div>`;
}

function decimalPriceMinor(value) {
  const text = String(value ?? '').trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  return (BigInt(whole) * 100n + BigInt((fraction + '00').slice(0, 2))).toString();
}

function productCard(product) {
  const category = product.category || product.categoryName || (product.categorySlug === 'virtual-numbers' ? 'Virtual Numbers' : 'Logs');
  const price = formatAmount(product.price);
  const stockCount = typeof product._count?.inventory === 'number' ? product._count.inventory : null;
  const available = typeof product.available === 'boolean' ? product.available : stockCount === null ? null : stockCount > 0;
  const url = `/product/${encodeURIComponent(product.id || product.slug)}`;
  const name = escapeHTML(product.name);
  const countKnown = Number.isSafeInteger(stockCount) && stockCount >= 0;
  const unavailable = available === false || stockCount === 0;
  const blocked = product.checkoutEnabled === false || (product.customLog && product.checkoutEnabled !== true);
  const stock = unavailable ? 'Out of stock' : blocked ? 'Checkout unavailable'
    : countKnown ? `In stock: ${stockCount.toLocaleString()}` : available ? 'In stock' : 'Check availability';
  const action = !unavailable && !blocked && available === true ? 'Buy' : 'View details';
  const label = product.platform && !/^other$/i.test(product.platform) && category === 'Logs'
    ? product.platform : category;
  return `<article class="product-card compact-listing">
    <a class="listing-heading" data-link href="${url}" aria-label="View ${name}">
      <span class="product-art ${product.icon === 'phone' ? 'phone-art' : ''}" data-art="${productPlatform(product)}" aria-hidden="true">${productSymbol(product, 24)}</span>
      <span class="listing-copy"><span class="product-title" title="${name}">${name}</span>
        <span class="listing-label">${escapeHTML(label)}${!product.customLog && product.tag ? ' · ' + escapeHTML(product.tag) : ''}</span>
      </span>
    </a>
    <div class="listing-price"><span>${stock}</span><strong>${price}</strong></div>
    <a class="button button-small" data-link href="${url}" aria-label="${action} — ${name}">${action}</a>
  </article>`;
}

function pageHeading(kicker, title, description = '') {
  return `<div class="page-heading"><div><span class="eyebrow">${escapeHTML(kicker)}</span><h1>${title}</h1>${description ? `<p>${description}</p>` : ''}</div></div>`;
}

function sidebar(active) {
  const items = [
    ['dashboard', 'Dashboard', paths.dashboard, 'home'],
    ['marketplace', 'Marketplace', paths.marketplace, 'grid'],
    ['orders', 'My Orders', paths.orders, 'bag'], ['numbers', 'Virtual Numbers', paths.numbers, 'phone'],
    ['wallet', 'Wallet', paths.wallet, 'wallet'],
    ['transactions', 'Transactions', paths.transactions, 'arrows'],
    ['profile', 'Profile', paths.profile, 'user'],
    ['notifications', 'Notifications', paths.notifications, 'bell'],
    ['support', 'Support', paths.support, 'help'],
  ];
  return `<aside class="app-sidebar ${state.menuOpen ? 'open' : ''}"><a data-link class="sidebar-brand" href="/dashboard">${logo('sidebar-logo')}</a><span class="sidebar-label">YOUR ACCOUNT</span><nav>${items.map(([id, label, href, glyph]) => `<a data-link class="sidebar-link ${active === id ? 'active' : ''}" href="${href}">${icon(glyph, 19)}<span>${label}</span>${id === 'notifications' && !getApiBase() ? '<span class="nav-count">2</span>' : ''}</a>`).join('')}</nav><div class="sidebar-bottom"><div class="sidebar-help">${icon('help', 19)}<span><b>Need a hand?</b><small>We’re here to help.</small><a data-link href="/support">Contact support ${icon('arrow', 13)}</a></span></div><button class="sidebar-link logout-link" data-action="logout">${icon('logout', 18)}<span>Sign out</span></button></div></aside>`;
}

function userTopbar() {
  const displayName = state.user?.fullName || 'Guest';
  const accountLabel = state.user ? 'Customer account' : 'Not signed in';
  return `<header class="app-topbar"><button class="icon-button mobile-only" data-action="menu" aria-label="Open account menu">${icon('menu', 21)}</button><div class="topbar-search">${icon('search', 18)}<input type="search" placeholder="Search products…" aria-label="Search products" data-search-shortcut></div><div class="topbar-actions"><a data-link class="icon-button notification-action" href="/notifications" aria-label="Notifications">${icon('bell', 20)}<i></i></a><a data-link class="account-chip" href="/profile"><span class="avatar">${escapeHTML(displayName.slice(0, 1))}</span><span class="account-chip-copy"><b>${escapeHTML(displayName)}</b><small>${accountLabel}</small></span><span class="chip-chevron">⌄</span></a>${state.user ? '<button class="button button-small topbar-logout" data-action="logout">Sign out</button>' : ''}</div></header>`;
}

function accountShell(active, content) {
  if (active === 'marketplace' && (!state.user?.id || state.signedOut)) {
    return `<div class="site-public">${publicHeader()}<main class="app-content ej-preview">${content}</main></div><div class="toast-slot" aria-live="polite"></div>`;
  }
  const path = window.location.pathname.replace(/\/$/, '');
  const shortcuts = active === 'wallet'
    ? `<a data-link class="ej-history-shortcut" href="/transactions">${icon('arrows', 18)} Transaction history ${icon('arrow', 16)}</a>`
    : mobileMarketNav(path, window.location.search, icon);
  return `<div class="app-shell">${sidebar(active)}<div class="app-main">${userTopbar()}<main class="app-content">${previewNotice()}${shortcuts}${content}</main></div>${accountTabs(active, icon)}</div><div class="toast-slot" aria-live="polite"></div>`;
}

function metricCard(glyph, label, value, helper, tone = '') {
  return `<article class="metric-card"><span class="metric-icon ${tone}">${icon(glyph, 21)}</span><span class="metric-label">${label}</span><strong>${value}</strong><small>${helper}</small></article>`;
}

function dashboardPage() {
  const name = state.user?.fullName || (!state.signedOut && !getApiBase() ? sampleUser.fullName : '');
  const greeting = name ? `Welcome back, ${escapeHTML(name.split(' ')[0])}.` : 'Your balance and recent activity.';
  const amount = state.dashboard?.walletBalance ?? (getApiBase() ? null : 12500);
  const caption = !getApiBase() ? 'Preview balance' : hasBalance(amount) ? 'Naira wallet' : state.authMessage || state.dashboard ? 'Balance unavailable' : 'Loading balance…';
  return accountShell('dashboard', `${pageHeading('MY ACCOUNT', 'Dashboard', greeting)}
    <div class="ej-summary">
      ${balanceCard(amount, formatAmount, state.balanceHidden, caption)}
      <article class="panel quick-panel"><div class="panel-head"><div><span class="eyebrow">QUICK ACCESS</span><h2>Your account</h2></div></div><a class="quick-link" data-link href="/wallet"><span>${icon('wallet', 19)}</span><b>Wallet &amp; deposits</b>${icon('arrow', 16)}</a><a class="quick-link" data-link href="/transactions"><span>${icon('arrows', 19)}</span><b>Transaction history</b>${icon('arrow', 16)}</a><a class="quick-link" data-link href="/profile"><span>${icon('user', 19)}</span><b>Profile &amp; settings</b>${icon('arrow', 16)}</a></article>
    </div>
    <section class="ej-recent"><article class="panel"><div class="panel-head"><div><span class="eyebrow">RECENT ACTIVITY</span><h2>Recent orders</h2></div><a class="text-link" data-link href="/orders">View all ${icon('arrow', 14)}</a></div>${orderRows(state.dashboard ? mapOrders(state.dashboard.recentOrders || []) : (getApiBase() ? [] : sampleOrders.slice(0, 2)))}</article></section>
    <section class="metrics-grid ej-stats" aria-label="Account overview">
      ${metricCard('bag', 'Total orders', state.dashboard?.totalOrders ?? (getApiBase() ? '—' : '2'), state.dashboard ? 'From your account' : (getApiBase() ? 'Awaiting update' : 'Example activity'), 'orange')}
      ${metricCard('phone', 'Active numbers', state.dashboard?.activeNumbers ?? (getApiBase() ? '—' : '1'), state.dashboard ? 'From your number orders' : 'Awaiting update', 'green')}
      ${metricCard('bell', 'Unread notices', state.dashboard?.unreadNotifications ?? (getApiBase() ? '—' : '2'), state.dashboard ? 'From notifications' : (getApiBase() ? 'Awaiting update' : 'Example activity'), 'yellow')}
    </section>`);

}

function marketplacePage() {
  const url = new URL(window.location.href);
  const query = url.searchParams.get('q') || '';
  const category = url.searchParams.get('category') || 'all';
  const platform = url.searchParams.get('platform') || '';
  let list = catalogProducts();
  if (query) list = list.filter((p) => `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(query.toLowerCase()));
  if (category !== 'all') list = list.filter((p) => (p.categorySlug || (p.category === 'Virtual Numbers' ? 'virtual-numbers' : 'logs')) === category);
  if (platform) list = list.filter((p) => p.platform === platform);
  const sort = url.searchParams.get('sort') || 'popular';
  if (sort === 'price_asc') list.sort((a, b) => Number(a.price) - Number(b.price));
  if (sort === 'price_desc') list.sort((a, b) => Number(b.price) - Number(a.price));
  const platforms = ['Instagram', 'TikTok', 'Facebook', 'X', 'Telegram', 'YouTube'];
  const mobilePlatforms = category === 'virtual-numbers' ? '' : `<label class="ej-platform-select">
    <span class="sr-only">Filter by platform</span>
    <select data-change="market-platform" aria-label="Filter by platform">
      <option value="">All platforms</option>
      ${platforms.map(name => `<option value="${name}" ${platform === name ? 'selected' : ''}>${name}</option>`).join('')}
    </select>
  </label>`;
  const platformFilter = `<div class="platform-filter"><span class="filter-title">LOGS PLATFORMS</span>${platforms.map((name) => `<a data-link class="category-filter-link ${platform === name ? 'active' : ''}" href="/marketplace?category=logs&platform=${encodeURIComponent(name)}"><img src="/assets/social/${name.toLowerCase()}.svg" alt="">${name}</a>`).join('')}${platform ? '<a data-link class="text-link" href="/marketplace?category=logs">Clear platform</a>' : ''}</div>`;
  const categories = [['all', 'All products'], ['logs', 'Logs'], ['virtual-numbers', 'Virtual Numbers']];
  const catalogError = state.productError ? `<div class="preview-notice" role="alert">${icon('help', 17)}<span><strong>We could not load services.</strong> ${escapeHTML(state.productError)} Please try again.</span><button class="link-button" data-action="retry-products">Retry</button></div>` : '';
  const catalogContent = state.productsLoading
    ? `<div class="empty-state"><span>${icon('clock', 24)}</span><b>Loading marketplace…</b><p>Requesting current catalog and availability.</p></div>`
    : state.productError ? '' : list.length ? list.map(productCard).join('')
      : `<div class="empty-state"><span>${icon('search', 26)}</span><b>No services found</b><p>Try another search or category.</p></div>`;
  return accountShell('marketplace', `${pageHeading('DISCOVER', 'Our Marketplace', 'The best services, with clear descriptions and availability details.')}
    <div class="market-toolbar"><form class="search-form" data-form="market-search">${icon('search', 18)}<input name="q" type="search" value="${escapeHTML(query)}" placeholder="Search products…" aria-label="Search products" enterkeyhint="search"><button class="button button-small" type="submit">Search</button></form>${mobilePlatforms}<label class="sort-control"><span>Sort by:</span><select aria-label="Sort products" data-change="sort"><option value="popular" ${sort === 'popular' ? 'selected' : ''}>Popular</option><option value="price_asc" ${sort === 'price_asc' ? 'selected' : ''}>Price: low to high</option><option value="price_desc" ${sort === 'price_desc' ? 'selected' : ''}>Price: high to low</option><option value="newest" ${sort === 'newest' ? 'selected' : ''}>Newest</option></select></label></div>
    <div class="market-layout"><aside class="category-filter"><span class="filter-title">CATEGORIES</span>${categories.map(([key, label]) => `<a data-link class="category-filter-link ${category === key ? 'active' : ''}" href="/marketplace${key === 'all' ? '' : `?category=${key}`}"><span class="category-mini-icon">${icon(key === 'virtual-numbers' ? 'phone' : key === 'logs' ? 'file' : 'grid', 16)}</span>${label}<span class="filter-arrow">›</span></a>`).join('')}${category !== 'virtual-numbers' ? platformFilter : ''}</aside>
      <section class="market-results">${state.ownProductError ? `<div class="own-catalog-note">${escapeHTML(state.ownProductError)} <button class="link-button" data-action="retry-own-catalog">Reload catalogue</button></div>` : ''}${catalogError}<div class="results-heading"><b>${state.productError ? 'Catalog unavailable' : state.productsLoading ? 'Loading services…' : `${list.length} services`}</b><span>Service availability is confirmed when you place an order.</span></div><div class="product-grid market-products">${catalogContent}</div>${SUPPLIER_LOGS_ENABLED && category !== 'virtual-numbers' ? renderSupplierLogs({ signedIn: Boolean(state.user), loading: state.supplierLoading, error: state.supplierError, quotes: state.supplierQuotes, status: state.supplierStatus }) : ''}</section></div>`);
}

function bindPricePreview() {
  const quantity = app.querySelector('#quantity');
  const preview = app.querySelector('[data-price-preview]');
  if (!quantity || !preview) return;

  const total = preview.querySelector('strong');
  const breakdown = preview.querySelector('small');
  function update() {
    const unit = preview.dataset.pricePreview;
    const count = quantity.valueAsNumber;
    if (!/^\d+$/.test(unit)) {
      total.textContent = 'Unavailable';
      breakdown.textContent = 'Unit price unavailable.';
    } else if (!Number.isSafeInteger(count) || count < 1 || !quantity.validity.valid) {
      total.textContent = '—';
      breakdown.textContent = `Choose a whole number from ${quantity.min} to ${quantity.max}.`;
    } else {
      total.textContent = formatMinorNaira(BigInt(unit) * BigInt(count));
      breakdown.textContent = `${count} × ${formatMinorNaira(unit)} each`;
    }
  }
  quantity.addEventListener('input', update);
  update();
}

function productPage(id) {
  const decodedId = decodeURIComponent(id);
  const ownId = decodedId.startsWith('ejl_');
  const product = (state.currentProduct && String(state.currentProduct.id) === decodedId ? state.currentProduct : null)
    || catalogProducts().find((item) => String(item.id) === decodedId || item.slug === decodedId)
    || (!getApiBase() && !ownId ? state.productCache[0] || sampleProducts[0] : null);
  if (!product) {
    const key = `${ownId ? 'own-product' : 'product'}:${id}`;
    const failed = state.loaded[key] === 'failed';
    return accountShell('marketplace', `<section class="panel ej-product-state">
      ${failed ? `<p role="alert">This product is unavailable right now.</p>
        <a data-link class="text-link" href="/marketplace">Back to marketplace</a>`
        : '<div class="ej-inline-wait" role="status">Loading product…</div>'}
    </section>`);
  }
  const category = product.category || product.categoryName || (product.categorySlug === 'virtual-numbers' ? 'Virtual Numbers' : 'Logs');
  const rating = product.rating && product.rating !== '—'
    ? `${icon('zap', 17)} <b>${escapeHTML(product.rating)}</b><span>${Number(product.reviews || 0).toLocaleString()} ${getApiBase() ? 'reviews' : 'example reviews'}</span>`
    : '';
  const availability = product.available === true ? 'Available'
    : product.available === false ? 'Currently unavailable'
    : getApiBase() ? 'Availability unconfirmed' : 'Example availability only';
  const priceNote = product.customLog ? '' : getApiBase() ? 'Price confirmed at checkout' : 'Preview price';
  const examplePrice = getApiBase() || product.customLog ? '' : '<del>Example</del>';
  const purchaseDisabled = (ownId && product.checkoutEnabled !== true) || product.available === false || product.name === 'Loading product…' ? 'disabled aria-disabled="true"' : '';
  const detailArtwork = productSymbol(product, 74);
  // Public pages expose account navigation only. No order or quantity is queued.
  const actions = !state.user?.id || state.signedOut || !getApiBase()
    ? `<div class="detail-actions ej-guest-actions"><a class="button" data-link href="/login">Sign in</a><a class="button button-outline" data-link href="/register">Create account</a>`
    : `<div class="detail-quantity"><span>Quantity</span><button class="quantity-button" data-action="quantity-minus" aria-label="Decrease quantity">−</button><input id="quantity" value="${product.minQty || 1}" type="number" min="${product.minQty || 1}" max="${product.maxQty || 10}" aria-label="Quantity"><button class="quantity-button" data-action="quantity-plus" aria-label="Increase quantity">+</button></div>
      <output class="detail-total" for="quantity" aria-live="polite" aria-atomic="true" data-price-preview="${escapeHTML(product.priceMinor ?? decimalPriceMinor(product.price) ?? '')}">
        <span>Subtotal</span><strong></strong><small></small>
      </output>
      <div class="detail-actions"><button class="button" data-action="purchase" data-product="${escapeHTML(product.id)}" ${purchaseDisabled}>${icon('bag', 18)} ${ownId && product.checkoutEnabled !== true ? 'Checkout unavailable' : 'Continue to purchase'}</button>`;
  const checkoutNote = !state.user?.id || product.customLog ? '' : 'A purchase is only recorded after we confirm the price, availability and wallet balance.';
  const serviceTerms = product.customLog ? (product.terms || 'Ask the administrator for product-specific terms before purchasing.') : 'Confirm eligibility, delivery timing, and applicable refund or cancellation rules before use. Preview content is illustrative and does not confirm availability.';
  return accountShell('marketplace', `<div class="ej-product-view">${pageHeading('MARKETPLACE / PRODUCT', 'Product details', 'Review the product information and terms before continuing.')}
    <div class="product-detail-grid"><article class="product-detail-art ${product.icon === 'phone' ? 'phone-art' : ''}" data-art="${productPlatform(product)}"><span>${detailArtwork}</span><small>${escapeHTML(category)}</small></article><section class="product-detail-copy"><div class="breadcrumb"><a data-link href="/marketplace">Marketplace</a><span>/</span><span>${escapeHTML(category)}</span></div><span class="product-category">${escapeHTML(category)}</span><h2>${escapeHTML(product.name)}</h2>${rating ? `<div class="detail-rating">${rating}</div>` : ''}<div class="detail-price">${formatAmount(product.price)} ${examplePrice}${priceNote ? `<span>${priceNote}</span>` : ''}</div><p class="detail-description">${escapeHTML(product.description || 'Review service terms before continuing.')}</p><div class="detail-benefits"><span>${icon('check', 17)} ${escapeHTML(availability)}</span><span>${icon('check', 17)} Clear delivery information</span></div>${actions}<a data-link class="button button-outline" href="/marketplace">Back to marketplace</a></div>${checkoutNote ? `<p class="safe-note">${icon('shield', 16)} ${escapeHTML(checkoutNote)}</p>` : ''}</section></div>
    <section class="panel info-panel"><div><span class="eyebrow">SERVICE INFORMATION</span><h2>Before you continue</h2><p>${escapeHTML(serviceTerms)}</p></div><a data-link class="text-link" href="/support">Ask support ${icon('arrow', 15)}</a></section></div>`);
}

const AUTH_CSS = `
.lp-auth .lp-hero{min-height:calc(100vh - 80px)}
.lp-auth .lp-hero-copy{padding:56px clamp(24px,5vw,72px)}
.lp-auth-inner{width:min(100%,520px);margin:0 auto}
.lp-auth .lp-h1{font-size:clamp(2rem,3.4vw,2.8rem);margin-bottom:10px;max-width:none}
.lp-auth .lp-lead{font-size:1rem;margin-bottom:24px}
.lp-form{display:grid;gap:16px;width:100%}
.lp-row2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.lp-field{display:grid;gap:6px;font-size:.875rem;font-weight:600}
.lp-field input{width:100%;box-sizing:border-box;padding:13px 16px;border-radius:14px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font:inherit;font-weight:400;transition:border-color .2s ease,box-shadow .2s ease}
.lp-field input::placeholder{color:#b3a79b}
.lp-field input:focus{outline:none;border-color:var(--o);box-shadow:0 0 0 4px rgba(232,101,10,.16)}
.lp-between{display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:.875rem}
.lp-check{display:inline-flex;align-items:center;gap:8px;font-weight:500}
.lp-check input{accent-color:var(--o);width:16px;height:16px}
.lp-form .lp-link{font-size:.875rem}
.lp-submit{width:100%;justify-content:center;cursor:pointer;font:inherit;font-weight:600;background:var(--o);border-color:var(--o)}
.lp-submit:disabled{opacity:.6;cursor:wait;transform:none}
.lp-feedback{margin:0 0 14px;font-size:.875rem;color:#b3340a}
.lp-form .lp-feedback{margin:0}
.lp-feedback:empty{display:none}
.lp-or{display:flex;align-items:center;gap:12px;margin:22px 0 14px;color:var(--muted);font-size:.8125rem}
.lp-or::before,.lp-or::after{content:"";flex:1;height:1px;background:var(--line)}
.lp-social{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.lp-social .lp-pill{justify-content:center;cursor:pointer;font:inherit;font-weight:600}
.lp-switch{margin:22px 0 0;font-size:.9375rem;color:var(--muted)}
.lp-switch a{color:var(--o);font-weight:700;text-decoration:none}
.lp-switch a:hover{text-decoration:underline;text-underline-offset:4px}

/* left brand panel */
.lp-brand{position:relative;overflow:hidden;min-height:calc(100vh - 80px);display:flex;flex-direction:column;justify-content:space-between;gap:32px;padding:48px clamp(24px,5vw,64px);color:#fff;background:linear-gradient(135deg,#ffb067 0%,#f47a1f 38%,#d9560a 72%,#a93f05 100%)}
.lp-brand::before,.lp-brand::after{content:"";position:absolute;border-radius:50%;filter:blur(60px);pointer-events:none}
.lp-brand::before{width:520px;height:520px;left:-140px;top:-160px;background:rgba(255,255,255,.45);animation:lp-drift 14s ease-in-out infinite alternate}
.lp-brand::after{width:560px;height:560px;right:-180px;bottom:-220px;background:rgba(110,26,0,.55);animation:lp-drift 17s ease-in-out infinite alternate-reverse}
.lp-brand>*{position:relative;z-index:1}
.lp-brand-deco{position:absolute!important;inset:0;z-index:0!important;pointer-events:none}
.lp-ring2{position:absolute;border-radius:50%;border:1.5px solid rgba(255,255,255,.3)}
.lp-dots{position:absolute;left:40px;bottom:40px;width:150px;height:150px;opacity:.75;background-image:radial-gradient(rgba(255,255,255,.6) 1.6px,transparent 1.9px);background-size:20px 20px}
.lp-chip{position:absolute;display:inline-flex;align-items:center;gap:10px;padding:12px 18px;border-radius:999px;background:rgba(255,255,255,.22);border:1px solid rgba(255,255,255,.5);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font-weight:600;font-size:.9rem;color:#fff;box-shadow:0 20px 40px -22px rgba(70,20,0,.6)}
.lp-chip svg{flex:none}
.lp-brand-logo{align-self:flex-start;display:inline-flex;background:#fff;border-radius:16px;padding:10px 18px;box-shadow:0 18px 40px -20px rgba(70,20,0,.6)}
.lp-brand-logo .brand-logo{display:block;height:48px;width:auto;max-width:none}
.lp-brand-copy h2{margin:0 0 12px;font-size:clamp(2.6rem,4.6vw,4.2rem);line-height:1.02;letter-spacing:-.04em;font-weight:500}
.lp-brand-copy p{margin:0;max-width:24em;font-size:1.0625rem;line-height:1.6;color:rgba(255,255,255,.9)}

@media (max-width:1000px){
  .lp-auth .lp-hero{min-height:0}
  .lp-brand{min-height:0;gap:24px;padding:28px 24px 32px}
  .lp-brand-deco{display:none}
  .lp-brand-copy h2{font-size:2.2rem}
}
@media (max-width:560px){.lp-row2{grid-template-columns:1fr}.lp-social{grid-template-columns:1fr}}
`;

function ensureAuthStyles() {
  ensureLandingStyles();
  if (document.getElementById('lp-auth-styles')) return;
  const style = document.createElement('style');
  style.id = 'lp-auth-styles';
  style.textContent = AUTH_CSS;
  document.head.appendChild(style);
}

// The orange artwork panel shared by the landing hero and the login/register pages.
function heroArt() {
  const heights = [18, 24, 20, 28, 34, 30, 40, 36, 44, 52, 48, 58, 50, 62, 70, 64, 78, 72, 88, 80, 96, 100];
  const bars = heights.map((h, i) => `<i style="--h:${h}%;--i:${i}"></i>`).join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key) => `<span>${key}</span>`).join('');
  return `<div class="lp-hero-art" aria-hidden="true">
    <div class="lp-layer" style="--depth:14;left:150px;top:90px">
      <div class="lp-win lp-float">
        <div class="lp-win-bar"><i></i><i></i><i></i><span>emmyjoshlogs.com/dashboard</span></div>
        <div class="lp-win-body">
          <div class="lp-win-side"><b>Wallet</b><span>Orders</span><span>Numbers</span><span>Support</span></div>
          <div class="lp-win-main">
            <h4>Overview</h4>
            <div class="lp-stats">
              <div><small>Wallet balance</small><strong data-count="48250" data-decimals="2" data-prefix="₦">₦48,250.00</strong><em>▲ 4%</em></div>
              <div><small>Orders</small><strong data-count="126">126</strong><em>▲ 12%</em></div>
            </div>
            <div class="lp-chart-card"><small>Spending this month</small><div class="lp-bars">${bars}</div></div>
            <div class="lp-split"><span class="lp-donut"></span><div class="lp-rows"><div><span><i style="background:#e8650a"></i>Logs</span><b>₦29,400</b></div><div><span><i style="background:#ffb067"></i>Virtual numbers</span><b>₦18,850</b></div><div><span><i style="background:#ffe0c2"></i>Other</span><b>₦4,200</b></div></div></div>
          </div>
        </div>
      </div>
    </div>
    <div class="lp-layer lp-phone-layer" style="--depth:30;left:34px;top:170px">
      <div class="lp-phone lp-float lp-float-b">
        <div class="lp-phone-screen">
          <div class="lp-ph-top"><span>9:41</span><span>●●▮</span></div>
          <p class="lp-ph-title">Fund wallet</p>
          <div class="lp-ph-amount"><span class="lp-type">₦5,000</span></div>
          <div class="lp-ph-chips"><span>₦2,000</span><span>₦5,000</span><span>₦10,000</span></div>
          <p class="lp-ph-pay">Pay by bank transfer</p>
          <div class="lp-ph-btn">Continue</div>
          <div class="lp-keys">${keys}</div>
        </div>
      </div>
    </div>
    <span class="lp-example">Example data</span>
  </div>`;
}

function authPage(kind) {
  ensureAuthStyles();
  const isLogin = kind === 'login';
  const field = (label, name, attrs) => {
    if (!attrs.includes('type="password"')) return `<label class="lp-field">${label}<input name="${name}" ${attrs}></label>`;
    return `<div class="lp-field"><label for="auth-${name}">${label}</label>
      <div class="ej-password"><input id="auth-${name}" name="${name}" ${attrs} ${isLogin ? '' : 'aria-describedby="password-hint"'}>
      <button type="button" aria-label="Show ${label}">Show</button></div></div>`;
  };
  const loginFields = `
    ${field('Email, phone or username', 'identifier', 'required autocomplete="username" placeholder="Email, phone, or username"')}
    ${field('Password', 'password', 'type="password" required minlength="8" autocomplete="current-password" placeholder="Password"')}
    <div class="lp-between"><label class="lp-check"><input name="rememberMe" type="checkbox"><span>Remember me</span></label></div>
    <details class="ej-help"><summary>Need help signing in?</summary>
      <p>Try the email address or phone number you registered with. Check your password using Show. Self-service password reset is currently unavailable.</p></details>`;
  const registerFields = `
    <div class="lp-row2">
      ${field('Username', 'username', 'required minlength="3" maxlength="30" pattern="[a-zA-Z0-9_]{3,30}" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Letters, numbers, _"')}
      ${field('Full name', 'fullName', 'required autocomplete="name" placeholder="Full name"')}
    </div>
    <div class="lp-row2">
      ${field('Email address', 'email', 'type="email" required autocomplete="email" placeholder="Email address"')}
      ${field('Phone number', 'phoneNumber', 'type="tel" required autocomplete="tel" placeholder="Phone number"')}
    </div>
    <div class="lp-row2">
      ${field('Password', 'password', 'type="password" required minlength="8" autocomplete="new-password" placeholder="Password"')}
      ${field('Confirm password', 'confirmPassword', 'type="password" required minlength="8" autocomplete="new-password" placeholder="Confirm password"')}
    </div><small id="password-hint" data-password-hint aria-live="polite">Use at least 8 characters.</small>`;
  const chips = [
    ['wallet', 'Bank transfer funding', 'top:17%;right:7%', 'lp-float'],
    ['phone', 'Virtual numbers', 'top:37%;right:26%', 'lp-float lp-float-b'],
    ['shield', 'Private delivery', 'top:56%;right:8%', 'lp-float'],
  ].map(([glyph, label, pos, cls]) => `<span class="lp-chip ${cls}" style="${pos}">${icon(glyph, 18)}${label}</span>`).join('');
  return `<div class="site-public lp lp-auth">${publicHeader()}
    <section class="lp-hero">
      <aside class="lp-brand">
        <div class="lp-brand-deco" aria-hidden="true">
          <i class="lp-ring2" style="width:560px;height:560px;right:-200px;top:60px"></i>
          <i class="lp-ring2" style="width:380px;height:380px;right:-110px;top:150px"></i>
          <i class="lp-ring2" style="width:200px;height:200px;right:-20px;top:240px"></i>
          <i class="lp-dots"></i>
          ${chips}
        </div>
        <a class="lp-brand-logo" data-link href="/" aria-label="Emmyjosh Logs home">${logo()}</a>
        <div class="lp-brand-copy">
          <h2 class="lp-rv">${isLogin ? 'Welcome back' : 'Welcome'}</h2>
          <p class="lp-rv" style="--d:100ms">${isLogin ? 'Sign in to pick up where you left off. Your wallet, orders and virtual numbers are waiting.' : 'Create your account to buy logs and virtual numbers from one Naira wallet.'}</p>
        </div>
      </aside>
      <div class="lp-hero-copy">
        <div class="lp-auth-inner">
          <h1 class="lp-h1 lp-rv">${isLogin ? 'Sign in' : 'Create your <span class="lp-muted">account</span>'}</h1>
          <p class="lp-lead lp-rv" style="--d:100ms">${isLogin ? 'Enter your details to continue to your account.' : 'It takes a minute.'}</p>
          ${state.authMessage ? `<p class="lp-feedback" role="status">${escapeHTML(state.authMessage)}</p>` : ''}
          <form class="lp-form lp-rv" style="--d:180ms" data-form="${isLogin ? 'login' : 'register'}">
            ${isLogin ? loginFields : registerFields}
            <button class="lp-pill lp-submit" type="submit">${isLogin ? 'Login' : 'Register account'} ${icon('arrow', 17)}</button>
            <p class="lp-feedback" role="alert" data-feedback></p>
          </form>

          <p class="lp-switch lp-rv">${isLogin ? 'Don’t have an account?' : 'Already have an account?'} <a data-link href="${isLogin ? '/register' : '/login'}">${isLogin ? 'Register' : 'Login'}</a></p>
        </div>
      </div>
    </section>
  </div><div class="toast-slot" aria-live="polite"></div>`;
}

function walletPage() {
  const balance = getApiBase() ? state.wallet?.balance : 12500;
  const balanceCaption = !getApiBase() ? 'Preview balance' : !state.loaded.wallet ? 'Checking balance…' : state.walletStatus || 'Checking balance…';
  const transactions = state.walletRows ? mapTransactions(state.walletRows).slice(0, 3) : (getApiBase() ? [] : sampleTransactions.slice(0, 3));
  return accountShell('wallet', `${pageHeading('YOUR MONEY', 'Wallet', 'Manage bank transfers and review recent activity.')}
    <section class="wallet-layout">${balanceCard(balance, formatAmount, state.balanceHidden, balanceCaption, state.walletBusy)}<article class="panel wallet-fund-card">${getApiBase() ? `<button class="button button-outline button-small ej-refresh" type="button" data-action="refresh-wallet" ${state.walletBusy || !state.loaded.wallet ? 'disabled' : ''}>${icon('arrows', 15)} ${state.walletBusy || !state.loaded.wallet ? 'Checking…' : 'Check for deposit'}</button>` : ''}${getApiBase() && !state.accountChecked ? `<p role="status">${state.loaded.wallet && !state.walletBusy ? 'Bank details unavailable. Try checking again.' : 'Loading bank details…'}</p>` : `<div class="panel-head"><div><span class="eyebrow">FUND YOUR WALLET</span><h2>Add money to your wallet</h2></div><span class="secure-pill">${icon('bank', 15)} Bank transfer</span></div><p>${state.account ? 'A fee may apply. Check the account name before sending money. Your wallet is credited automatically once the bank confirms the payment.' : 'Get a personal bank account for your wallet. A fee may apply to deposits.'}</p>${state.account ? `<div class="account-details"><div class="account-created"><span>${icon('check', 18)} Your account is ready</span><small>Always check that the account name matches before you send money.</small></div><dl><div><dt>Bank</dt><dd>${escapeHTML(state.account.bankName || '—')}</dd></div><div><dt>Account name</dt><dd>${escapeHTML(state.account.accountName || '—')}</dd></div><div><dt>Account number</dt><dd><strong>${escapeHTML(state.account.accountNumber || '—')}</strong><button class="icon-button" data-action="copy-account" aria-label="Copy account number">${icon('copy', 17)}</button></dd></div></dl><div class="account-actions"><button class="button button-small" type="button" data-action="copy-account">${icon('copy', 15)} Copy account number</button><button class="button button-outline button-small" type="button" data-action="copy-account-details">Copy all details</button></div></div><ol class="deposit-steps"><li><b>Copy</b> the account number</li><li><b>Transfer</b> any amount from your bank app</li><li><b>Done</b> – your balance updates automatically</li></ol><p class="muted-caption">A fee may be deducted from deposits. If a transfer has not appeared after a few minutes, tap “Check for deposit” or contact support with your transfer reference.</p>` : `<form class="inline-account-form" data-form="virtual-account"><label>Phone number for your account<input name="phoneNumber" type="tel" required minlength="7" placeholder="e.g. 0810 123 4567"></label><button class="button" type="submit">Create deposit account ${icon('arrow', 16)}</button></form><p class="muted-caption">You only need to do this once. The same account is used for all your future deposits.</p>`}`}</article></section>
    <section class="panel"><div class="panel-head"><div><span class="eyebrow">RECENT ACTIVITY</span><h2>Wallet transactions</h2></div><a data-link class="text-link" href="/transactions">View all ${icon('arrow', 14)}</a></div>${transactionRows(transactions)}${getApiBase() ? '' : `<div class="preview-footnote">${icon('eye', 15)} Example wallet activity only.</div>`}</section>`);
}

// Keep the shared history limited to receipt fields, never delivery or message bodies.
function orderReceipt(item) {
  const number = item.type === 'Virtual Numbers';
  const lines = item.lines || [];
  const fact = (label, value) => value == null || value === '' ? '' :
    `<div><dt>${label}</dt><dd>${escapeHTML(value)}</dd></div>`;
  const price = value => hasBalance(value) ? formatAmount(value) : null;
  const facts = number
    ? fact('Service', item.service || item.product) + fact('Country', item.country) +
      fact('Operator', item.operator) + fact('SMS', item.messageCount == null ? 'Status unavailable' :
        item.messageCount === 0 ? 'No messages' : item.messageCount === 1 ? '1 message' : `${item.messageCount} messages`)
    : lines.length === 1 ? fact('Quantity', lines[0].quantity) + fact('Unit price', price(lines[0].unitPrice)) : '';
  const breakdown = lines.length > 1 ? `<ul>${lines.map(line =>
    `<li><span>${escapeHTML(line.name)} × ${escapeHTML(line.quantity)}</span><b>${price(line.total) || '—'}</b></li>`
  ).join('')}</ul>` : '';
  const id = number ? item.numberOrderId || item.id : item.id;
  const path = number ? '/numbers/orders/' : '/orders/';
  const label = number ? 'Number details' : item.type === 'Logs' ? 'Private delivery' : 'Order details';
  return `<div class="ej-receipt">
    <dl>${facts}${fact('Subtotal', price(item.subtotal))}${fact('Fees', price(item.fees))}</dl>
    ${breakdown}
    <div class="ej-receipt-foot"><span>Ref · ${escapeHTML(item.reference)}</span>
      ${id && getApiBase() ? `<a class="link-button" data-link href="${path}${encodeURIComponent(id)}">${label} ${icon('arrow', 15)}</a>` : ''}
    </div>
  </div>`;
}

function orderRows(orders, filter = 'All orders', expanded = false) {
  if (!orders.length) return `<div class="empty-state"><span>${icon('bag', 24)}</span><b>${filter === 'All orders' ? 'No orders yet' : 'No matching orders'}</b><p>${filter === 'All orders' ? 'Your purchases will appear here.' : 'Choose All orders to see your other purchases.'}</p></div>`;
  return `<div class="ej-orders">${orders.map(item => {
    const status = String(item.status || 'Unknown').replaceAll('_', ' ');
    const tone = /^(completed|finished|successful|received)$/i.test(status) ? 'complete'
      : /^(cancelled|canceled|failed|expired|refunded)$/i.test(status) ? 'closed' : 'pending';
    const amount = hasBalance(item.amount) ? formatAmount(item.amount) : '—';
    return `<details class="ej-order" ${expanded ? 'open' : ''}>
      <summary>
        <span class="ej-order-icon">${icon(item.type === 'Virtual Numbers' ? 'phone' : 'file', 18)}</span>
        <span class="ej-product"><b>${escapeHTML(item.product)}</b><small>${escapeHTML(item.type || 'Service')} · ${escapeHTML(item.date)}</small></span>
        <span class="ej-state ${tone}">${escapeHTML(status)}</span>
        <b class="ej-total">${amount}</b>
        <span aria-hidden="true" class="ej-chevron"></span>
      </summary>
      ${orderReceipt(item)}
    </details>`;
  }).join('')}</div>`;
}

async function readLedger(append) {
  const session=state.loaded;
  const key=session.ledger=Symbol();
  state.txBusy=true;
  state.txError='';
  try {
    const previous=append ? state.transactions||[] : [];
    const response=await api.transactions({...state.txQuery,offset:previous.length});
    if (session!==state.loaded || key!==session.ledger) return;
    state.transactions=[...new Map([...previous,...apiRows(response,'transactions')].map(item=>[item.id||item.reference,item])).values()];
    state.txMore=response.more;
  } catch(error) {
    if(session!==state.loaded || key!==session.ledger) return;
    state.txError=error.message || 'Could not load transactions. Try again.';
  } finally {
    if(session===state.loaded && key===session.ledger) {
      state.txBusy=false;
      if(location.pathname.replace(/\/$/,'')==='/transactions') render();
    }
  }
}

function transactionRows(rows) {
  return `<div class="transaction-list">${rows.map((tx) => `<div class="transaction-row"><span class="transaction-icon ${tx.direction === 'in' ? 'in' : 'out'}">${icon(tx.direction === 'in' ? 'arrows' : 'bag', 18)}</span><span class="transaction-copy"><b>${escapeHTML(tx.type)}</b><small>${escapeHTML(tx.date)} · ${escapeHTML(tx.reference)}</small></span><span class="transaction-amount ${tx.direction === 'in' ? 'positive' : ''}">${tx.direction === 'in' ? '+' : '−'}${formatAmount(tx.amount)}<small>${escapeHTML(tx.status)}</small>${getApiBase() && tx.status==='COMPLETED' ? `<button type="button" class="text-link ops-receipt" data-receipt="${escapeHTML(tx.reference)}">Receipt</button>` : ''}</span></div>`).join('')}</div>`;
}

function apiRows(result, key) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.[key])) return result[key];
  if (Array.isArray(result?.data)) return result.data;
  return [];
}

function apiDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });
}

function mapOrders(rows) {
  return rows.map((item) => {
    const lineItems = Array.isArray(item.items) ? item.items : [];
    const lines = lineItems.map(line => ({
      name: line.productNameSnapshot || line.product?.name || line.productName || line.productId || 'Item',
      quantity: line.quantity ?? 1,
      total: line.lineTotal,
      unitPrice: line.unitPrice,
    }));
    const names = lines.map(line => line.name);
    const categories = lineItems.map((line) => line.product?.category?.slug || line.categorySlug || line.productCategorySlug).filter(Boolean);
    const kind = String(item.type || '').toLowerCase().replace(/[ _]+/g, '-');
    const numberType = categories.includes('virtual-numbers') || ['virtual-number','virtual-numbers'].includes(kind) || Boolean(item.numberOrderId);
    const logType = categories.includes('logs') || ['log','logs'].includes(kind);
    const session = item.session || {};
    const messages = Array.isArray(session.messages) ? session.messages : null;
    return {
      id: item.id,
      reference: item.orderReference || item.reference || item.id || '—',
      product: names.join(', ') || item.product || `Order ${item.orderReference || item.reference || item.id || ''}`.trim(),
      type: numberType ? 'Virtual Numbers' : logType ? 'Logs' : item.type || 'Service',
      date: apiDate(item.createdAt || item.date),
      status: item.providerState || item.state || item.status || '—',
      amount: item.total ?? item.amount ?? item.totalAmount,
      fees: item.fees,
      subtotal: item.subtotal,
      numberOrderId: item.numberOrderId || (numberType ? item.orderId : null),
      service: session.serviceName || session.service || item.service || item.requestPayload?.service,
      country: session.country || item.country || item.requestPayload?.country,
      operator: session.operator || item.operator,
      messageCount: messages ? messages.length : Number.isSafeInteger(item.messageCount) ? item.messageCount : null,
      lines,
    };
  });
}

function mapTransactions(rows) {
  return rows.map((item) => {
    const rawType = String(item.type || item.kind || 'Transaction').toUpperCase();
    const incoming = /CREDIT|DEPOSIT|REFUND/.test(rawType) && !/DEBIT/.test(rawType);
    const labels = { WALLET_CREDIT: 'Wallet deposit', PURCHASE_DEBIT: 'Marketplace purchase', REFUND_CREDIT: 'Refund' };
    return {
      type: labels[rawType] || rawType.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
      date: apiDate(item.createdAt || item.date),
      reference: item.reference || item.transactionReference || item.id || '—',
      amount: item.amount ?? item.value ?? 0,
      status: item.status || '—',
      direction: incoming ? 'in' : 'out',
      kind: /REFUND/.test(rawType) ? 'Refunds' : (incoming ? 'Credits' : 'Purchases'),
      ts: Date.parse(item.createdAt || item.date) || 0,
    };
  });
}

// Only plain web links may become buttons; anything else (javascript:, data:, …) is dropped.
function safeExternalUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return ['https:', 'http:'].includes(url.protocol) ? url.toString() : '';
  } catch { return ''; }
}

function mapNotifications(rows) {
  return rows.map((item) => {
    const type = String(item.type || '').toLowerCase();
    const linkUrl = safeExternalUrl(item.linkUrl);
    return {
      linkUrl,
      linkLabel: linkUrl ? String(item.linkLabel || 'Open link') : '',
      linkKind: linkUrl ? String(item.linkKind || 'LINK').toUpperCase() : '',
      id: item.id || item.notificationId || '',
      title: item.title || 'Account update',
      body: item.body || item.message || 'Open your account for more information.',
      read: Boolean(item.read ?? item.isRead ?? item.readAt),
      time: item.time || apiDate(item.createdAt),
      tone: item.tone || (type.includes('deposit') || type.includes('wallet') ? 'green' : type.includes('support') ? 'brown' : ''),
      icon: item.icon || (type.includes('deposit') || type.includes('wallet') ? 'wallet' : type.includes('support') ? 'help' : 'megaphone'),
    };
  });
}

function ordersPage() {
  const filters = ['All orders', 'Logs', 'Virtual Numbers'];
  const orders = state.orders ?? (getApiBase() ? [] : sampleOrders);
  const activeFilter = state.orderFilter || 'All orders';
  const mappedOrders = mapOrders(orders);
  const visibleOrders = activeFilter === 'All orders' ? mappedOrders : mappedOrders.filter((item) => item.type === activeFilter);
  const categoryMetadataMissing = getApiBase() && mappedOrders.some((item) => item.type === 'Service');
  const waiting = getApiBase() && state.orders === null;
  const content = waiting
    ? `<p role="status">${state.authMessage ? 'Could not load your orders.' : 'Loading orders…'}</p>`
    : orderRows(visibleOrders, activeFilter, true);
  return accountShell('orders', `${pageHeading('ORDER HISTORY', 'My Orders', 'Your receipts and latest order status.')}
    <section class="panel ej-history">
      <div class="ej-filters" role="group" aria-label="Filter orders">${filters.map(filter => {
        const count = filter === 'All orders' ? mappedOrders.length : mappedOrders.filter(order => order.type === filter).length;
        return `<button type="button" aria-pressed="${filter === activeFilter}" data-action="order-filter" data-filter="${filter}">${filter}${waiting ? '' : ` <small>${count}</small>`}</button>`;
      }).join('')}</div>
      ${categoryMetadataMissing ? '<p class="muted-caption">Uncategorised purchases appear under All orders.</p>' : ''}
      ${content}
      ${getApiBase() ? '' : '<div class="preview-footnote">Sample orders</div>'}
    </section>`);
}

function orderDetailPage(id) {
  const order = state.orderDetail;
  const title = order?.items?.map((item) => item.product?.name || item.productNameSnapshot || item.productId).filter(Boolean).join(', ') || order?.orderReference || order?.id || 'Order details';
  const status = order?.providerState || order?.state || order?.status || 'Loading';
  const delivery = state.delivery;
  const canReveal = String(order?.status || '').toUpperCase() === 'COMPLETED';
  if (!state.user) return accountShell('orders', `${pageHeading('ORDER DETAILS', 'Order details', 'Sign in to view a private order.') }<section class="panel"><div class="empty-state"><span>${icon('user', 24)}</span><b>Sign in required</b><p>Order details and delivery are never shown to a signed-out visitor.</p><a class="button button-small" href="/login" data-link>Sign in</a></div></section>`);
  if (!order && state.authMessage) return accountShell('orders', `${pageHeading('ORDER DETAILS', 'Order unavailable', 'We couldn’t find this order on your account.')}<div class="preview-notice" role="alert">${icon('warning', 17)}<span>${escapeHTML(state.authMessage)}</span><a data-link href="/orders">Back to orders</a></div>`);
  const deliveryModal = state.deliveryModalOpen ? `<div class="delivery-modal-backdrop" data-action="close-delivery-modal"><section class="delivery-modal" role="dialog" aria-modal="true" aria-labelledby="delivery-modal-title" aria-describedby="delivery-modal-description"><header class="delivery-modal-header"><div><span class="eyebrow">PRIVATE ORDER DELIVERY</span><h2 id="delivery-modal-title">Your purchased logs</h2></div><button class="delivery-modal-close" type="button" data-action="close-delivery-modal" aria-label="Close delivery details">${icon('x', 19)}</button></header><p id="delivery-modal-description" class="delivery-modal-intro">These details belong to your completed order. Keep them private.</p>${state.deliveryLoading ? `<div class="delivery-modal-state"><span class="delivery-spinner"></span><b>Retrieving your delivery…</b><small>Checking your order.</small></div>` : state.deliveryError ? `<div class="delivery-modal-error" role="alert"><b>Could not reveal delivery</b><p>${escapeHTML(state.deliveryError)}</p><button class="button button-outline button-small" data-action="reveal-delivery" data-id="${escapeHTML(id)}">Try again</button></div>` : `<div class="delivery-modal-content">${delivery?.lines?.length ? delivery.lines.map((line, index) => `<article class="delivery-line"><span class="delivery-line-label">${delivery.lines.length > 1 ? `LOG ${index + 1}` : 'DELIVERY DETAILS'}</span><pre>${escapeHTML(line)}</pre></article>`).join('') : '<div class="delivery-modal-state"><b>No delivery details returned</b><small>Please contact support if you believe this is an error.</small></div>'}</div>${delivery?.lines?.length ? `<footer class="delivery-modal-footer"><button class="button" data-action="copy-delivery">${icon('copy', 16)} Copy details</button><small>Details are kept in memory only and cleared when you leave this order or sign out.</small></footer>` : ''}`}</section></div>` : '';
  return accountShell('orders', `${pageHeading('ORDER DETAILS', 'Order details', 'Private order information is loaded only for the signed-in owner.')}
    <section class="panel order-detail-panel"><div class="panel-head"><div><span class="eyebrow">PRIVATE ORDER</span><h2>${escapeHTML(title)}</h2></div><span class="status-pill ${String(status).toLowerCase()}">${escapeHTML(status)}</span></div>${order ? `<dl class="number-order-meta ej-facts"><div><dt>Placed</dt><dd>${escapeHTML(apiDate(order.createdAt))}</dd></div><div><dt>Total</dt><dd>${formatAmount(order.total ?? order.amount ?? order.totalAmount ?? 0)}</dd></div><div><dt>Reference</dt><dd>${escapeHTML(order.orderReference || order.reference || order.id || id)}</dd></div></dl>${canReveal ? `<div class="empty-state"><span>${icon('shield', 24)}</span><b>Your delivery is ready</b><p>Reveal the logs you purchased in a secure window. Delivery details are not saved in your browser storage.</p><button class="button" data-action="reveal-delivery" data-id="${escapeHTML(id)}">${icon('eye', 16)} Reveal purchased logs</button></div>` : `<div class="empty-state"><span>${icon('clock', 24)}</span><b>Delivery is not available</b><p>${escapeHTML(order.providerState === 'RECONCILIATION' ? 'Your order is still being checked. Keep this order and wait for administrator reconciliation; do not place another order.' : 'Delivery can be revealed only after your order is complete.')}</p>${order.providerState && !['COMPLETED', 'FAILED', 'REFUNDED', 'CANCELLED', 'CANCELED'].includes(String(order.providerState).toUpperCase()) ? `<button class="button button-outline" data-action="order-refresh" data-id="${escapeHTML(id)}">Refresh order status</button>` : ''}</div>`}<div class="detail-actions"><a class="button button-outline" href="/orders" data-link>Back to orders</a></div>` : `<div class="empty-state"><span>${icon('clock', 24)}</span><b>Loading order…</b><p>Requesting owner-only order data.</p></div>`}</section>${deliveryModal}`);
}

function numbersPage() { return renderNumbersPage({ state, pageHeading, accountShell, icon }); }
function numberOrderPage() { return renderNumberOrderPage({ state, pageHeading, accountShell, icon }); }

const TX_FILTERS = ['All', 'Credits', 'Purchases', 'Refunds'];

function transactionsPage() {
  const all = mapTransactions(state.transactions ?? (getApiBase() ? [] : sampleTransactions));
  const filter = TX_FILTERS.includes(state.txFilter) ? state.txFilter : 'All';
  const status = state.txStatus || 'All';
  const sort = state.txSort === 'old' ? 'old' : 'new';
  const statuses = ['All', ...new Set(all.map((tx) => String(tx.status)).filter((value) => value && value !== '—'))];
  const rows = all
    .filter((tx) => (filter === 'All' || tx.kind === filter) && (status === 'All' || String(tx.status) === status))
    .sort((a, b) => (sort === 'old' ? a.ts - b.ts : b.ts - a.ts));
  const activeCount = (status !== 'All' ? 1 : 0) + (sort !== 'new' ? 1 : 0);
  const count = (name) => (name === 'All' ? all.length : all.filter((tx) => tx.kind === name).length);
  const chips = TX_FILTERS.map((name) => `<button class="chip ${name === filter ? 'active' : ''}" type="button" aria-pressed="${name === filter}" data-action="tx-filter" data-filter="${name}">${name} <small>${count(name)}</small></button>`).join('');
  const panel = state.txFilterOpen ? `<div class="tx-filter-panel"><div><b>Status</b><div class="filter-chips">${statuses.map((value) => `<button class="chip ${value === status ? 'active' : ''}" type="button" data-action="tx-status" data-value="${escapeHTML(value)}">${escapeHTML(value)}</button>`).join('')}</div></div><div><b>Order</b><div class="filter-chips"><button class="chip ${sort === 'new' ? 'active' : ''}" type="button" data-action="tx-sort" data-value="new">Newest first</button><button class="chip ${sort === 'old' ? 'active' : ''}" type="button" data-action="tx-sort" data-value="old">Oldest first</button></div></div><button class="link-button" type="button" data-action="tx-reset">Clear filters</button></div>` : '';
  const body = rows.length
    ? transactionRows(rows)
    : `<div class="empty-state"><span>${icon('filter', 24)}</span><b>${all.length ? 'No transactions match' : 'No transactions yet'}</b><p>${all.length ? 'Try a different filter.' : 'Your deposits and purchases will appear here.'}</p>${all.length ? '<button class="button button-small" type="button" data-action="tx-reset">Clear filters</button>' : ''}</div>`;
  return accountShell('transactions', `${pageHeading('WALLET LEDGER', 'Transaction history', 'A clear record of wallet credits, purchases, and other account activity.')}
    <section class="panel"><div class="panel-head"><div><span class="eyebrow">YOUR WALLET</span><h2>Transactions</h2></div><button class="button button-outline button-small" type="button" aria-expanded="${Boolean(state.txFilterOpen)}" data-action="filter-transactions">${icon('filter', 16)} Filter${activeCount ? ` (${activeCount})` : ''}</button></div>${getApiBase() ? `<form class="ops-search" data-ledger><label>Reference or description<input name="q" maxlength="120" type="search" value="${escapeHTML(state.txQuery?.q||'')}"></label><label>From (WAT)<input type="date" name="from" value="${escapeHTML(state.txQuery?.from||'')}"></label><label>To (WAT)<input type="date" name="to" value="${escapeHTML(state.txQuery?.to||'')}"></label><button class="button button-small">Search</button><button type="button" class="text-link" data-action="tx-reset">Reset</button></form>` : ''}${panel}<div class="filter-chips" role="group" aria-label="Transaction type">${chips}</div>${state.txError ? '<p role="alert">'+escapeHTML(state.txError)+'</p>' : ''}${state.txBusy || (getApiBase() && !state.transactions && !state.txError) ? '<div class="ops-skeleton" role="status" aria-label="Loading transactions"></div>' : body}${state.txMore && !state.txBusy ? '<button class="text-link" data-ledger-more>Load more transactions</button>':''}${getApiBase() ? '' : `<div class="preview-footnote">${icon('eye', 15)} Preview only. These transactions are examples.</div>`}</section>`);
}

const profileTabs = [
  ['personal', 'Personal info', 'user'],
  ['security', 'Security', 'shield'],
  ['notifications', 'Notifications', 'bell'],
];

function bindProfileTabs() {
  const list = app.querySelector('[data-profile-tabs]');
  if (!list) return;
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  function select(tab) {
    tabs.forEach(button => {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
    });
    // Keep the current form nodes and scroll position while switching sections.
    history.replaceState(history.state, '', '#' + tab.dataset.section);
    tab.focus({ preventScroll: true });
  }
  tabs.forEach((button, index) => {
    button.addEventListener('click', () => select(button));
    button.addEventListener('keydown', event => {
      const keys = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(tabs[(keys[event.key] + tabs.length) % tabs.length]);
    });
  });
}

function profilePage() {
  const active = profileTabs.find(([key]) => '#' + key === window.location.hash)?.[0] || 'personal';
  const panelAttrs = key => `id="settings-${key}" role="tabpanel" aria-labelledby="tab-${key}" tabindex="0" ${active === key ? '' : 'hidden'}`;
  const user = state.profile || state.user || (!state.signedOut && !getApiBase() ? sampleUser : {});
  return accountShell('profile', `${pageHeading('ACCOUNT SETTINGS', 'Profile & settings', 'Manage your personal details, security, and notification preferences.')}
    <div class="ej-settings">
      <div data-profile-tabs class="ej-settings-tabs" role="tablist" aria-label="Profile settings">
        ${profileTabs.map(([key, label, glyph]) => `<button type="button" role="tab" id="tab-${key}" data-section="${key}"
          aria-controls="settings-${key}" aria-selected="${active === key}" tabindex="${active === key ? 0 : -1}">${icon(glyph, 18)}<span>${label}</span></button>`).join('')}
      </div>
      <div class="settings-content">
      <section class="panel settings-panel" ${panelAttrs('personal')}><div class="panel-head"><div><span class="eyebrow">YOUR PROFILE</span><h2>Personal information</h2></div><span class="avatar avatar-large">${escapeHTML((user.fullName || 'H').slice(0, 1))}</span></div><form class="stack-form form-two-col" data-form="profile"><label>Full name<input name="fullName" required value="${escapeHTML(user.fullName || '')}"></label><label>Email address<input name="email" type="email" value="${escapeHTML(user.email || '')}" readonly></label><label>Phone number<input name="phoneNumber" type="tel" value="${escapeHTML(user.phoneNumber || '')}"></label><div class="form-end"><button class="button button-small" type="submit">Update profile</button></div></form></section>
      <section class="panel settings-panel" ${panelAttrs('security')}><div class="panel-head"><div><span class="eyebrow">ACCOUNT SECURITY</span><h2>Change password</h2></div>${icon('shield', 22, 'panel-head-icon')}</div><form class="stack-form form-two-col" data-form="password"><label>Current password<input name="currentPassword" type="password" required autocomplete="current-password"></label><label>New password<input name="newPassword" type="password" required minlength="8" autocomplete="new-password"></label><div class="form-end"><button class="button button-small" type="submit">Update password</button></div></form><details class="ops-block"><summary>Recent successful logins</summary>${state.logins?.map(e=>'<p>'+escapeHTML(new Date(e.createdAt).toLocaleString('en-NG'))+'</p>').join('') || (state.logins ? 'No recorded logins yet.' : 'Login history unavailable.')}</details></section>
      <section class="panel settings-panel" ${panelAttrs('notifications')}><div class="panel-head"><div><span class="eyebrow">PREFERENCES</span><h2>Notifications</h2></div></div><label class="preference-row"><span><b>Account and order updates</b><small>Important changes to orders, wallet and security.</small></span><input type="checkbox" checked disabled aria-label="Account and order updates"></label><p class="preview-footnote">Notification preferences can’t be changed here yet.</p></section>

    </div></div>`);
}

const NOTIF_CSS = `
.notif-link-btn{display:inline-flex;align-items:center;gap:8px;margin-top:12px;padding:10px 18px;border-radius:999px;background:#e8650a;color:#fff!important;font-weight:700;font-size:.875rem;text-decoration:none;box-shadow:0 10px 22px -12px rgba(0,0,0,.45);transition:transform .2s ease,filter .2s ease}
.notif-link-btn:hover{transform:translateY(-2px);filter:brightness(1.05)}
.notif-link-btn:focus-visible{outline:3px solid #e8650a;outline-offset:3px}
.notif-link-whatsapp{background:#25d366}
.notif-link-telegram{background:#229ed9}
`;
function ensureNotifStyles() {
  if (document.getElementById('notif-styles')) return;
  const style = document.createElement('style');
  style.id = 'notif-styles';
  style.textContent = NOTIF_CSS;
  document.head.appendChild(style);
}

function notificationsPage() {
  ensureNotifStyles();
  const notices = state.notifications !== null ? mapNotifications(state.notifications) : (getApiBase() ? [] : sampleNotifications);
  return accountShell('notifications', `${pageHeading('ACCOUNT UPDATES', 'Notifications', 'Stay up to date with orders, wallet activity, and support.')}
    <section class="panel"><div class="panel-head"><div><span class="eyebrow">YOUR ACTIVITY</span><h2>Notifications</h2></div><button class="link-button" data-action="mark-all">Mark all as read</button></div><div class="notification-list">${notices.map((item) => `<article class="notification-item ${item.read ? 'read' : 'unread'}"><span class="notification-icon ${item.tone}">${icon(item.icon, 20)}</span><div class="notification-copy"><b>${escapeHTML(item.title)}</b><p>${escapeHTML(item.body)}</p>${item.linkUrl ? `<a class="notif-link-btn notif-link-${escapeHTML(item.linkKind.toLowerCase())}" href="${escapeHTML(item.linkUrl)}" target="_blank" rel="noopener noreferrer" data-notif-link="${escapeHTML(item.id)}">${icon(item.linkKind === 'WHATSAPP' ? 'whatsapp' : item.linkKind === 'TELEGRAM' ? 'telegram' : 'link', 16)} ${escapeHTML(item.linkLabel)}</a>` : ''}<small>${escapeHTML(item.time)} · ${item.read ? 'Read' : 'Unread'}</small></div><button class="link-button" data-action="mark-one" data-id="${escapeHTML(item.id)}">${item.read ? 'Read' : 'Mark read'}</button></article>`).join('') || `<div class="empty-state"><span>${icon('bell', 24)}</span><b>No notifications</b><p>There are no customer updates to show.</p></div>`}</div>${getApiBase() ? '' : `<div class="preview-footnote">${icon('eye', 15)} Example notifications only.</div>`}</section>`);
}

function supportPage() {
  return `<div class="site-public">${publicHeader()}<main class="support-page page-wrap">${previewNotice()}<section class="support-hero" id="about"><div><span class="eyebrow">ABOUT EMMYJOSH LOGS</span><h1>Digital services,<br><span>made clearer.</span></h1><p>Emmyjosh Logs Marketplace brings together lawful digital services and account tools in a straightforward experience.</p><a data-link class="button" href="/marketplace">Explore marketplace ${icon('arrow', 17)}</a></div><div class="support-brand-visual">${logo('support-logo')}<span>YOUR TRUSTED LOGS &amp; VIRTUAL NUMBER HUB</span><div class="support-swoosh"></div></div></section><section class="support-content-grid"><article class="panel" id="contact"><div class="panel-head"><div><span class="eyebrow">WE’RE HERE TO HELP</span><h2>Contact support</h2></div>${icon('help', 23, 'panel-head-icon')}</div><p>Send a question or tell us what you need help with. Sign in to send a ticket. Never share passwords or verification codes.</p><form class="stack-form" data-form="support"><label>Order reference (optional)<input name="orderReference" maxlength="120" placeholder="From your order history"></label><label>Screenshot (optional)<input type="file" name="screenshot" accept="image/jpeg,image/png,image/webp"><small>Up to 6 MB. Hide passwords, codes and payment details first.</small></label><label>Subject<input name="subject" required minlength="3" maxlength="160" placeholder="How can we help?"></label><label>Message<textarea name="body" required minlength="3" maxlength="4000" rows="5" placeholder="Share a few details…"></textarea></label><button class="button" type="submit">Send support request ${icon('arrow', 17)}</button><p class="form-feedback" data-feedback></p></form></article><aside class="policy-panel"><span class="eyebrow">HELPFUL INFORMATION</span><a id="terms" href="#terms">Terms of service <small>Content pending</small><span>›</span></a><a id="privacy" href="#privacy">Privacy policy <small>Content pending</small><span>›</span></a><a id="refunds" href="#refunds">Refund information <small>Content pending</small><span>›</span></a><p id="password">Self-service password reset is currently unavailable.</p><div class="policy-note">${icon('shield', 18)}<p>Payment questions are reviewed against confirmed payment records.</p></div></aside></section></main>${siteFooter()}</div><div class="toast-slot" aria-live="polite"></div>`;
}

function adminSidebar(active) {
  const items = [
    ['dashboard', 'Overview', '/admin', 'home'], ['customers', 'Customers', '/admin/customers', 'user'],
    ['products', 'Products', '/admin/products', 'grid'], ['categories', 'Categories', '/admin/categories', 'grid'],
    ['pricing', 'Pricing rules', '/admin/pricing', 'wallet'],
    ['inventory', 'Inventory', '/admin/inventory', 'file'],
    ['orders', 'Orders', '/admin/orders', 'bag'], ['transactions', 'Transactions', '/admin/transactions', 'arrows'],
    ['accounts', 'Virtual accounts', '/admin/virtual-accounts', 'wallet'], ['notifications', 'Notifications', '/admin/notifications', 'bell'],
    ['support', 'Support', '/admin/support', 'help'], ['audit', 'Audit logs', '/admin/audit-logs', 'shield'], ['settings', 'Settings', '/admin/settings', 'settings'],
  ];
  return `<aside class="app-sidebar admin-sidebar ${state.menuOpen ? 'open' : ''}"><a data-link class="sidebar-brand" href="/admin">${logo('sidebar-logo')}</a><span class="sidebar-label">ADMINISTRATION</span><nav>${items.map(([id, label, href, glyph]) => `<a data-link class="sidebar-link ${active === id ? 'active' : ''}" href="${href}">${icon(glyph, 18)}<span>${label}</span></a>`).join('')}</nav><div class="sidebar-bottom"><a data-link class="sidebar-link" href="/dashboard">${icon('user', 18)}<span>Customer view</span></a><a data-link class="sidebar-link logout-link" href="/">${icon('logout', 18)}<span>Exit admin preview</span></a></div></aside>`;
}

function adminShell(active, content) {
  return `<div class="app-shell admin-shell">${adminSidebar(active)}<div class="app-main">${userTopbar()}<main class="app-content">${previewNotice()}<div class="admin-preview-banner">${icon('eye', 17)} <span>Admin preview only. Every administrator action must be protected by backend role checks and audit logging.</span></div>${content}</main></div></div><div class="toast-slot" aria-live="polite"></div>`;
}

function adminPage(route) {
  const last = route.split('/').filter(Boolean).at(-1) || 'admin';
  if (last === 'admin') return adminShell('dashboard', `${pageHeading('ADMINISTRATION', 'Overview', 'Marketplace activity and operational overview.')}
    <div class="metrics-grid admin-metrics">${metricCard('user', 'Customers', '248', 'Example count', 'orange')}${metricCard('bag', 'Orders', '612', 'Example count', 'brown')}${metricCard('wallet', 'Revenue', formatNaira(1845000), 'Example total', 'green')}${metricCard('help', 'Open support', '7', 'Example queue', 'yellow')}</div>
    <section class="content-grid two-col"><article class="panel"><div class="panel-head"><div><span class="eyebrow">RECENT ACTIVITY</span><h2>Admin activity</h2></div><a data-link class="text-link" href="/admin/audit-logs">Audit logs ${icon('arrow', 14)}</a></div><div class="admin-activity">${sampleAdmin.events.map((event) => `<div><span class="activity-dot"></span><p><b>${escapeHTML(event.action)}</b><small>${escapeHTML(event.actor)} · ${escapeHTML(event.date)}</small></p></div>`).join('')}</div></article><article class="panel admin-shortcuts"><div class="panel-head"><div><span class="eyebrow">MANAGE</span><h2>Quick links</h2></div></div><a data-link href="/admin/products">Review products ${icon('arrow', 15)}</a><a data-link href="/admin/orders">Open order queue ${icon('arrow', 15)}</a><a data-link href="/admin/support">Respond to support ${icon('arrow', 15)}</a><a data-link href="/admin/virtual-accounts">Virtual account status ${icon('arrow', 15)}</a></article></section>`);

  const config = {
    customers: ['CUSTOMER RECORDS', 'Customers', 'Search and review customer accounts.'],
    products: ['CATALOGUE', 'Products', 'Create and manage lawful marketplace products.'],
    categories: ['TAXONOMY', 'Categories', 'Review the two approved marketplace categories.'],
    inventory: ['STOCK CONTROL', 'Inventory', 'Review availability and inventory state.'],
    orders: ['FULFILMENT', 'Orders', 'Review orders and their current processing status.'],
    transactions: ['WALLET LEDGER', 'Transactions', 'Review financial records; corrections should remain auditable.'],
    'virtual-accounts': ['PAYMENT OPERATIONS', 'Virtual accounts', 'Review account status and references.'],
    notifications: ['CUSTOMER UPDATES', 'Notifications', 'Prepare relevant system notices for customers.'],
    support: ['CUSTOMER CARE', 'Support tickets', 'Review open support requests and replies.'],
    'audit-logs': ['ACCOUNTABILITY', 'Audit logs', 'Review sensitive administrator actions.'],
    settings: ['PLATFORM', 'Settings', 'Review platform-level configuration.'],
  }[last] || ['ADMINISTRATION', 'Admin page', 'Manage marketplace operations.'];
  return adminShell(last, `${pageHeading(...config)}${adminDataPanel(last)}`);
}

function adminDataPanel(section) {
  const links = {
    customers: ['Name', 'Email', 'Status', 'Wallet'],
    products: ['Product', 'Category', 'Price', 'Availability'],
    categories: ['Category', 'Slug', 'Status', 'Scope'],
    inventory: ['Reference', 'Product', 'Status', 'Updated'],
    orders: ['Reference', 'Customer', 'Status', 'Amount'],
    transactions: ['Reference', 'Type', 'Status', 'Amount'],
    'virtual-accounts': ['Customer', 'Bank', 'Account status', 'Currency'],
    notifications: ['Title', 'Audience', 'Status', 'Date'],
    support: ['Ticket', 'Customer', 'Status', 'Updated'],
    'audit-logs': ['Action', 'Actor', 'Target', 'Timestamp'],
    settings: ['Setting', 'Current value', 'Scope', 'Status'],
  };
  const headers = links[section] || ['Item', 'Type', 'Status', 'Date'];
  let rows;
  if (section === 'categories') rows = [['Logs', 'logs', 'Approved', 'Preview only'], ['Virtual Numbers', 'virtual-numbers', 'Approved', 'Preview only']];
  else if (section === 'customers') rows = sampleAdmin.customers.map((x) => [x.name, x.email, x.status, formatNaira(x.balance)]);
  else if (section === 'audit-logs') rows = sampleAdmin.events.map((x) => [x.action, x.actor, 'Example', x.date]);
  else if (section === 'products') rows = sampleProducts.slice(0, 4).map((x) => [x.name, x.category, formatAmount(x.price), x.available ? 'Example stock' : 'Unavailable']);
  else if (section === 'orders') rows = sampleOrders.map((x) => [x.reference, sampleUser.fullName, x.status, formatAmount(x.amount)]);
  else if (section === 'transactions') rows = sampleTransactions.map((x) => [x.reference, x.type, x.status, formatAmount(x.amount)]);
  else if (section === 'inventory') rows = sampleProducts.slice(0, 4).map((x, i) => [`DEMO-STOCK-${100 + i}`, x.name, x.available ? 'Example available' : 'Unavailable', 'Preview data']);
  else if (section === 'virtual-accounts') rows = [['No live accounts', '—', 'Not connected', 'NGN']];
  else if (section === 'notifications') rows = sampleNotifications.map((x) => [x.title, 'Example audience', 'Draft preview', x.time]);
  else if (section === 'support') rows = [['No live tickets', 'Preview customer', 'Waiting for data', '—']];
  else rows = [['Connection', 'Not configured', 'Preview only', '—'], ['Payments', '—', 'Contract needs verification', '—']];
  return `<section class="panel admin-table-panel"><div class="panel-head"><div><span class="eyebrow">${section.toUpperCase().replaceAll('-', ' ')}</span><h2>${headers[0]} and records</h2></div>${section === 'products' ? '<button class="button button-small" data-action="admin-create">' + icon('plus', 16) + ' Add product</button>' : '<button class="button button-outline button-small" data-action="admin-export">' + icon('filter', 16) + ' Filter</button>'}</div><div class="table-wrap"><table class="data-table"><thead><tr>${headers.map((head) => `<th>${escapeHTML(head)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHTML(cell)}</td>`).join('')}<td><button class="link-button" data-action="admin-review">Review</button></td></tr>`).join('')}</tbody></table></div><div class="preview-footnote">${icon('eye', 15)} Preview records only. Persistence requires administrator access.</div></section>`;
}

function render() {
  const route = window.location.pathname.replace(/\/$/, '') || '/';
  if (!route.startsWith('/product/')) {
    for (const key of Object.keys(state.loaded)) {
      if (state.loaded[key] === 'failed' && /^(own-)?product:/.test(key)) delete state.loaded[key];
    }
  }
  if (!route.startsWith('/numbers/orders/')) {
    state.numberRequest = null;
    state.numberUpdatesPaused = false;
    state.numberOrderLoading = false;
  }
  const PROTECTED_ROUTES = ['/dashboard', '/wallet', '/orders', '/numbers', '/transactions', '/profile', '/notifications'];
  if (!state.user?.id && (PROTECTED_ROUTES.includes(route) || route.startsWith('/orders/') || route.startsWith('/numbers/orders/'))) {
    state.authMessage = state.authMessage || 'Please sign in to continue.';
    history.replaceState({}, '', `/login?next=${encodeURIComponent(route + window.location.search)}`);
    return render();
  }
  const query = new URLSearchParams(window.location.search);
  document.title = route === '/' ? 'Emmyjosh Logs Marketplace' : `${route.split('/').filter(Boolean).at(-1)?.replaceAll('-', ' ') || 'Marketplace'} · Emmyjosh Logs`;
  const managedAdminRoutes = ['/admin/support','/admin/activity','/admin/backups','/admin', '/admin/login', '/admin/products', '/admin/pricing', '/admin/inventory', '/admin/users', '/admin/orders', '/admin/sold-logs', '/admin/checkout', '/admin/notifications', '/admin/supplier', '/admin/audit-logs'];
  if (route.startsWith('/admin/') && !managedAdminRoutes.includes(route)) {
    history.replaceState({}, '', '/admin/login');
    return render();
  }
  if (managedAdminRoutes.includes(route)) {
    void mountAdminTools(app, { route, navigate, icon, logo, escapeHTML, toast });
    return;
  }
  app.__adminToolsMount = null;
  if (route === '/numbers' && getApiBase() && state.user && !state.loaded.numbers && !state.numberLoading) {
    void loadNumbersCatalog();
    return;
  }
  if (route === '/') app.innerHTML = landingPage();
  else if (route === '/login') app.innerHTML = authPage('login');
  else if (route === '/register') app.innerHTML = authPage('register');
  else if (route === '/dashboard') app.innerHTML = dashboardPage();
  else if (route === '/marketplace') app.innerHTML = marketplacePage();
  else if (route.startsWith('/product/')) app.innerHTML = productPage(route.slice('/product/'.length));
  else if (route === '/wallet') app.innerHTML = walletPage();
  else if (route === '/orders') app.innerHTML = ordersPage();
  else if (route.startsWith('/orders/')) app.innerHTML = orderDetailPage(route.slice('/orders/'.length));
  else if (route === '/numbers') app.innerHTML = numbersPage();
  else if (route.startsWith('/numbers/orders/')) app.innerHTML = numberOrderPage();
  else if (route === '/transactions') app.innerHTML = transactionsPage();
  else if (route === '/profile') app.innerHTML = profilePage();
  else if (route === '/notifications') app.innerHTML = notificationsPage();
  else if (route === '/support') { app.innerHTML = supportPage(); app.querySelector('.support-page')?.insertAdjacentHTML('beforeend', supportTicketHistoryPanel()); }
  else if (route === '/admin' || route.startsWith('/admin/')) app.innerHTML = adminPage(route);
  else app.innerHTML = `<div class="not-found"><a data-link href="/">${logo()}</a><h1>Page not found</h1><p>That page isn’t available.</p><a data-link class="button" href="/">Return home ${icon('arrow', 16)}</a></div>`;
  const dataField=ACCOUNT_DATA_KEYS[route];
  if(dataField && route!=='/transactions' && state.user && getApiBase() && state[dataField]==null && !state.apiMessage) {
    const panel=app.querySelector('.app-content .panel, .support-page .notification-list');
    if(panel) panel.insertAdjacentHTML('afterbegin','<div class="ops-skeleton" role="status" aria-label="Loading account data"></div>');
  }
  bindEvents();
  if (['/', '/login', '/register'].includes(route)) initLanding();
  if ((route === '/' || route === '/marketplace') && !state.ownProductsLoaded) {
    state.ownProductsLoaded = true;
    void loadOwnCatalog();
  }
  if (route.startsWith('/product/ejl_')) void loadOwnProduct(route.slice('/product/'.length));
  if ((route === '/' || route === '/marketplace') && getApiBase()) {
    const sort = query.get('sort') || 'popular';
    const key = `${query.get('q') || ''}|${query.get('category') || ''}|${sort}`;
    if (key !== state.productQueryKey && !state.productsLoading) void loadProducts(query.get('q') || '', query.get('category') || '', sort);
  }
  if (route.startsWith('/product/') && !route.startsWith('/product/ejl_') && getApiBase()) void loadProduct(route.slice('/product/'.length));
  if (getApiBase() && state.user && ['/dashboard', '/orders', '/transactions', '/profile', '/notifications', '/support'].includes(route) && !state.loaded[route]) {
    state.loaded[route] = true;
    void loadAccountPage(route);
  }
  if (SUPPLIER_LOGS_ENABLED && route === '/marketplace' && state.user && !state.supplierLoaded && !state.supplierLoading) void loadSupplierQuotes();
  if (route === '/wallet' && getApiBase() && state.user && !state.loaded.wallet) {
    state.loaded.wallet = true;
    void loadWalletAccount();
  }
  const numberId = numberOrderRouteId();
  if (numberId && getApiBase() && state.user && state.numberRequest?.id !== numberId &&
      String(state.numberOrder?.orderId ?? state.numberOrder?.id ?? '') !== numberId) {
    void loadNumberOrder(numberId);
    return;
  }
  // Fetch the order only once per visit: loadOrderDetail marks the id as requested before it re-renders,
  // so a render (or a failed request) can never trigger another fetch.
  if (route.startsWith('/orders/') && getApiBase() && state.user
    && state.orderDetailRequestId !== route.slice('/orders/'.length)
    && state.orderDetail?.id !== route.slice('/orders/'.length)) {
    void loadOrderDetail(route.slice('/orders/'.length));
  }
  syncNumberPolling();
}

function navigate(target) {
  // Refresh live account data when returning, without discarding already rendered rows.
  if (state.user && ['/transactions','/support','/notifications','/orders','/dashboard'].includes(target)) {
    state.loaded[target]=false;
  }
  if (target !== '/') landingAnimated = false;
  if (!target.startsWith('/orders/') && !target.startsWith('/numbers/orders/')) {
    state.delivery = null;
    state.deliveryModalOpen = false;
    state.deliveryLoading = false;
    state.deliveryError = '';
    state.orderDetail = null;
    state.orderDetailRequestId = '';
    state.numberOrder = null;
    state.numberError = '';
  }
  history.pushState({}, '', target);
  state.menuOpen = false;
  if (target === '/' || target.startsWith('/marketplace')) state.ownProductsLoaded = false;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toast(message, kind = 'info') {
  const slot = document.querySelector('.toast-slot') || (() => {
    const element = document.createElement('div'); element.className = 'toast-slot'; element.setAttribute('aria-live', 'polite'); document.body.appendChild(element); return element;
  })();
  slot.innerHTML = `<div class="toast ${kind}">${icon(kind === 'success' ? 'check' : 'help', 18)}<span>${escapeHTML(message)}</span><button data-action="dismiss-toast" aria-label="Dismiss">${icon('close', 16)}</button></div>`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { if (slot) slot.innerHTML = ''; }, 4800);
}

async function loadSupplierQuotes() {
  if (!state.user || state.supplierLoading) return;
  const userId = state.user.id;
  state.supplierLoading = true;
  state.supplierLoaded = true;
  state.supplierError = '';
  try {
    const [catalog, status] = await Promise.all([api.supplierLogsCatalog(), api.providerStatus()]);
    if (state.user?.id !== userId) return;
    state.supplierQuotes = Array.isArray(catalog.quotes) ? catalog.quotes : [];
    state.supplierStatus = status.don || null;
  } catch (error) {
    if (state.user?.id !== userId) return;
    state.supplierQuotes = [];
    state.supplierError = error.message || 'Prices could not be confirmed.';
  } finally {
    if (state.user?.id === userId) { state.supplierLoading = false; if (window.location.pathname === '/marketplace') render(); }
  }
}

function clearPrivateCaches() {
  numbersRequestSeq += 1;
  state.numberLoading = false;
  state.numberRequest = null; state.numberUpdatesPaused = false; state.numberOrderLoading = false;
  state.accountChecked = false; state.walletStatus = ''; state.walletBusy = false;
  stopSessionMonitor();
  state.loaded = {};
  state.logins=null; state.walletRows=null; state.txQuery={}; state.txMore=false; state.txError=''; state.txBusy=false;
  state.txFilter='All'; state.txStatus='All';
  for (const key of ['dashboard','wallet','orders','transactions','notifications','supportTickets','profile','account','orderDetail','delivery','numberOrder','numberCatalog']) state[key] = null;
  state.orderDetailRequestId = '';
  state.numberError = '';
  state.supplierQuotes = [];
  state.supplierStatus = null;
  state.supplierError = '';
  state.supplierLoaded = false;
  state.supplierLoading = false;
}

function expireCustomerSession() {
  state.user = null;
  state.profile = null;
  state.signedOut = true;
  clearPrivateCaches();
  state.apiConnected = true;
  state.authMessage = SESSION_EXPIRED_MESSAGE;
}

window.addEventListener('emmyjosh:session-expired', (event) => {
  if (!state.user && !event.detail?.hadSession) return;
  expireCustomerSession();
  navigate('/login');
  // Best-effort server cookie cleanup; the client has already cleared private state.
  void api.logout().catch(() => {});
  toast(SESSION_EXPIRED_MESSAGE, 'info');
});

// Which state field holds each account page's data (null means "still loading").
const ACCOUNT_DATA_KEYS = { '/dashboard': 'dashboard', '/orders': 'orders', '/transactions': 'transactions', '/notifications': 'notifications', '/support': 'supportTickets', '/profile': 'profile' };

// When a tab is backgrounded the browser can pause or kill in-flight requests; their promises may never
// settle, which leaves a loading flag (and its spinner) stuck forever. After a real absence, clear any
// stuck flag and let render() request the data again.
function recoverStuckLoading() {
  const route = window.location.pathname.replace(/\/$/, '') || '/';
  let changed = false;
  if (state.productsLoading) { state.productsLoading = false; state.productQueryKey = ''; changed = true; }
  if (state.supplierLoading) { state.supplierLoading = false; state.supplierLoaded = false; changed = true; }
  if (state.numberOrderLoading) { state.numberRequest = null; state.numberOrderLoading = false; state.numberOrder = null; changed = true; }
  const dataKey = ACCOUNT_DATA_KEYS[route];
  if (dataKey && state.user && state.loaded[route] && state[dataKey] === null) { state.loaded[route] = false; changed = true; }
  if (route === '/wallet' && state.user && state.loaded.wallet && state.walletBusy) { state.loaded.wallet = false; changed = true; }
  if (route.startsWith('/orders/') && state.user && !state.orderDetail) { state.orderDetailRequestId = ''; changed = true; }
  if (changed) render();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
  const away = hiddenAt ? Date.now() - hiddenAt : 0;
  hiddenAt = 0;
  if (away > 5_000) recoverStuckLoading();
  syncNumberPolling();
  if (numberPollTimer) void refreshNumberOrder(numberPollId, { silent: true });
  // Re-check the session only after a real absence, and never stack checks.
  if (away > 30_000 && state.user && !sessionCheckPending) {
    sessionCheckPending = true;
    api.me({ quiet: true }).catch(() => {}).finally(() => { sessionCheckPending = false; });
  }
});

async function readOwnCatalog(path = '') {
  const response = await fetch(`/api/admin-tools/catalog${path}`, { headers: { 'X-EJ-Request': '1', Accept: 'application/json' }, credentials: 'omit' });
  if (!response.ok) throw new Error('The catalogue could not be loaded.');
  return response.json();
}

async function loadOwnCatalog() {
  try {
    const result = await readOwnCatalog();
    state.ownProducts = Array.isArray(result.products) ? result.products : [];
    state.ownProductError = '';
  } catch {
    state.ownProducts = [];
    state.ownProductError = 'Listings are not available from the admin backend yet.';
  }
  if (['/', '/marketplace'].includes(window.location.pathname)) render();
}

async function loadOwnProduct(id) {
  const key = `own-product:${id}`;
  if (state.loaded[key]) return;
  state.loaded[key] = true;
  try {
    const result = await readOwnCatalog(`/${encodeURIComponent(decodeURIComponent(id))}`);
    if (!result.product?.id) throw new Error('Product unavailable');
    state.currentProduct = result.product;
    state.ownProducts = [result.product, ...state.ownProducts.filter((product) => product.id !== result.product.id)];
    state.ownProductError = '';
  } catch {
    state.currentProduct = null;
    state.loaded[key] = 'failed';
    state.ownProductError = 'This listing is not active or could not be loaded.';
  }
  if (window.location.pathname.startsWith('/product/ejl_')) render();
}

async function loadProducts(q = '', category = '', sort = 'popular') {
  if (state.productsLoading) return;
  state.productsLoading = true;
  state.productQueryKey = `${q}|${category}|${sort}`;
  state.productError = '';
  render();
  try {
    const result = await api.products({ q, category, sort, limit: 50 });
    state.productCache = apiRows(result, 'products').map((item) => {
      const inventoryCount = typeof item._count?.inventory === 'number' ? item._count.inventory : null;
      return {
        ...item,
        priceMinor: item.priceMinor ?? decimalPriceMinor(item.price),
        category: item.category?.name || item.category || 'Logs',
        categorySlug: item.category?.slug || item.categorySlug || 'logs',
        available: typeof item.available === 'boolean' ? item.available : inventoryCount === null ? null : inventoryCount > 0,
        rating: item.rating ?? null, reviews: item.reviews ?? null,
        icon: (item.category?.slug || item.categorySlug) === 'virtual-numbers' ? 'phone' : 'file',
      };
    });
    state.apiConnected = true;
    state.apiMessage = '';
    state.productError = '';
  } catch (error) {
    state.apiMessage = error.message;
    state.productError = error.message || 'The product request could not be completed.';
    state.productCache = [];
  } finally {
    state.productsLoading = false;
    render();
  }
}

async function loadProduct(id) {
  const key = `product:${id}`;
  if (state.loaded[key] === 'pending' || state.loaded[key] === 'failed') return;
  if (state.loaded[key] && catalogProducts().some(p => String(p.id) === decodeURIComponent(id))) return;
  state.loaded[key] = 'pending';
  try {
    const result = await api.product(decodeURIComponent(id));
    const item = result.product || result;
    if (!item?.id) throw new Error('Product unavailable');
    const inventoryCount = typeof item._count?.inventory === 'number' ? item._count.inventory : null;
    state.currentProduct = {
      ...item,
      priceMinor: item.priceMinor ?? decimalPriceMinor(item.price),
      category: item.category?.name || item.category || 'Logs',
      categorySlug: item.category?.slug || item.categorySlug || 'logs',
      available: typeof item.available === 'boolean' ? item.available : inventoryCount === null ? null : inventoryCount > 0,
      rating: item.rating ?? null, reviews: item.reviews ?? null,
      icon: (item.category?.slug || item.categorySlug) === 'virtual-numbers' ? 'phone' : 'file',
    };
    state.loaded[key] = true;
    state.productCache = [state.currentProduct, ...state.productCache.filter((product) => String(product.id) !== String(item.id))];
    state.apiConnected = true;
  } catch (error) {
    state.apiMessage = error.message;
    state.loaded[key] = 'failed';
    state.currentProduct = null;
  }
  if (window.location.pathname.startsWith('/product/')) render();
}

async function loadAccountPage(route) {
  const session=state.loaded;
  try {
    if (route === '/dashboard') {
      const result = await api.dashboard();
      if (session!==state.loaded) return;
      state.dashboard = result.summary || result.dashboard || result;
    } else if (route === '/orders') {
      const result=await api.orders();
      if(session!==state.loaded) return;
      state.orders=apiRows(result,'orders');
    } else if (route === '/transactions') {
      return await readLedger(false);
    } else if (route === '/notifications') {
      const result=await api.notifications();
      if(session!==state.loaded) return;
      state.notifications=apiRows(result,'notifications');
    } else if (route === '/support') {
      const result=await api.supportTickets();
      if(session!==state.loaded) return;
      state.supportTickets=apiRows(result,'tickets');
    } else if (route === '/profile') {
      const [result,activity] = await Promise.all([api.profile(),api.loginHistory().catch(()=>null)]);
      if(session!==state.loaded) return;
      state.logins=activity?.events;
      state.profile = result.user || result.profile || result;
      state.user = state.profile;
    }
    state.apiConnected = true;
    state.apiMessage = '';
    state.authMessage = '';
    if (window.location.pathname.replace(/\/$/, '') === route) render();
  } catch (error) {
    if(session!==state.loaded) return;
    state.apiMessage = error.message;
    if ([401, 403].includes(error.status)) {
      state.user = null; state.profile = null; state.dashboard = null; state.wallet = null;
      clearPrivateCaches();
    }
    state.authMessage = [401, 403].includes(error.status)
      ? 'Your session has ended. Sign in again.'
      : `Could not load account data: ${error.message}`;
    if (window.location.pathname.replace(/\/$/, '') === route) render();
  }
}

async function loadWalletAccount() {
  const session = state.loaded;
  const request = Symbol();
  session.walletRequest = request;
  state.walletBusy = true;
  state.accountChecked = false;
  state.walletStatus = 'Checking balance…';
  const [walletResult, accountResult, transactionResult] = await Promise.allSettled([
    api.wallet(), api.virtualAccount(), api.walletTransactions(),
  ]);
  if (session !== state.loaded || session.walletRequest !== request) return;
  state.walletBusy = false;
  const wallet = walletResult.status === 'fulfilled' ? walletResult.value?.wallet ?? walletResult.value : null;
  const valid = hasBalance(wallet?.balance);
  state.walletStatus = !valid
    ? (state.wallet ? 'Refresh failed. Showing the previous balance.' : 'Balance unavailable. Try again.')
    : 'Checked at ' + new Date().toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }) +
      (transactionResult.status === 'rejected' ? ' · History unavailable' : '');
  let received = false;
  if (valid) {
    state.wallet = wallet;
    if (state.dashboard) state.dashboard.walletBalance = wallet.balance;
    received = true;
  }
  state.accountChecked = accountResult.status === 'fulfilled' && accountResult.value?.virtualAccount !== undefined;
  if (state.accountChecked) {
    state.account = accountResult.value.virtualAccount || null;
    received = true;
  }
  if (transactionResult.status === 'fulfilled') {
    state.walletRows = apiRows(transactionResult.value, 'transactions');
    state.loaded['/transactions']=false;
    received = true;
  }
  const authFailure = [walletResult, accountResult, transactionResult]
    .find((result) => result.status === 'rejected' && [401, 403].includes(result.reason?.status));
  if (authFailure) {
    expireCustomerSession();
    state.apiMessage = authFailure.reason.message;
  } else if (received) { state.apiConnected = true; state.authMessage = ''; }
  else {
    state.apiMessage = 'Wallet unavailable. Please try again.';
  }
  if (window.location.pathname.replace(/\/$/, '') === '/wallet') render();
}

async function loadNumbersCatalog() {
  if (!state.user) return;
  // Each request gets a number; a slower, older response can never overwrite a newer selection.
  state.loaded.numbers = true;
  const requestId = ++numbersRequestSeq;
  state.numberLoading = true; state.numberError = ''; render();
  try {
    const result = await api.numberCatalog(state.numberFilters);
    if (requestId !== numbersRequestSeq) return;
    state.numberCatalog = result;
    state.apiConnected = true;
  } catch (error) {
    if (requestId !== numbersRequestSeq) return;
    state.numberCatalog = null;
    state.numberError = [401, 403].includes(error.status) ? 'Sign in again to see current prices.' : error.message || 'Prices are temporarily unavailable.';
  } finally {
    if (requestId === numbersRequestSeq) {
      state.numberLoading = false;
      if (window.location.pathname.replace(/\/$/, '') === '/numbers') render();
    }
  }
}

// ---- Virtual number SMS: live status ----------------------------------------------------------------
// While a number order is open and not finished, ask the server for new SMS every few seconds. The page is
// only redrawn when something changed, so selecting or copying the number is never interrupted.
const NUMBER_ORDER_ENDED = ['COMPLETED', 'CANCELLED', 'CANCELED', 'FAILED', 'FINISHED', 'REFUNDED', 'RECONCILIATION'];

function numberOrderStatus(order) { return String(order?.state || order?.status || 'PROCESSING').toUpperCase(); }

function numberOrderSignature(order) {
  const session = order?.session || {};
  const messages = Array.isArray(session.messages) ? session.messages : [];
  return JSON.stringify([numberOrderStatus(order), session.phone || session.number || '', session.code || '', session.status || '', messages.map(m => [m?.code, m?.text ?? m?.body, m?.sender, m?.createdAt ?? m?.date]), order?.canFinish, order?.canCancel, order?.statusCheck]);
}

function numberOrderRouteId() {
  const match = window.location.pathname.replace(/\/$/, '').match(/^\/numbers\/orders\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : '';
}

function stopNumberPolling() {
  if (numberPollTimer) window.clearInterval(numberPollTimer);
  numberPollTimer = null;
  numberPollId = '';
}

function syncNumberPolling() {
  const id = numberOrderRouteId();
  const order = state.numberOrder;
  const live = Boolean(id && state.user && getApiBase() && order && !state.numberUpdatesPaused && !state.numberOrderLoading && !NUMBER_ORDER_ENDED.includes(numberOrderStatus(order)));
  if (!live) { stopNumberPolling(); return; }
  if (numberPollTimer && numberPollId === id) return;
  stopNumberPolling();
  numberPollId = id;
  numberPollFailures = 0;
  numberPollTimer = window.setInterval(() => {
    if (document.visibilityState === 'hidden') return;
    void refreshNumberOrder(id, { silent: true });
  }, 6_000);
}

async function refreshNumberOrder(id, { silent = false } = {}) {
  if (silent && numberOrderRouteId() !== id) { stopNumberPolling(); return; }
  if (!state.user || !getApiBase() || numberRefreshInFlight) return;
  numberRefreshInFlight = true;
  let needsRender = !silent;
  if (!silent) { state.numberOrderRefreshing = true; state.numberError = ''; render(); }
  const before = state.numberOrder;
  const current = () => numberOrderRouteId() === id && state.numberOrder === before && state.user;
  try {
    const result = await api.numberOrder(id);
    if (!current()) return;
    const next = result.order || result;
    state.numberUpdatesPaused = false;
    numberPollFailures = 0;
    const changed = numberOrderSignature(before) !== numberOrderSignature(next);
    state.numberOrder = { ...next, orderId: next?.orderId ?? before?.orderId };
    state.numberError = '';
    if (changed) needsRender = true;
  } catch (error) {
    if (!current()) return;
    numberPollFailures += 1;
    if (!silent) { state.numberError = [401, 403].includes(error.status) ? 'This number order is not available to the signed-in account.' : error.message || 'Number order status is unavailable.'; needsRender = true; }
    if (numberPollFailures >= 3) {
      state.numberUpdatesPaused = true;
      stopNumberPolling();
      needsRender = true;
    }
  } finally {
    numberRefreshInFlight = false;
    if (!silent) state.numberOrderRefreshing = false;
    if (needsRender && numberOrderRouteId() === id) render();
  }
}

async function loadNumberOrder(id) {
  if (!state.user) return;
  // A render while loading or after failure must not schedule this request again.
  const request = { id };
  state.numberRequest = request;
  state.numberUpdatesPaused = false;
  const current = () => state.numberRequest === request && numberOrderRouteId() === id;
  state.numberOrderLoading = true; state.numberError = ''; state.numberOrder = null; render();
  try {
    const result = await api.numberOrder(id);
    if (!current()) return;
    state.numberOrder = result.order || result;
    state.apiConnected = true;
  } catch (error) {
    if (current()) state.numberError = [401, 403].includes(error.status) ? 'This number order is not available to the signed-in account.' : error.message || 'Number order status is unavailable.';
  } finally {
    if (current()) { state.numberOrderLoading = false; render(); }
  }
}

async function loadOrderDetail(id) {
  if (!state.user) return;
  // Mark this id as requested BEFORE rendering, so render() does not start another fetch.
  state.orderDetailRequestId = id;
  state.orderDetail = null; state.delivery = null; render();
  try {
    const result = await api.order(id);
    if (state.orderDetailRequestId !== id) return;
    state.orderDetail = result.order || result;
    const isSupplierLogs = state.orderDetail.items?.some((item) => /^(?:donmarketplace):/i.test(String(item.productId || '')));
    if (isSupplierLogs) {
      try {
        const external = await api.supplierLogsOrder(id);
        if (state.orderDetailRequestId !== id) return;
        state.orderDetail = { ...state.orderDetail, providerState: external.state || external.status || null };
      } catch (error) {
        if (error.code === 'SESSION_CHANGED') return;
        state.orderDetail = { ...state.orderDetail, providerState: error.status === 401 ? null : 'STATUS_UNAVAILABLE' };
      }
    }
  } catch (error) {
    if (error.code === 'SESSION_CHANGED') return;
    state.authMessage = [401, 403].includes(error.status) ? 'This order is not available to the signed-in account.' : error.message || 'Order details are unavailable.';
  }
  if (window.location.pathname.replace(/\/$/, '') === `/orders/${id}`) render();
}

function bindEvents() {
  app.querySelector('[data-ledger]')?.addEventListener('submit',e=>{
    e.preventDefault();
    const query=Object.fromEntries(new FormData(e.currentTarget));
    if(query.from && query.to && query.from>query.to) return toast('Check the date range.','error');
    state.txQuery=query;
    state.txStatus='All'; state.txFilter='All'; state.transactions=null; state.txMore=false;
    void readLedger(false); render();
  });
  app.querySelector('[data-ledger-more]')?.addEventListener('click',e=>{e.currentTarget.disabled=true; void readLedger(true);});
  app.querySelectorAll('[data-receipt]').forEach(button=>button.addEventListener('click',()=>{
    const tx=mapTransactions([...(state.walletRows||[]),...(state.transactions||[])]).find(item=>item.reference===button.dataset.receipt);
    if(!tx || tx.status!=='COMPLETED') return;
    downloadFile('wallet-receipt.txt',['EmmyJosh Logs','Transaction receipt',tx.type,tx.date,tx.reference,formatAmount(tx.amount),tx.status].join('\r\n'));
  }));
  bindProfileTabs();
  bindPasswords(app);
  bindPricePreview();
  app.querySelector('[data-balance]')?.addEventListener('click', () => {
    state.balanceHidden = !state.balanceHidden;
    const button = app.querySelector('[data-balance]');
    const value = window.location.pathname.startsWith('/wallet') ? state.wallet?.balance : state.dashboard?.walletBalance;
    button.textContent = state.balanceHidden ? 'Show' : 'Hide';
    button.setAttribute('aria-label', button.textContent + ' balance');
    app.querySelector('.ej-amount').textContent = state.balanceHidden ? '••••••' : formatAmount(getApiBase() ? value : 12500);
  });
  if (!document.__ejDeliveryEscapeBound) {
    document.__ejDeliveryEscapeBound = true;
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.deliveryModalOpen) {
        state.deliveryModalOpen = false; state.deliveryLoading = false; state.deliveryError = ''; state.delivery = null; render();
      }
    });
  }
  app.querySelectorAll('a[data-link]').forEach((link) => link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#')) return;
    event.preventDefault();
    if (href.includes('#')) {
      const [path, anchor] = href.split('#');
      navigate(path || window.location.pathname);
      requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' }));
    } else navigate(href);
  }));

  app.querySelectorAll('form[data-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const kind = form.dataset.form;
    const values = Object.fromEntries(new FormData(form).entries());
    const button = form.querySelector('button[type="submit"]');
    if (button) { button.disabled = true; button.dataset.originalText = button.textContent; button.textContent = 'Please wait…'; }
    try {
      if (kind === 'login') {
        if (!getApiBase()) throw new ApiError('Sign-in is temporarily unavailable. Please try again later.', 0, 'NOT_CONFIGURED');
        clearPrivateCaches(); state.user = null; state.signedOut = true;
        await api.login({ identifier: values.identifier, password: values.password, rememberMe: form.rememberMe.checked });
        await refreshSession();
        state.apiConnected = true; state.loaded = {}; state.signedOut = false;
        toast('Signed in.', 'success');
        const next = new URLSearchParams(window.location.search).get('next');
        navigate(next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'); return;
      }
      if (kind === 'register') {
        if (values.password !== values.confirmPassword) throw new ApiError('Your passwords do not match.', 422, 'VALIDATION');
        if (!getApiBase()) throw new ApiError('Registration is temporarily unavailable. Please try again later.', 0, 'NOT_CONFIGURED');
        clearPrivateCaches(); state.user = null; state.signedOut = true;
        await api.register(values);
        await refreshSession();
        state.apiConnected = true; state.loaded = {}; state.signedOut = false;
        toast('Account created.', 'success'); navigate('/dashboard'); return;
      }
      if (kind === 'market-search') {
        const params = new URLSearchParams(window.location.search);
        if (values.q?.trim()) params.set('q', values.q.trim());
        else params.delete('q');
        navigate(`/marketplace${params.size ? `?${params}` : ''}`); return;
      }
      if (kind === 'number-search') {
        state.numberFilters = { provider: values.provider || '1', country: values.country || '', service: values.service || '', operator: values.operator || '' };
        state.loaded.numbers = false; state.numberCatalog = null; state.numberError = '';
        void loadNumbersCatalog(); return;
      }
      if (kind === 'virtual-account') {
        if (!getApiBase()) throw new ApiError('Deposit accounts are temporarily unavailable.', 0, 'NOT_CONFIGURED');
        if (!state.user) throw new ApiError('Sign in before requesting a virtual account.', 401, 'AUTH_REQUIRED');
        if (!window.confirm('Create a personal bank account for wallet deposits using this phone number?')) return;
        const result = await api.createVirtualAccount(values.phoneNumber);
        state.account = result.virtualAccount || null; state.accountChecked = Boolean(state.account); state.apiConnected = true;
        render(); toast(state.account ? 'Bank details loaded.' : 'Bank details unavailable.', state.account ? 'success' : 'error'); return;
      }
      if (kind === 'profile') {
        if (!getApiBase() || !state.user) throw new ApiError('Sign in before updating your profile.', 401, 'AUTH_REQUIRED');
        const result = await api.updateProfile({ fullName: values.fullName, phoneNumber: values.phoneNumber });
        state.user = result.user || state.user;
        state.profile = state.user;
        state.apiConnected = true; render(); toast('Profile updated.', 'success'); return;
      }
      if (kind === 'password') {
        if (!getApiBase() || !state.user) throw new ApiError('Sign in before changing your password.', 401, 'AUTH_REQUIRED');
        await api.updatePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
        state.apiConnected = true; form.reset(); toast('Password updated.', 'success'); return;
      }
      if (kind === 'support') {
        if (!getApiBase() || !state.user) throw new ApiError('Sign in before submitting a support ticket.', 401, 'AUTH_REQUIRED');
        const session=state.loaded;
        const image=await screenshotData(values.screenshot);
        if(session!==state.loaded) return;
        await api.createSupportTicket(values.subject, values.body, values.orderReference, image); state.apiConnected = true;
        if(session!==state.loaded) return;
        state.supportTickets = null; state.loaded['/support'] = false;
        form.reset(); render(); toast('Support request received.', 'success'); return;
      }

    } catch (error) {
      toast(error.message || 'The request could not be completed.', 'error');
      const feedback = form.querySelector('[data-feedback]'); if (feedback) feedback.textContent = error.message;
    } finally {
      if (button?.isConnected) { button.disabled = false; button.textContent = button.dataset.originalText || button.textContent; }
    }
  }));

  app.querySelectorAll('[data-action]').forEach((control) => control.addEventListener('click', async (event) => {
    const action = control.dataset.action;
    if (['purchase', 'purchase-supplier-logs', 'number-order'].includes(action) &&
        (!state.user?.id || !getApiBase() || state.signedOut)) {
      toast('Sign in to access your account.', 'info');
      return;
    }
    if (action === 'refresh-supplier-logs') { state.supplierLoaded = false; void loadSupplierQuotes(); return; }
    if (action === 'purchase-supplier-logs') {
      const quote = state.supplierQuotes.find(item => item.id === control.dataset.quote);
      if (!state.user || !quote || !state.supplierStatus?.purchasesEnabled) return toast('This listing is not enabled for checkout.', 'error');
      if (state.purchasePending) return;
      const input = document.getElementById(`don-quantity-${quote.id}`);
      const quantity = Number(input?.value || quote.minQty || 1);
      if (!Number.isSafeInteger(quantity) || quantity < Number(quote.minQty || 1) || quantity > Number(quote.maxQty || 1)) return toast('Choose a quantity within the listed limits.', 'error');
      if (!window.confirm(`Submit ${quantity} unit(s) of ${quote.name} at the listed unit price? Your wallet will be charged. If delivery is delayed, check Orders before trying again.`)) return;
      state.purchasePending = true; control.disabled = true;
      try {
        const result = await api.createSupplierLogsOrder(quote.id, quantity, quote.priceMinor);
        state.orders = null; state.wallet = null; state.dashboard = null; state.loaded = {};
        if (result.order?.id) navigate(`/orders/${encodeURIComponent(result.order.id)}`);
        toast(`Order state: ${result.order?.status || result.order?.state || 'Awaiting confirmation'}.`, 'info');
      } catch (error) { toast(error.message, 'error'); }
      finally { state.purchasePending = false; if (control.isConnected) control.disabled = false; }
      return;
    }
    if (action === 'retry-own-catalog') { state.ownProductsLoaded = true; void loadOwnCatalog(); return; }
    if (action === 'menu') { state.menuOpen = !state.menuOpen; app.querySelectorAll('.public-nav, .app-sidebar').forEach((el) => el.classList.toggle('open', state.menuOpen)); }
    if (action === 'dismiss-toast') control.closest('.toast')?.remove();
    if (action === 'scroll-top') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (action === 'logout') {
      const hadSession = Boolean(state.user);
      clearPrivateCaches(); state.user = null; state.profile = null; state.signedOut = true;
      state.authMessage = '';
      navigate('/login');
      let serverEnded = !getApiBase() || !hadSession;
      if (getApiBase() && hadSession) { try { await api.logout(); serverEnded = true; } catch { /* local private state is cleared, but never claim server revocation */ } }
      toast(serverEnded ? 'Signed out of this session.' : 'Account data was cleared, but the server did not confirm logout. Retry before leaving this shared device.', serverEnded ? 'success' : 'error');
    }
    if (action === 'copy-account') {
      const value = state.account?.accountNumber;
      if (!value) return toast('No account number is available.', 'error');
      try { await navigator.clipboard.writeText(value); toast('Account number copied.', 'success'); }
      catch { toast('Copy is not available in this browser.', 'error'); }
    }
    if (action === 'purchase') {
      const listedProduct = catalogProducts().find(item => String(item.id) === String(control.dataset.product));
      if (String(control.dataset.product || '').startsWith('ejl_') && listedProduct?.checkoutEnabled !== true) return toast('This listing is not currently enabled for checkout. Refresh its price and stock.', 'error');
      if (!getApiBase()) return toast('Orders are unavailable in preview mode.', 'error');
      if (!state.user) return toast('Sign in before continuing.', 'error');
      if (state.purchasePending) return toast('A purchase request is already in progress.', 'info');
      if (!window.confirm('Place this order? We’ll confirm the price and availability before charging your wallet.')) return;
      state.purchasePending = true;
      const purchaseButtons = [...document.querySelectorAll('[data-action="purchase"]')];
      const originalMarkup = new Map(purchaseButtons.map((button) => [button, button.innerHTML]));
      purchaseButtons.forEach((button) => { button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'Submitting…'; });
      try {
        const productId = control.dataset.product;
        const quantity = Number(document.querySelector('#quantity')?.value || listedProduct?.minQty || 1);
        if (!Number.isSafeInteger(quantity) || quantity < Number(listedProduct?.minQty || 1) || quantity > Number(listedProduct?.maxQty || 100)) throw new Error('Quantity is outside the saved product limits.');
        const product = catalogProducts().find((item) => String(item.id) === String(productId));
        const expectedUnitPriceMinor = product?.priceMinor ?? null;
        if (!/^\d+$/.test(String(expectedUnitPriceMinor || ''))) { toast('The current unit price is unavailable. Refresh the product before checking out.', 'error'); return; }
        const result = await api.createOrder(productId, quantity, expectedUnitPriceMinor);
        const order = result.order || result;
        state.apiConnected = true; state.orders = null; state.dashboard = null;
        state.loaded['/orders'] = false; state.loaded['/dashboard'] = false;
        const reference = order.orderReference || order.reference || order.id || 'returned order';
        toast(`Order ${reference} · ${order.status || 'Status unavailable'}. Check Orders for delivery updates.`, 'success');
      } catch (error) { toast(error.message, 'error'); }
      finally {
        state.purchasePending = false;
        purchaseButtons.forEach((button) => {
          button.disabled = false;
          button.removeAttribute('aria-busy');
          if (originalMarkup.has(button)) button.innerHTML = originalMarkup.get(button);
        });
      }
    }
    if (action === 'quantity-minus' || action === 'quantity-plus') {
      const input = app.querySelector('#quantity');
      if (input) {
        const step = action === 'quantity-plus' ? 1 : -1;
        input.value = Math.max(Number(input.min), Math.min(Number(input.max), Number(input.value || input.min) + step));
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    if (action === 'mark-all') {
      if (!getApiBase()) return toast('Preview mode: sample notifications cannot be marked in the live account.', 'error');
      if (!state.user) return toast('Sign in before updating notifications.', 'error');
      try {
        await api.markAllNotificationsRead();
        state.notifications = (state.notifications || []).map((item) => ({ ...item, read: true, isRead: true, readAt: item.readAt || new Date().toISOString() }));
        state.apiConnected = true; render(); toast('Notifications marked as read.', 'success');
      }
      catch (error) { toast(error.message, 'error'); }
    }
    if (action === 'mark-one') {
      if (!getApiBase()) return toast('Preview mode: sample notifications cannot be marked in the live account.', 'error');
      if (!state.user) return toast('Sign in before updating notifications.', 'error');
      try {
        await api.markNotificationRead(control.dataset.id);
        state.notifications = (state.notifications || []).map((item) => String(item.id) === String(control.dataset.id) ? { ...item, read: true, isRead: true, readAt: item.readAt || new Date().toISOString() } : item);
        state.apiConnected = true; render(); toast('Notification updated.', 'success');
      }
      catch (error) { toast(error.message, 'error'); }
    }
    if (action === 'retry-products') {
      const url = new URL(window.location.href);
      state.productQueryKey = '';
      void loadProducts(url.searchParams.get('q') || '', url.searchParams.get('category') || '', url.searchParams.get('sort') || 'popular');
    }
    if (action === 'admin-create' || action === 'admin-export' || action === 'admin-review') toast('Admin actions are preview-only for this account.', 'error');
    if (action === 'example-details') toast('This is a sample order. Sign in to see your orders.', 'info');
    if (action === 'order-refresh') { const id = control.dataset.id; if (id) void loadOrderDetail(id); }
    if (action === 'close-delivery-modal') {
      if (event.target !== control) return;
      state.deliveryModalOpen = false;
      state.deliveryLoading = false;
      state.deliveryError = '';
      state.delivery = null;
      render();
      return;
    }
    if (action === 'reveal-delivery') {
      if (!getApiBase() || !state.user) return toast('Sign in before revealing order delivery.', 'error');
      const orderId = control.dataset.id;
      if (!orderId) return toast('The order reference is missing.', 'error');
      state.deliveryModalOpen = true;
      state.deliveryLoading = true;
      state.deliveryError = '';
      state.delivery = null;
      render();
      try {
        state.delivery = await api.delivery(orderId);
        state.apiConnected = true;
      } catch (error) {
        if (error.code === 'SESSION_CHANGED') return;
        state.deliveryError = [401, 403, 404].includes(error.status) ? 'This delivery is not available to the signed-in account.' : error.message || 'The delivery could not be retrieved.';
      } finally {
        state.deliveryLoading = false;
        if (window.location.pathname.replace(/\/$/, '') === `/orders/${orderId}` && state.deliveryModalOpen) render();
      }
      return;
    }
    if (action === 'copy-delivery') {
      const lines = state.delivery?.lines;
      if (!Array.isArray(lines) || !lines.length) return toast('There are no delivery details to copy.', 'error');
      try { await navigator.clipboard.writeText(lines.join('\n\n')); toast('Purchased log details copied.', 'success'); }
      catch { toast('Copy is not available in this browser. Select and copy the details manually.', 'error'); }
      return;
    }
    if (action === 'number-order') {
      if (!state.user) return toast('Sign in before requesting a number.', 'error');
      if (!window.confirm('Request this number? We’ll check the price and may charge your wallet.')) return;
      try {
        const result = await api.createNumberOrder(control.dataset.quoteId);
        const order = result.order || result;
        const id = order?.id || order?.orderId || result.orderId;
        state.numberOrder = { ...(order || {}), orderId: id, ...(result.session ? { session: result.session } : {}) };
        toast('Order received. Check its status for updates.', 'success');
        if (id) navigate(`/numbers/orders/${encodeURIComponent(id)}`);
      } catch (error) { toast(error.message, 'error'); }
    }
    if (action === 'number-copy') {
      const value = control.dataset.copyValue || '';
      const label = control.dataset.copyLabel || 'Value';
      if (!value) return toast(`${label} is not available to copy.`, 'error');
      try { await navigator.clipboard.writeText(value); toast(`${label} copied.`, 'success'); }
      catch { toast('Copy is not available in this browser. Select and copy it manually.', 'error'); }
      return;
    }
    if (action === 'number-refresh' || action === 'numbers-retry') {
      if (action === 'numbers-retry' && !state.numberLoading) void loadNumbersCatalog();
      else {
        const id = numberOrderRouteId();
        if (id) { if (state.numberOrder) void refreshNumberOrder(id); else void loadNumberOrder(id); }
      }
    }
    if (action === 'number-finish' || action === 'number-cancel') {
      const id = state.numberOrder?.orderId || window.location.pathname.split('/').at(-1);
      if (!id || !window.confirm(`${action === 'number-finish' ? 'Finish' : 'Cancel'} this number order?`)) return;
      try {
        const result = action === 'number-finish' ? await api.finishNumberOrder(id) : await api.cancelNumberOrder(id);
        state.numberOrder = result.order || result; render(); toast(`Number order ${action === 'number-finish' ? 'finish' : 'cancel'} request received.`, 'success');
      } catch (error) { toast(error.message, 'error'); }
    }
    if (action === 'order-filter') {
      state.orderFilter = control.dataset.filter || 'All orders';
      render();
      app.querySelector('.ej-filters [aria-pressed="true"]')?.focus({ preventScroll: true });
    }
    if (action === 'filter-transactions') { state.txFilterOpen = !state.txFilterOpen; render(); }
    if (action === 'tx-filter') { state.txFilter = control.dataset.filter || 'All'; render(); }
    if (action === 'tx-status') { state.txStatus = control.dataset.value || 'All'; render(); }
    if (action === 'tx-sort') { state.txSort = control.dataset.value === 'old' ? 'old' : 'new'; render(); }
    if (action === 'tx-reset') { state.txQuery={}; if(getApiBase()) { state.transactions=null; state.txMore=false; void readLedger(false); } state.txFilter = 'All'; state.txStatus = 'All'; state.txSort = 'new'; render(); }
    if (action === 'copy-account-details') {
      const acct = state.account;
      if (!acct?.accountNumber) return toast('No account details are available.', 'error');
      const text = `Bank: ${acct.bankName || '—'}\nAccount name: ${acct.accountName || '—'}\nAccount number: ${acct.accountNumber}`;
      try { await navigator.clipboard.writeText(text); toast('Account details copied.', 'success'); }
      catch { toast('Copy is not available in this browser.', 'error'); }
    }
    if (action === 'refresh-wallet') {
      control.disabled = true;
      control.textContent = 'Checking…';
      await loadWalletAccount();

    }
  }));

  app.querySelector('[data-change="market-platform"]')?.addEventListener('change', event => {
    const url = new URL(window.location.href);
    if (event.target.value) {
      url.searchParams.set('category', 'logs');
      url.searchParams.set('platform', event.target.value);
    } else {
      url.searchParams.delete('platform');
    }
    navigate(`/marketplace${url.search}`);
  });

  app.querySelectorAll('[data-change="sort"]').forEach((select) => select.addEventListener('change', () => {
    const url = new URL(window.location.href); url.searchParams.set('sort', select.value); navigate(`${url.pathname}${url.search}`);
  }));

  app.querySelectorAll('[data-search-shortcut]').forEach((input) => input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); navigate(`/marketplace?q=${encodeURIComponent(input.value)}`); }
  }));

  // Virtual numbers: switching provider, country or service takes effect immediately, no refresh needed.
  app.querySelectorAll('[data-number-provider]').forEach((card) => card.addEventListener('click', () => {
    const provider = card.dataset.numberProvider;
    if (!provider || String(state.numberFilters.provider) === provider) return;
    state.numberFilters = { provider, country: '', service: '', operator: '' };
    state.numberCatalog = null; state.numberError = '';
    state.loaded.numbers = true;
    void loadNumbersCatalog();
  }));
  app.querySelectorAll('[data-number-filter]').forEach((input) => input.addEventListener('change', () => {
    const field = input.dataset.numberFilter;
    const value = input.value;
    if (field === 'country') {
      if (String(state.numberFilters.country) === value) return;
      state.numberFilters = { ...state.numberFilters, country: value, service: '', operator: '' };
      // Keep the country list on screen; the old country's services and quotes are dropped.
      if (state.numberCatalog) state.numberCatalog = { ...state.numberCatalog, services: [], quotes: [] };
    } else if (field === 'service') {
      if (String(state.numberFilters.service) === value) return;
      state.numberFilters = { ...state.numberFilters, service: value };
    } else return;
    state.numberError = '';
    state.loaded.numbers = true;
    void loadNumbersCatalog();
  }));

  // Opening a notification's link button also marks it as read (the page is not redrawn, so the link opens normally).
  app.querySelectorAll('[data-notif-link]').forEach((link) => link.addEventListener('click', () => {
    const id = link.dataset.notifLink;
    const item = (state.notifications || []).find((entry) => String(entry.id) === String(id));
    if (!item || item.read || item.isRead || item.readAt || !getApiBase() || !state.user) return;
    item.read = true; item.isRead = true; item.readAt = new Date().toISOString();
    void api.markNotificationRead(id).catch(() => {});
  }));
}

// A request that never answers (common after a phone or laptop sleeps) must not hold the first screen hostage.
function withTimeout(promise, ms = 12_000) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new ApiError('The request timed out.', 0, 'TIMEOUT')), ms); }),
  ]).finally(() => clearTimeout(timer));
}

async function initialize() {
  try {
    if (getApiBase()) {
      try {
        await withTimeout(api.categories());
        state.apiConnected = true;
        try { await withTimeout(refreshSession()); }
        catch (error) { if (![401, 403].includes(error.status)) state.apiMessage = error.message; }
      } catch (error) {
        state.apiMessage = error.message;
        state.authMessage = 'We could not connect right now. Please try again later.';
      }
    }
    render();
  } finally {
    endInitialLoading();
  }
}

window.addEventListener('popstate', () => {
  const route = window.location.pathname.replace(/\/$/, '') || '/';
  state.delivery = null;
  state.deliveryModalOpen = false;
  state.deliveryLoading = false;
  state.deliveryError = '';
  if (!route.startsWith('/orders/')) { state.orderDetail = null; state.orderDetailRequestId = ''; }
  if (!route.startsWith('/numbers/orders/')) state.numberOrder = null;
  render();
});
initialize();
