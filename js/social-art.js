// Match artwork only. Preserve the original platform and category for storage.
const artwork = new Map([
  ['instagram', 'instagram'], ['tiktok', 'tiktok'], ['facebook', 'facebook'],
  ['x', 'x'], ['twitter', 'x'], ['xtwitter', 'x'], ['telegram', 'telegram'], ['youtube', 'youtube'],
]);

export function platformArtwork(platform, label = '') {
  const key = String(platform || '').trim().toLowerCase().replace(/[\s_/-]+/g, '');
  if (artwork.has(key)) return artwork.get(key);
  if (key && key !== 'other') return '';
  const match = String(label).match(/\b(instagram|tik\s?tok|facebook|twitter|telegram|you\s?tube|x(?=\s+logs?\b))\b/i);
  return match ? artwork.get(match[1].replace(/\s/g, '').toLowerCase()) || '' : '';
}
