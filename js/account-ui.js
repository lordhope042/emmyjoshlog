// Customer account presentation. Never substitute zero for an unavailable balance.
export function hasBalance(value) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''))
    && Number.isFinite(Number(value));
}

export function balanceCard(value, format, hidden, caption, pending = false) {
  const available = hasBalance(value);
  return `<section class="wallet-balance-card ej-balance" aria-label="Wallet balance">
    <div>
      <span>Available balance</span>
      <b class="ej-amount" aria-live="polite">${available ? (hidden ? '••••••' : format(value)) : '—'}</b>
      <small role="status">${caption}</small>
    </div>
    ${available ? `<button type="button" class="ej-toggle" data-balance aria-label="${hidden ? 'Show' : 'Hide'} balance">${hidden ? 'Show' : 'Hide'}</button>` : ''}
    ${pending ? '<span class="ej-loading" aria-hidden="true"></span>' : ''}
  </section>`;
}

export function accountTabs(active, icon) {
  const tabs = [
    ['dashboard', 'Home', 'home'], ['wallet', 'Wallet', 'wallet'],
    ['marketplace', 'Market', 'grid'], ['orders', 'Orders', 'bag'],
    ['profile', 'Profile', 'user'],
  ];
  const current = active === 'numbers' ? 'marketplace' : active === 'transactions' ? 'wallet' : active;
  return `<nav class="bottom-tabbar" aria-label="Account shortcuts">${tabs.map(([key, label, glyph]) =>
    `<a data-link href="/${key}" ${key === 'marketplace' ? 'aria-label="Marketplace" ' : ''}${key === current ? 'class="active" aria-current="page"' : ''}>${icon(glyph, 19)}${label}</a>`
  ).join('')}</nav>`;
}

export function bindPasswords(root) {
  const password = root.querySelector('.lp-form input[name="password"]');
  if (!password) return;
  const confirm = password.form.elements.namedItem('confirmPassword');
  const hint = password.form.querySelector('[data-password-hint]');
  const validate = () => {
    if (!confirm) return;
    const mismatch = Boolean(confirm.value && confirm.value !== password.value);
    confirm.setCustomValidity(mismatch ? 'Your passwords do not match.' : '');
    confirm.setAttribute('aria-invalid', String(mismatch));
    hint.textContent = mismatch ? 'Your passwords do not match.' :
      password.value.length >= 8 ? 'Minimum length met.' : 'Use at least 8 characters.';
  };
  for (const field of [password, confirm].filter(Boolean)) {
    field.addEventListener('input', validate);
    const button = field.parentElement.querySelector('button');
    button.addEventListener('click', () => {
      field.type = field.type === 'password' ? 'text' : 'password';
      button.textContent = field.type === 'password' ? 'Show' : 'Hide';
      button.setAttribute('aria-label', button.textContent + ' ' + field.labels[0].textContent.trim());
    });
  }
}

// The mobile categories share the existing pages and browser history.
export function mobileMarketNav(path, search, icon) {
  if (path !== '/marketplace' && path !== '/numbers') return '';
  const category = new URLSearchParams(search).get('category');
  const current = path === '/numbers' ? 'virtual-numbers' : category || 'all';
  const sections = [
    ['all', 'All', '/marketplace', 'grid'],
    ['logs', 'Logs', '/marketplace?category=logs', 'file'],
    ['virtual-numbers', 'Virtual Numbers', '/numbers', 'phone'],
  ];
  return `<nav class="ej-market-switch" aria-label="Marketplace categories">
    ${sections.map(([key, label, href, glyph]) =>
      `<a data-link href="${href}" ${key === current ? 'aria-current="page"' : ''}>${icon(glyph, 16)}${label}</a>`
    ).join('')}
  </nav>`;
}
