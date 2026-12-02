/**
 * Builds the whole site as one HTML file.
 *
 * A static site is normally a directory: /field-notes/ is a folder with a page
 * in it, and that is what a web address means. Some hosting cannot be given a
 * directory — a file manager that will not upload an archive, or a limit that
 * refuses anything large — and for those, this packs all 142 pages, the
 * stylesheet, the fonts, the scripts and the images into a single file that
 * can be uploaded like any other.
 *
 * Each page is kept in a <template> and swapped into <main> by a hash router,
 * so every internal link becomes #/field-notes/ and still works. The scripts
 * are re-applied after each swap through window.FF, which is why site.js and
 * filter.js separate their global bindings from their content ones.
 *
 * What it costs: search engines index one URL rather than 142, and the
 * per-page titles, descriptions and structured data that the normal build
 * emits are no longer on separate addresses to be found. This is a fallback
 * for getting a site live, not the way to publish it.
 *
 *   npm run single   →   dist-single/index.html
 */
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const OUT = join(ROOT, 'dist-single');

/**
 * Fonts carry this design, but they are also the heaviest thing in front of
 * the first paint. The five the hero itself sets go in the document; the rest
 * are attached once the page is up, and swap in under font-display: swap.
 * Space Mono's regular is critical because the hero's own docket line is set
 * in it; its bold, which draws the bracketed tags further down, is not.
 */
const CRITICAL_FACES = [
  'bodoni-moda-500-normal-latin.woff2',
  'cormorant-garamond-500-normal-latin.woff2',
  'jost-300-normal-latin.woff2',
  'jost-500-normal-latin.woff2',
  'space-mono-400-normal-latin.woff2',
];

const DEFERRED_FACES = [
  'bodoni-moda-400-normal-latin.woff2',
  'cormorant-garamond-400-normal-latin.woff2',
  'cormorant-garamond-600-normal-latin.woff2',
  'jost-400-normal-latin.woff2',
  'space-mono-700-normal-latin.woff2',
];

const FACES = CRITICAL_FACES.concat(DEFERRED_FACES);

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const between = (s, open, close) => {
  const a = s.indexOf(open);
  if (a === -1) return null;
  const start = s.indexOf('>', a) + 1;
  const end = s.lastIndexOf(close);
  return end === -1 ? null : s.slice(start, end);
};

/** Collapse the whitespace a template literal leaves behind, without touching text. */
const squeeze = (html) =>
  html
    .replace(/\n\s*\n/g, '\n')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();

