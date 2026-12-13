import { html, raw } from '../lib/html.js';

export const STAR_PATH = 'M50 0C52 31 56 45 80 50C56 55 52 69 50 100C48 69 44 55 20 50C44 45 48 31 50 0Z';
export const star = (cls = 'star', label = '') => html`<svg class="${cls}" viewBox="0 0 100 100" ${label ? raw(`role="img" aria-label="${label}"`) : raw('aria-hidden="true" focusable="false"')}><path d="${STAR_PATH}"/></svg>`;

const NAV = [
  ['/collection', 'Collection'],
  ['/world', 'The World'],
  ['/responsibility', 'Responsibility'],
  ['/forever-house', 'Forever House'],
  ['/journal', 'Journal'],
  ['/circle', 'The Circle'],
];

export function layout({ title, description, path = '/', body, bodyClass = '', image, site }) {
  const full = title ? `${title} — NOCTURNE` : 'NOCTURNE — Design with intention. Made to remain.';
  const desc = description || 'NOCTURNE is an experimental contemporary luxury house. Design with intention. Made to remain.';
  const url = (site.baseUrl || '') + path;
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${full}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${full}">
<meta property="og:description" content="${desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${(site.baseUrl || '') + (image || '/img/editorial/campaign.jpg')}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#171717">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/cormorant-garamond-400-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css">
<script src="/js/site.js" defer></script>
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
<header class="masthead">
  <button class="menu-toggle" aria-expanded="false" aria-controls="site-nav"><span></span><span></span><span class="sr">Menu</span></button>
  <a class="wordmark" href="/" aria-label="NOCTURNE home">${star('star star--mark')}<span>NOCTURNE</span></a>
  <nav id="site-nav" class="site-nav" aria-label="Main">
    <ul>${NAV.map(([href, label]) => html`<li><a href="${href}"${path === href || path.startsWith(href + '/') ? raw(' aria-current="page"') : ''}>${label}</a></li>`)}</ul>
  </nav>
</header>
<main id="main">${body}</main>
<footer class="footer">
  <div class="footer__brand">
    ${star('star star--footer')}
    <p class="wordmark-text">NOCTURNE</p>
    <p class="tagline">Design with intention. Made to remain.</p>
  </div>
  <div class="footer__cols">
    <div><h2>House</h2><ul><li><a href="/about">About</a></li><li><a href="/world">The World of NOCTURNE</a></li><li><a href="/journal">Journal</a></li><li><a href="/circle">The Circle</a></li><li><a href="/contact">Contact</a></li></ul></div>
    <div><h2>Care</h2><ul><li><a href="/responsibility">Responsibility</a></li><li><a href="/forever-house">Forever House</a></li><li><a href="/shipping-returns">Shipping &amp; returns</a></li><li><a href="/passport/SPECIMEN-0001">Product passports</a></li></ul></div>
    <div><h2>Legal</h2><ul><li><a href="/privacy">Privacy</a></li><li><a href="/cookies">Cookies</a></li><li><a href="/terms">Terms</a></li></ul></div>
  </div>
  <p class="footer__note">Collection 001 is in development. No NOCTURNE product is available to buy yet, and product images are concept renders.</p>
  <p class="footer__legal">© ${new Date().getFullYear()} NOCTURNE${site.legalName ? html` · ${site.legalName}` : ''}</p>
</footer>
</body>
</html>`;
}

export const csrfField = (t) => html`<input type="hidden" name="_csrf" value="${t}">`;
// Honeypot + timing fields for public forms; the server rejects bots that fill
// the hidden field or submit faster than a person could.
export const botFields = () => html`<div class="hp" aria-hidden="true"><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></div><input type="hidden" name="t" value="${Date.now()}">`;
