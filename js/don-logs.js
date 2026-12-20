import { formatMinorNaira } from './data.js';

function escape(value = '') { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function platformArt(name) {
  const platform = ['instagram', 'tiktok', 'facebook', 'telegram', 'youtube'].find(value => String(name).toLowerCase().includes(value));
  return platform ? `<img src="/assets/social/${platform}.svg" alt="" width="30" height="30">` : '<span aria-hidden="true">EJ</span>';
}

export function renderSupplierLogs({ signedIn, loading, error, quotes = [], status } = {}) {
  let content;
  if (!signedIn) content = '<p class="muted-caption">Sign in to see current availability and prices.</p><a class="text-link" data-link href="/login">Sign in</a>';
  else if (loading) content = '<p role="status">Loading prices…</p>';
  else if (error) content = `<p role="alert">${escape(error)}</p><button class="button button-small" data-action="refresh-supplier-logs">Retry catalog</button>`;
  else if (!status?.enabled) content = '<p class="muted-caption">This catalogue is unavailable.</p>';
  else if (!quotes.length) content = '<p class="muted-caption">No items are currently available.</p>';
  else content = `<div class="supplier-quote-grid">${quotes.map(quote => `<article class="supplier-quote"><div class="supplier-quote-heading">${platformArt(quote.name)}<div><strong>${escape(quote.name)}</strong><small>${escape(status?.mode || 'sandbox')}</small></div></div><div class="supplier-quote-price">${formatMinorNaira(quote.priceMinor)} <small>per unit</small></div><label>Quantity <input id="don-quantity-${escape(quote.id)}" type="number" min="${Number(quote.minQty || 1)}" max="${Number(quote.maxQty || 1)}" value="${Number(quote.minQty || 1)}"></label><button class="button button-small" data-action="purchase-supplier-logs" data-quote="${escape(quote.id)}" ${status?.purchasesEnabled ? '' : 'disabled'}>${status?.purchasesEnabled ? 'Continue to purchase' : 'Checkout unavailable'}</button></article>`).join('')}</div>`;
  return `<section class="panel supplier-logs-panel"><div class="panel-head"><div><span class="eyebrow">CATALOGUE</span><h2>Additional listings</h2></div>${signedIn && !loading ? '<button class="text-link" data-action="refresh-supplier-logs">Refresh catalog</button>' : ''}</div>${content}<p class="muted-caption">If an order is pending, check Orders before placing another purchase.</p></section>`;
}