async function main() {
  const files = (await walk(DIST)).filter((f) => f.endsWith('.html'));

  const routes = [];
  for (const file of files) {
    const rel = relative(DIST, file).replace(/\\/g, '/');
    if (rel === '404.html') continue;
    const path = '/' + rel.replace(/index\.html$/, '');
    const html = await readFile(file, 'utf8');
    // A page that only exists to send an old address on is not a page here:
    // the router's aliases send those addresses on instead.
    if (/http-equiv="refresh"/i.test(html)) continue;
    const main = between(html, '<main', '</main>');
    if (!main) continue;
    const title = (/<title>([^<]*)<\/title>/.exec(html) || [, ''])[1];
    routes.push({ path, title, html: squeeze(main) });
  }

  const known = new Set(routes.map((r) => r.path));
  // The feed is a separate file, and the single-file site is published as
  // index.html alone, so a footer link to it would lead nowhere. It is taken
  // out, and the count beside its heading put right.
  const shell = (await readFile(join(DIST, 'index.html'), 'utf8')).replace(
    /(<span class="count">)(\d+)(<\/span><\/h2>\s*<ul class="index-list">(?:(?!<\/ul>)[\s\S])*?)<li><a href="\/feed\.xml">[^<]*<\/a><\/li>/,
    (m, a, n, b) => a + String(Number(n) - 1).padStart(n.length, '0') + b
  );
  const notFound = squeeze(between(await readFile(join(DIST, '404.html'), 'utf8'), '<main', '</main>') ?? '');

  // ---- assets --------------------------------------------------------------

  const b64 = async (p, mime) => `data:${mime};base64,${(await readFile(p)).toString('base64')}`;

  const fontCss = await readFile(join(DIST, 'assets/css/fonts.css'), 'utf8');
  const facesFor = async (list) => {
    let out = fontCss
      .split('@font-face')
      .filter((b) => list.some((f) => b.includes(f)))
      .map((b) => '@font-face' + b)
      .join('');
    for (const f of list) {
      out = out.replace(`url('../fonts/${f}')`, `url('${await b64(join(DIST, 'assets/fonts', f), 'font/woff2')}')`);
    }
    return out;
  };
  const criticalFonts = await facesFor(CRITICAL_FACES);
  const deferredFonts = await facesFor(DEFERRED_FACES);

  const css = await readFile(join(DIST, 'assets/css/site.css'), 'utf8');
  const js = [];
  // cage-mesh.js declares the model cage.js reads, so it has to come first.
  // lexicon.js sets the global lab.js and play.js read, so it comes first, and
  // lab.js before play.js, which draws its image cards with lab.js's helpers.
  for (const f of ['site.js', 'filter.js', 'inci.js', 'lexicon.js', 'lab.js', 'play.js', 'cage-mesh.js', 'cage.js'])
    js.push(await readFile(join(DIST, 'assets/js', f), 'utf8'));

  // Images are re-encoded down: at a data URI every byte is paid for on the
  // first load whether the image is ever scrolled to or not.
  const images = new Map();

  /** Re-encode one -640 file and point both of its URLs at the result. */
  const inline = async (dir, urlBase, file, width, quality) => {
    const buf = await sharp(join(dir, file))
      .resize({ width })
      .webp({ quality, effort: 6 })
      .toBuffer();
    const uri = `data:image/webp;base64,${buf.toString('base64')}`;
    images.set(urlBase + file, uri);
    images.set(urlBase + file.replace('-640', '-1200'), uri);
  };

  const DOWNLOADS_DIR = join(DIST, 'downloads');
  const INLINE_PDFS = !process.argv.includes('--pdfs-alongside');
  const IG = join(DIST, 'assets/img/instagram');
  for (const f of await readdir(IG)) {
    if (!f.endsWith('-640.webp')) continue;
    // The fallback hero — the frame used when content/images/ holds nothing.
    const isHero = f.startsWith('dyfhuz6o8e3');
    await inline(IG, '/assets/img/instagram/', f, isHero ? 880 : 300, isHero ? 76 : 58);
  }

  // Product covers. Small — they are card thumbnails, not plates — but there
  // are five of them, and a cover that does not load is a product card with a
  // hole in it.
  const COVERS = join(DIST, 'assets/img/covers');
  if (existsSync(COVERS)) {
    for (const f of await readdir(COVERS)) {
      if (!f.endsWith('-420.webp')) continue;
      const buf = await sharp(join(COVERS, f)).resize({ width: 420 }).webp({ quality: 72, effort: 6 }).toBuffer();
      const uri = `data:image/webp;base64,${buf.toString('base64')}`;
      images.set('/assets/img/covers/' + f, uri);
      images.set('/assets/img/covers/' + f.replace('-420', '-840'), uri);
    }
  }

  // The supplied hero, which the build writes a folder up from the pull. This
  // loop used to read the pull's folder and nothing else, so a hero coming
  // from content/images/ was the one image on the page left pointing at a file
  // the single build does not carry — a broken picture under the wordmark on
  // any host that was sent index.html on its own.
  if (existsSync(join(DIST, 'assets/img/hero-640.webp'))) {
    await inline(join(DIST, 'assets/img'), '/assets/img/', 'hero-640.webp', 880, 76);
  }
  // The founder's photograph on the About page, for the same reason.
  if (existsSync(join(DIST, 'assets/img/founder-640.webp'))) {
    await inline(join(DIST, 'assets/img'), '/assets/img/', 'founder-640.webp', 640, 76);
  }

  // The free PDFs.
  //
  // Carrying them inside the document costs more than anything else here:
  // each is about half a megabyte and grows by a third as base64, and the
  // browser tokenises every byte of it before the page is interactive.
  //
  // The site is published as this one file and nothing else, so the default is
  // to carry them inside it: they live in the packed view for /shop/, at the end
  // of the document, in front of nothing that has to paint.
  //
  // --pdfs-alongside leaves them beside the file instead, for a host that also
  // takes a folder: COMPANION_FILE keeps /downloads/*.pdf an ordinary link, and
  // the packer copies the PDFs into downloads/ next to index.html.
  const pdfs = new Map();
  if (INLINE_PDFS && existsSync(DOWNLOADS_DIR)) {
    for (const name of await readdir(DOWNLOADS_DIR)) {
      if (!name.endsWith('.pdf')) continue;
      const buf = await readFile(join(DOWNLOADS_DIR, name));
      pdfs.set('/downloads/' + name, `data:application/pdf;base64,${buf.toString('base64')}`);
    }
  }

  /**
   * Each distinct image is carried once and referenced everywhere else.
   *
   * Substituting the data URI at every occurrence was fine while a cover
   * appeared on one page. The shelf put six of them on a hundred and
   * twenty-nine routes, and the same twenty-seven kilobytes went into the
   * document twenty-three times — 3.9 MB of the 8.3 MB file was the same
   * pictures over and over. They are numbered here and resolved from a map at
   * runtime, which costs one small script and takes the file back under five.
   *
   * The `src` is dropped rather than set to a placeholder: an <img> with no
   * source draws nothing and still reserves its box from width and height,
   * where a broken path would draw a broken-image mark until the swap.
   */
  const imageIds = new Map();
  const idFor = (uri) => {
    if (!imageIds.has(uri)) imageIds.set(uri, `i${imageIds.size}`);
    return imageIds.get(uri);
  };

  const fileIds = new Map();
  const fileFor = (path) => {
    if (!fileIds.has(path)) fileIds.set(path, `f${fileIds.size}`);
    return fileIds.get(path);
  };

  const inlineImages = (html) =>
    html
      .replace(/srcset="[^"]*"/g, '')
      .replace(/sizes="[^"]*"/g, '')
      .replace(/src="(\/assets\/img\/[^"]+)"/g, (m, p) =>
        images.has(p) ? `data-img="${idFor(images.get(p))}"` : m
      )
      // Before rewrite() runs, which only looks at hrefs beginning with "/".
      // Once this is a data: URI it is no longer a candidate for routing.
      // A download is carried once, like an image, and given its address when
      // the page is painted. Written into every link it was three megabytes
      // for each page that offers the guides, and two pages do.
      .replace(/href="(\/downloads\/[^"]+)"/g, (m, p) => (pdfs.has(p) ? `data-file="${fileFor(p)}"` : m));

  /**
   * Internal links become routes.
   *
   * Three cases, and the order matters:
   *
   * 1. A page. /field-notes/ becomes #/field-notes/. An in-page fragment is
   *    matched on its path alone — /industries/#beauty routes to the page and
   *    drops the anchor, because the address bar's fragment is what the router
   *    reads and it cannot hold two. Getting the reader to the right page
   *    beats not linking at all.
   * 2. A file shipped next to this one — the feed, the manifest, the free
   *    PDFs in downloads/. Those really are at that address on the
   *    server, so they stay ordinary links. A type missing from this list is
   *    not a broken link but a dead one: case 3 turns it into a span that
   *    still looks like whatever it was wearing, so a download button keeps
   *    its border and its label and quietly does nothing.
   * 3. Anything else stops being a link.
   *
   * Case 3 used to replace the anchor with a bare <span class="was-link">,
   * which threw away whatever the anchor was wearing. The ten industry cards
   * on the home page are <a class="plate tilt reveal">, and .plate is the
   * positioned box their absolute 01-10 numeral hangs off; stripped of the
   * class, every numeral escaped to the enclosing <section> and all ten
   * stacked in one corner on top of the heading. So the attributes come
   * across, and was-link is appended to the class rather than replacing it.
   */
  const COMPANION_FILE = /\.(xml|webmanifest|txt|json|pdf)$/;

  const rewrite = (html) =>
    html.replace(
      /<a\b([^>]*?)href="(\/[^"]*)"([^>]*?)>([\s\S]*?)<\/a>/g,
      (m, pre, href, post, text) => {
        const path = href.split('#')[0];
        if (known.has(href)) return `<a${pre}href="#${href}"${post}>${text}</a>`;
        if (known.has(path)) return `<a${pre}href="#${path}"${post}>${text}</a>`;
        if (COMPANION_FILE.test(path)) return m;

        // Both tags are replaced together. Swapping only the opening one
        // leaves a stray </a> for the parser to guess at.
        const attrs = (pre + post).replace(/\s(?:target|rel|download)="[^"]*"/g, '');
        const kept = /class="([^"]*)"/.test(attrs)
          ? attrs.replace(/class="([^"]*)"/, (_, c) => `class="${c} was-link"`)
          : `${attrs} class="was-link"`;
        return `<span${kept}>${text}</span>`;
      }
    );

  // ---- assemble ------------------------------------------------------------

  /**
   * The curtain has to be able to paint before its own stylesheet exists.
   *
   * A browser cannot start on <body> until <head> is parsed, and the head here
   * carries a quarter of a megabyte of fonts and CSS — on a slow line that is
   * over a second in which nothing at all is on screen, which is precisely the
   * second the curtain is for. So the rules it needs are pulled out and put in
   * front, and everything else moves into the body behind it.
   */
  const curtainRules = [
    (/:root\s*\{[^}]*\}/.exec(css) || [''])[0],
    ...(css.match(/\.curtain[^{]*\{[^}]*\}/g) ?? []),
    ...(css.match(/@keyframes curtain-[a-z]+\s*\{[\s\S]*?\n\}/g) ?? []),
  ].join('\n');

  // The folder build points at /assets/brand/favicon.svg, which does not exist
  // beside a single file, so the packer dropped the icon links entirely — and a
  // document that declares no icon makes the browser ask for /favicon.ico on
  // every visit and take a 404 for it, then show a blank tab. At 439 bytes the
  // mark is cheaper inlined than the failed request it replaces.
  const faviconPath = join(DIST, 'assets/brand/favicon.svg');
  const favicon = existsSync(faviconPath)
    ? `<link rel="icon" href="data:image/svg+xml;base64,${(await readFile(faviconPath)).toString('base64')}" type="image/svg+xml">\n`
    : '';

  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${routes.find((r) => r.path === '/').title}</title>
