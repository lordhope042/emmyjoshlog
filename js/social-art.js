// Artwork keys only. Never use a raw listing value as an asset path.
const artwork = new Set([
  'instagram', 'tiktok', 'facebook', 'x', 'telegram', 'youtube',
  'icloud', 'vpn', 'tutorial', 'website', 'tools', 'format',
  'snapchat', 'discord', 'reddit', 'linkedin', 'other', 'texting',
  'gmail', 'outlook', 'mail', 'textplus', 'nextplus', 'services',
]);
const aliases = new Map([
  ['twitter', 'x'], ['xtwitter', 'x'], ['adstutorials', 'tutorial'],
  ['websitecreation', 'website'], ['websiteservices', 'website'],
  ['tool', 'tools'], ['workingtools', 'tools'], ['allworkingtools', 'tools'],
  ['textplusnextplus', 'texting'], ['gmailoutlookmail', 'mail'],
]);

function artKey(value) {
  const key = String(value || '').toLowerCase().replace(/[\s_/-]+/g, '');
  return aliases.get(key) || (artwork.has(key) ? key : '');
}

export function platformArtwork(platform, label = '', category = '') {
  const group = artKey(category);
  const brand = artKey(platform);
  // Website listings share the VPN platform, and tutorials can use a social platform.
  if (['website', 'tutorial', 'tools'].includes(group)) return group;
  if (brand && brand !== 'other') return brand;
  if (group && group !== 'other') return group;
  if (platform && !brand) return '';
  const match = String(label).match(/\b(instagram|tik\s?tok|facebook|twitter|telegram|you\s?tube|snapchat|discord|reddit|linked\s?in|gmail|outlook|text\s?plus|next\s?plus|icloud|vpn|website|x(?=\s+logs?\b))\b/i);
  return match ? artKey(match[1]) : brand || group;
}