<meta name="description" content="${(/<meta name="description" content="([^"]*)"/.exec(shell) || [, ''])[1]}">
${favicon}<link rel="manifest" href="/site.webmanifest">
<style>${curtainRules}</style>`;

  const mainStyles = `<style>${criticalFonts}\n${css}
/* Links to addresses that do not exist inside a single file keep their words
   without pretending to be clickable. */
.was-link{text-decoration:none;cursor:default}
</style>`;

  const body = between(shell, '<body', '</body>');
  const mainStart = body.indexOf('<main');
  const mainOpenEnd = body.indexOf('>', mainStart) + 1;
  const mainEnd = body.lastIndexOf('</main>');
  // The shell still carries the <script src> tags the normal build emits, and
  // in one file there is nothing at those addresses to fetch.
  const stripScripts = (html) => html.replace(/<script[^>]*\bsrc=[^>]*><\/script>/g, '');

  const home = routes.find((r) => r.path === '/');

  const beforeMain = body.slice(0, mainOpenEnd);
  const curtainEnd = beforeMain.indexOf('</script>') + '</script>'.length;
  const curtain = beforeMain.slice(0, curtainEnd);
  const restOfShell = beforeMain.slice(curtainEnd);

  const shellBody =
    curtain +
    mainStyles +
    stripScripts(rewrite(inlineImages(restOfShell))) +
    rewrite(inlineImages(home.html)) +
    stripScripts(rewrite(inlineImages(body.slice(mainEnd))));

  // Pages are held as inert text, not as <template>. A template's contents are
  // still parsed into a document fragment while the page loads, and building
  // 141 of those before anything can be shown is most of what made the
  // single-file version slow to open. A script of type text/html is never
  // looked at until the router reads it.
  const views = routes
    .map(
      (r) =>
        `<script type="text/html" data-route="${r.path}" data-title="${r.title.replace(
          /"/g,
          '&quot;'
        )}">${rewrite(inlineImages(r.html)).replace(/<\/script/gi, '<\\/script')}</script>`
    )
    .join('\n');

  const router = `
(function () {
  'use strict';
  var main = document.getElementById('main');
  var miss = ${JSON.stringify(rewrite(notFound))};
  var views = {};

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function paint(path) {
    var t = views[path];
    // The pages are stored with their own closing script tags written as
    // <\\/script, so they can sit inside one. Put the real tag back. (The
    // pattern here used to match the unescaped form, which is never there, and
    // nothing noticed until a page carried a data block of its own.)
    main.innerHTML = t ? t.textContent.replace(/<\\\\\\/script/gi, '<' + '/script') : miss;
    document.title = t ? t.getAttribute('data-title') : 'Page not found';
    // The masthead sits outside <main>, so it survives the swap — including
    // the mobile menu's open state. Closing the panel without also resetting
    // the button leaves it reading "Close" over a shut menu, and telling a
    // screen reader it is expanded.
    var nav = document.getElementById('nav');
    if (nav) nav.setAttribute('data-open', 'false');
    var toggle = document.querySelector('.nav-toggle');
    if (toggle) {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = 'Menu';
    }
    if (window.FF) {
      // Before initContent, which measures layout: an image whose source has
      // not been set yet has no height for the reveal and the spine to read.
      if (FF.paintImages) FF.paintImages();
      if (FF.initContent) FF.initContent();
      if (FF.initFilters) FF.initFilters();
      if (FF.initInci) FF.initInci();
      if (FF.initLab) FF.initLab();
      if (FF.initPlay) FF.initPlay();
      if (FF.initCage) FF.initCage();
      // The currency selector is inside <main>, so a swap replaces it with a
      // fresh, unpopulated one — and the reader's chosen currency has to be
      // read back out of storage and reapplied to the new prices.
      if (FF.initCurrency) FF.initCurrency();
    }
  }

  /**
   * Pages cross-fade rather than cutting. Without it a swap is a hard jump
   * with no sense of having gone anywhere — the one place the single-file
   * build feels unlike the site it is standing in for. The outgoing page is
   * given a moment to leave, then the new one is painted and scrolled to the
   * top before it is shown, so the reader never sees the middle of it.
   */
  function render(path, animate) {
    if (reduced || !animate) {
      paint(path);
      main.style.opacity = '';
      main.style.transform = '';
      return;
    }
    main.style.transition = 'opacity .16s ease, transform .16s ease';
    main.style.opacity = '0';
    main.style.transform = 'translateY(6px)';
    setTimeout(function () {
      paint(path);
      window.scrollTo(0, 0);
      requestAnimationFrame(function () {
        main.style.transition = 'opacity .34s cubic-bezier(.2,.8,.3,1), transform .34s cubic-bezier(.2,.8,.3,1)';
        main.style.opacity = '1';
        main.style.transform = 'none';
      });
    }, 160);
  }

  /**
   * Every route ends in a slash, and an address arriving from outside often
   * does not — a link in a bio, a pasted URL, something typed from memory.
   * Matching those strictly is how a working page becomes a 404 for a reader
   * who did nothing wrong, so the near misses are resolved rather than
   * rejected. Only the exact key is used to look the view up.
   */
  function resolve(path) {
    if (!path) return '/';
    var q = path.indexOf('?');
    if (q > -1) path = path.slice(0, q);
    if (path.charAt(0) !== '/') path = '/' + path;
    if (views[path]) return path;
    if (path.charAt(path.length - 1) !== '/' && views[path + '/']) return path + '/';
    if (path.length > 1 && path.charAt(path.length - 1) === '/' && views[path.slice(0, -1)])
      return path.slice(0, -1);
    var low = path.toLowerCase();
    if (views[low]) return low;
    if (views[low + '/']) return low + '/';
    // The words people actually type or put in a bio for a page whose real
    // name is different. A donation link that 404s loses the donation.
    var key = low.charAt(low.length - 1) === '/' ? low : low + '/';
    if (ALIAS[key] && views[ALIAS[key]]) return ALIAS[key];
    // One word that starts like exactly one page's name ("/donat", "/fieldnotes").
    var word = key.slice(1, -1).replace(/[^a-z]/g, '');
    if (word.length >= 4 && key.split('/').length === 3) {
      var near = Object.keys(views).filter(function (r) {
        return r.split('/').length === 3 && r.slice(1, -1).replace(/[^a-z]/g, '').indexOf(word.slice(0, 4)) === 0;
      });
      if (near.length === 1) return near[0];
    }
    return path;
  }

  var ALIAS = {
    '/donation/': '/donate/', '/donations/': '/donate/', '/donating/': '/donate/', '/give/': '/donate/',
    '/giving/': '/donate/', '/support/': '/donate/', '/fund/': '/donate/', '/tip/': '/donate/', '/paypal/': '/donate/',
    '/store/': '/shop/', '/products/': '/shop/', '/guides/': '/shop/', '/downloads/': '/shop/',
    '/tool/': '/tools/', '/notes/': '/field-notes/', '/blog/': '/field-notes/', '/investigations/': '/field-notes/',
    '/instagram/': '/archive/', '/research/': '/field-notes/', '/feed/': '/field-notes/', '/home/': '/', '/index.html/': '/', '/founder/': '/about/', '/contact-us/': '/contact/',
  };

  function current() {
    var h = location.hash;
    // Only #/ is a route. #main and #industries are anchors within the page
    // that is already showing, and re-rendering on those would throw away the
    // reader's position every time they used the skip link.
    if (h.indexOf('#/') === 0) return resolve(h.slice(1));

    // No route in the fragment. If the server handed us a path anyway — an
    // .htaccess that sends every address here, or a host that serves this file
    // for anything it cannot find — that path is what the reader asked for.
    var p = location.pathname;
    if (p && p !== '/' && p !== '/index.html') {
      var hit = resolve(p);
      if (views[hit]) return hit;
    }
    return null;
  }

  // Rendered by the document itself, so the first pass has nothing to do.
  var showing = '/';
  function apply(scroll) {
    var path = current() || '/';
    if (path !== showing) {
      showing = path;
      render(path, scroll);
      // The animated path scrolls to the top itself, once the new page is in
      // place — doing it here would scroll the outgoing one.
      if (scroll && reduced) window.scrollTo(0, 0);
    } else if (location.hash && location.hash.indexOf('#/') !== 0) {
      var el = document.getElementById(location.hash.slice(1));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  window.addEventListener('hashchange', function () { apply(true); });

  // The scripts sit ahead of the page data so the cage and the opening
  // sequence can start while the rest of the document is still arriving. That
  // means the views are not in the DOM yet at this point, so collecting them
  // waits for the parser to finish.
  function start() {
    Array.prototype.forEach.call(document.querySelectorAll('script[data-route]'), function (t) {
      views[t.getAttribute('data-route')] = t;
    });
    apply(false);
  }

  // A path-shaped arrival gets the fragment it should have had, so that going
  // back, sharing, or reloading all land on the same page as the first visit.
  if (location.hash.indexOf('#/') !== 0 && location.pathname !== '/' && location.pathname !== '/index.html') {
    var landed = location.pathname;
    document.addEventListener('DOMContentLoaded', function () {
      if (views[resolve(landed)]) history.replaceState(null, '', '#' + resolve(landed));
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();`;

  // Fonts the hero does not need are attached after the page is up, so their
  // bytes never sit in front of the first paint.
  const lateFonts = `
(function () {
  function add() {
    var s = document.createElement('style');
    s.textContent = ${JSON.stringify(deferredFonts)};
    document.head.appendChild(s);
  }
  if ('requestIdleCallback' in window) requestIdleCallback(add, { timeout: 2000 });
  else setTimeout(add, 400);
})();`;

  // Written after every page has been through inlineImages, so the map holds
  // exactly the images the document actually references.
  //
  // This used to be emitted as `window.FF_IMG={i0:"data:...",...}` — a couple
  // of megabytes of JavaScript object literal, which the engine has to parse as
  // source before the page can do anything. It was the single biggest cost in
  // opening the file: interactive sat around 1.5s with no network involved.
  //
  // As `application/json` the engine skips the block entirely at load, and
  // JSON.parse on a string is far quicker than parsing the equivalent literal.
  // It is parsed on the first paint rather than at startup, and cached, so the
  // cost lands after the first screen is up instead of before it.
  const imageJson = JSON.stringify(Object.fromEntries([...imageIds].map(([uri, id]) => [id, uri])))
    // `</script>` cannot appear in base64, but the escape costs nothing and
    // stops any future payload from closing the block early.
    .replace(/</g, '\\u003c');

  const imageMap =
    `(function(){var MAP=null;` +
    `function map(){if(!MAP){var el=document.getElementById('ff-img');MAP=el?JSON.parse(el.textContent):{};}return MAP;}` +
    `function paint(root){var n=(root||document).querySelectorAll('img[data-img]');` +
    `if(!n.length){files(root);return;}var m=map();` +
    `for(var i=0;i<n.length;i++){var s=m[n[i].getAttribute('data-img')];` +
    `if(s){n[i].src=s;n[i].removeAttribute('data-img');}}files(root);}` +
    `var FILES=null;function files(root){var a=(root||document).querySelectorAll('a[data-file]');if(!a.length)return;` +
    `if(!FILES){var el=document.getElementById('ff-file');FILES=el?JSON.parse(el.textContent):{};}` +
    `for(var i=0;i<a.length;i++){var u=FILES[a[i].getAttribute('data-file')];if(u){a[i].href=u;a[i].removeAttribute('data-file');}}}` +
    `window.FF=window.FF||{};window.FF.paintImages=paint;` +
    `if(document.readyState!=='loading')paint();` +
    `else document.addEventListener('DOMContentLoaded',function(){paint();});})();`;

  const fileJson = fileIds.size
    ? `\n<script type="application/json" id="ff-file">${JSON.stringify(
        Object.fromEntries([...fileIds].map(([path, id]) => [id, pdfs.get(path)]))
      )}</script>`
    : '';

  await mkdir(OUT, { recursive: true });
  // The image payload sits last, after the routes: nothing before it waits on
  // it, and the parser reaches the first screen without walking through it.
  const doc = `<!doctype html>\n<html lang="en" data-single>\n<head>\n${head}\n</head>\n<body>\n${shellBody}\n<script>${imageMap}\n${js.join(
    '\n;\n'
  )}\n${router}\n${lateFonts}\n</script>\n${views}\n<script type="application/json" id="ff-img">${imageJson}</script>${fileJson}\n</body>\n</html>\n`;
  await writeFile(join(OUT, 'index.html'), doc);

  // The footer links /feed.xml and the newsletter automation reads it, so the
  // feed has to exist on the server even when the pages do not. robots.txt and
  // the server config are the same kind of thing: small files that are not
  // routes and cannot be packed into the document.
  //
  // No sitemap.xml. A sitemap lists addresses a crawler can fetch, and in this
  // build every page lives behind a #/ fragment of one address — a fragment is
  // not a separate URL to a crawler, so a sitemap here would list one entry
  // 142 times over. Publishing dist/ instead is what earns a real sitemap.
  const COMPANIONS = ['feed.xml', 'rss.xml', 'site.webmanifest'];
  const copied = [];
  for (const name of COMPANIONS) {
    const from = join(DIST, name);
    if (!existsSync(from)) continue;
    await writeFile(join(OUT, name), await readFile(from));
    copied.push(name);
  }

  // Also written out as plain files. The document does not need them — the
  // buttons inside it carry the bytes — but they cost nothing here and they
  // are what you would publish if you ever served dist/ instead.
  if (existsSync(DOWNLOADS_DIR)) {
    await mkdir(join(OUT, 'downloads'), { recursive: true });
    for (const name of await readdir(DOWNLOADS_DIR)) {
      await writeFile(join(OUT, 'downloads', name), await readFile(join(DOWNLOADS_DIR, name)));
      copied.push('downloads/' + name);
    }
  }


  // dist/robots.txt points at a sitemap this build does not produce, and a
  // Sitemap: line for a file that 404s is worse than no line at all.
  await writeFile(join(OUT, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  copied.push('robots.txt');

  // dist/404.html loads /assets/css/site.css, which does not exist next to a
  // single-file deploy — it would arrive unstyled. This one carries its own.
  await writeFile(
    join(OUT, '404.html'),
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Page not found — FERAL FEMME</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center;
         background: #100c0d; color: #fdfcfc; text-align: center; padding: 2rem;
         font: 400 1rem/1.6 Jost, "Helvetica Neue", Arial, sans-serif; }
  h1 { font-size: clamp(2rem, 7vw, 3.4rem); font-weight: 500; letter-spacing: .04em;
       margin: 0 0 .6rem; }
  p { color: rgba(253,252,252,.68); max-width: 46ch; margin: 0 auto 2rem; }
  a { display: inline-block; min-height: 24px; padding: .85rem 1.6rem;
      border: 1px solid #b80f1d; color: #fdfcfc; text-decoration: none;
      letter-spacing: .16em; text-transform: uppercase; font-size: .7rem; }
  a:hover, a:focus-visible { background: #b80f1d; }
</style>
</head>
<body>
  <main>
    <h1>Page not found</h1>
    <p>That address does not exist here. Everything FERAL FEMME publishes is reachable from the front page.</p>
    <a href="/">Back to the front page</a>
  </main>
</body>
</html>
`
  );
  copied.push('404.html');
  // The shared .htaccess plus the one rule only this build needs. In the
  // normal build /find-us/ is a real directory; here it is nothing at all, so
  // without this an address someone typed, pasted or put in a bio dies at the
  // server before the router ever sees it. Anything that is not a real file
  // is handed to index.html, and the router reads the path off location.
  const shared = join(ROOT, 'public', '.htaccess');
  if (existsSync(shared)) {
    const spa = `

# --- single-file build only -------------------------------------------------
#
# Every page lives inside index.html. A request for /find-us/ is not a file on
# disk, so it has to be handed to the document that can render it; the router
# then reads location.pathname and shows the right page. Real files — the feed,
# robots.txt, the manifest — are matched first and served as themselves.
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule ^ /index.html [L]
</IfModule>
`;
    await writeFile(join(OUT, '.htaccess'), (await readFile(shared, 'utf8')) + spa);
    copied.push('.htaccess');
  }

  console.log(`Packed ${routes.length} pages into one file`);
  console.log(`  ${(doc.length / 1024 / 1024).toFixed(2)} MB  →  dist-single/index.html`);
  if (copied.length) console.log(`  alongside it: ${copied.join(', ')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
