import { layout } from '../templates/layout.mjs';
import {
  label,
  sectionHead,
  supportBanner,
  note,
  reviewStamp,
  shelf,
} from '../templates/components.mjs';
import { esc, typo, slugify, isoDate } from '../lib/util.mjs';

/** Every decoder shares the same shell: search box, category chips, filtered list. */
function decoderShell({
  site,
  data,
  path,
  description,
  categories,
  items,
  covers = {},
  footer = '',
  lead = '',
  // a decoder whose instrument belongs under its own title, not above it
  intro = '',
  eyebrow = 'Free tool',
  // Who is on this page. A decoder is used by somebody testing a claim; the
  // archive and the reading list are read. They are not shown the same shelf.
  tier = 'professional',
  scripts = true,
}) {
  const body = `${lead}
<section class="section--tight" style="padding-top:clamp(2.5rem,6vw,5rem);">
  <div class="wrap">
    ${sectionHead({
      eyebrow,
      title: data.title,
      lede: data.summary,
      wide: true,
      level: 1,
      stamp: `${items.length} entries \u00b7 free to use`,
    })}

    ${intro}

    <div class="search">
      <label class="visually-hidden" for="q">Search ${esc(data.title.toLowerCase())}</label>
      <input id="q" type="search" placeholder="Search…" autocomplete="off" data-search="${esc(data.slug)}">
      <p class="search__count" data-search-count hidden></p>
    </div>

    ${
      categories.length > 1
        ? `<div class="tracker-controls" data-filter-group="category">
            <button class="chip" type="button" aria-pressed="true" data-filter="all">All ${items.length}</button>
            ${categories
              .map(
                (c) => `<button class="chip" type="button" aria-pressed="false" data-filter="${esc(slugify(c))}">${esc(c)}</button>`
              )
              .join('')}
          </div>`
        : ''
    }

    <div data-filter-list>${items.map((i) => i.html).join('')}</div>
    <p class="empty" data-empty hidden>Nothing matches that search.</p>

    ${footer}
    ${reviewStamp(data)}
  </div>
</section>

${shelf(site, covers, { tier, limit: 2 })}
${supportBanner(site)}
`;

  return layout({
    site,
    title: data.title,
    description,
    path,
    body,
    // a decoder with its own behaviour passes the list it needs
    scripts: Array.isArray(scripts) ? scripts : scripts ? ['/assets/js/filter.js'] : [],
    schema: {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: data.title,
      description: data.summary,
      dateModified: isoDate(data.reviewed),
      creator: { '@type': 'Organization', name: site.name, url: site.url },
      isAccessibleForFree: true,
    },
  });
}

const wrapItem = (id, category, text, inner) =>
  `<article class="entry reveal" id="${esc(id)}" data-category="${esc(slugify(category ?? ''))}" data-text="${esc(
    text.toLowerCase()
  )}">${inner}</article>`;

// ------------------------------------------------------------------- index

export function renderToolsIndex({ site, data, covers = {} }) {
  // Two shelves. The first four take something of the reader's own — a label,
  // a page of copy, a guess, a question. The rest are files to look things up
  // in. They were one undifferentiated grid, which put the one thing a visitor
  // can do in the same row as six things a visitor can read.
  const instruments = [
    ['01', 'Label Scanner', '/tools/scan/', 'Start here', 'Type or paste a product label. Read back what comes from an animal, which words are selling, and what each certification does not cover.'],
    ['02', 'Animal or Not?', '/tools/animal-or-not/', 'A game · two minutes', 'Ten names as a label prints them. Cera Alba, CI 75470, nubuck: did each one come from an animal? With a score card to share.'],
    ['03', 'What’s It Made Of?', '/tools/fibres/', 'For the wardrobe', 'Type in the label sewn inside a garment. See how much of it came from an animal, what that cost, and what exists instead.'],
    ['04', 'Compare the Marks', '/tools/compare/', 'At the shelf', `Two logos, both looking like a promise. Put up to three of ${data.certifications.schemes.length} schemes side by side and see what each one does not cover.`],
    ['05', 'Spot the Greenwash', '/tools/spot/', 'A quiz · two minutes', 'Ten claims off the kind of packaging you buy every week. Which ones tell you anything? With a score card to share.'],
    ['06', 'Message Builder', '/tools/ask/', 'Ask the brand', 'A short, polite message asking a brand what evidence is behind a claim, written for you and sent from your own email.'],
  ];
  const forBrands = ['07', 'Claim Checker', '/tools/claims/', 'For brands', `Paste your own copy before it ships. See which of ${data.greenwashing.terms.length} terms it uses, which have no agreed meaning, and what to have ready for each.`];

  const tools = [
    ['08', 'Certification Decoder', '/tools/certifications/', 'Cross-industry literacy', `Who runs a label, what it verifies, and what it does not. ${data.certifications.schemes.length} schemes.`],
    ['09', 'Greenwashing Decoder', '/tools/greenwashing/', 'Cross-industry literacy', `What brands claim, and what the term actually means. ${data.greenwashing.terms.length} terms.`],
    ['10', 'Material Decoder', '/tools/materials/', 'Fashion & home', `What a fibre, leather, filling, or fabric really is — and what it costs. ${data.materials.materials.length} materials.`],
    ['11', 'Ingredient Decoder', '/tools/ingredients/', 'Beauty & home', `Paste an ingredients list and read back what each substance is, and what it cost. ${data.ingredients.ingredients.length} entries.`],
    ['12', 'Record Checker', '/tools/record/', 'Corporate accountability', `Documented regulatory actions, rulings, and findings, each tied to a named public source. ${data.record.findings.length} entries.`],
    ['13', 'Where to Act', '/tools/act/', 'Take action', `Established organisations working on the two subjects we hold at equal weight. ${data.act.organisations.length} listed.`],
    ['14', 'The Reading List', '/library/', 'Research', `The investigations and databases the field notes are built from. ${data.library.entries.length} entries.`],
  ];

  const body = `
<section class="section--tight" style="padding-top:clamp(2.5rem,6vw,5rem);">
  <div class="wrap">
    ${sectionHead({
      eyebrow: 'Free tools',
      title: 'Awareness, made usable',
      stamp: `${instruments.length + 1 + tools.length} tools \u00b7 all free`,
      lede: 'Reading is the first step; these are the second. Every tool is free — no account, no sign-up, no payment — and every entry names the source it rests on.',
      wide: true,
      level: 1,
    })}

    <h2 class="tools-shelf">Play, check and compare</h2>
    <div class="grid grid--3 tools-instruments">
      ${instruments
        .map(
          ([n, name, href, cat, text]) => `<a class="plate plate--instrument tilt reveal" href="${esc(href)}" style="text-decoration:none;color:inherit;display:block;">
            <div class="plate__number display">${n}</div>
            <p class="row__index" style="margin-bottom:.5rem;">${esc(cat)}</p>
            <h3 class="plate__name">${esc(name)}</h3>
            <p style="font-size:.9375rem;line-height:1.6;color:var(--ink-muted);margin:0 0 1.25rem;">${typo(text)}</p>
            <span class="arrow">Open</span>
          </a>`
        )
        .join('')}
    </div>

    <h2 class="tools-shelf">For brands</h2>
    <a class="plate plate--instrument plate--wide tilt reveal" href="${esc(forBrands[2])}" style="text-decoration:none;color:inherit;display:block;">
      <div class="plate__number display">${forBrands[0]}</div>
      <p class="row__index" style="margin-bottom:.5rem;">${esc(forBrands[3])}</p>
      <h3 class="plate__name">${esc(forBrands[1])}</h3>
      <p style="font-size:.9375rem;line-height:1.6;color:var(--ink-muted);margin:0 0 1.25rem;max-width:60ch;">${typo(forBrands[4])}</p>
      <span class="arrow">Open</span>
    </a>

    <h2 class="tools-shelf">Look something up</h2>
    <div class="grid grid--3">
      ${tools
        .map(
          ([n, name, href, cat, text]) => `<a class="plate tilt reveal" href="${esc(href)}" style="text-decoration:none;color:inherit;display:block;">
            <div class="plate__number display">${n}</div>
            <p class="row__index" style="margin-bottom:.5rem;">${esc(cat)}</p>
            <h3 class="plate__name">${esc(name)}</h3>
            <p style="font-size:.8125rem;line-height:1.65;color:var(--ink-muted);margin:0 0 1.25rem;">${typo(text)}</p>
            <span class="arrow">Open</span>
          </a>`
        )
        .join('')}
    </div>

    <div style="margin-top:3rem;">
      ${note(
        'A limit worth stating',
        `<p class="mb-0">These tools read public records and published standards. They cannot tell you a company is ethical — only what has been documented. The absence of a record is not evidence of good practice; it is frequently evidence that nobody has looked.</p>`
      )}
    </div>
  </div>
</section>

${shelf(site, covers, { tier: 'professional', limit: 2 })}
${supportBanner(site)}
`;

  return layout({
    site,
    title: 'Free Tools',
    description:
      'Fourteen free tools: a label scanner, an animal-or-not game, a garment label reader, a certification comparison, a greenwashing quiz, a message builder, a claim checker for brands, and seven reference files.',
    path: '/tools/',
    body,
  });
}

// -------------------------------------------------------------- decoders

export function renderCertifications({ site, data, covers = {} }) {
  const categories = [...new Set(data.schemes.map((s) => s.cat))].sort();
  const items = data.schemes.map((s) => ({
    html: wrapItem(
      slugify(s.name),
      s.cat,
      `${s.name} ${s.runby} ${s.verifies} ${s.notguarantee}`,
      `<div class="entry__head">
        <h2 class="entry__name"><a href="/tools/certifications/${esc(slugify(s.name))}/">${typo(s.name)}</a></h2>
        <span class="tag">${esc(s.cat)}</span>
      </div>
      <p class="entry__runby">Run by ${esc(s.runby)}</p>
      <div class="detail-grid">
        <div class="panel"><h3>What it verifies</h3><p>${typo(s.verifies)}</p></div>
        <div class="panel panel--warn"><h3>What it does not guarantee</h3><p>${typo(s.notguarantee)}</p></div>
      </div>
      <p class="src-note">Source — ${typo(s.src)}</p>`
    ),
  }));

  return decoderShell({
    site,
    data,
    covers,
    path: '/tools/certifications/',
    description:
      'What Leaping Bunny, PETA, Certified Vegan, RSPCA Assured, GOTS, Fairtrade, B Corp, FSC and others actually verify — and what each one does not.',
    categories,
    items,
  });
}

export function renderGreenwashing({ site, data, covers = {} }) {
  const categories = [...new Set(data.terms.map((t) => t.cat))].sort();
  const items = data.terms.map((t) => ({
    html: wrapItem(
      slugify(t.term),
      t.cat,
      `${t.term} ${t.claim} ${t.actual}`,
      `<div class="entry__head">
        <h2 class="entry__name"><a href="/tools/greenwashing/${esc(slugify(t.term))}/">${typo(t.term)}</a></h2>
        <span class="tag">${esc(t.cat)}</span>
      </div>
      <div class="detail-grid">
        <div class="panel panel--warn"><h3>What brands imply</h3><p>${typo(t.claim)}</p></div>
        <div class="panel"><h3>What it actually means</h3><p>${typo(t.actual)}</p></div>
      </div>
      ${t.src ? `<p class="src-note">Source — ${typo(t.src)}</p>` : ''}`
    ),
  }));

  return decoderShell({
    site,
    data,
    covers,
    path: '/tools/greenwashing/',
    description:
      'A reference for the language brands use when they want to suggest virtue without committing to it — what is implied, and what the term actually means.',
    categories,
    items,
  });
}

export function renderMaterials({ site, data, covers = {} }) {
  const categories = [...new Set(data.materials.map((m) => m.cat))].sort();
  const items = data.materials.map((m) => ({
    html: wrapItem(
      slugify(m.name),
      m.cat,
      `${m.name} ${m.what} ${m.welfare} ${m.environment}`,
      `<div class="entry__head">
        <h2 class="entry__name"><a href="/tools/materials/${esc(slugify(m.name))}/">${typo(m.name)}</a></h2>
        <span class="tag">${esc(m.cat)}</span>
      </div>
      <p class="entry__runby">${typo(m.what)}</p>
      <div class="detail-grid">
        <div class="panel panel--warn"><h3>Animal welfare</h3><p>${typo(m.welfare)}</p></div>
        <div class="panel"><h3>Environment</h3><p>${typo(m.environment)}</p></div>
      </div>
      ${m.alternatives ? `<div class="panel" style="margin-top:1.5rem;"><h3>Alternatives</h3><p>${typo(m.alternatives)}</p></div>` : ''}
      ${m.src ? `<p class="src-note">Source — ${typo(m.src)}</p>` : ''}`
    ),
  }));

  return decoderShell({
    site,
    data,
    covers,
    path: '/tools/materials/',
    description:
      'What a fibre, leather, filling, or fabric really is — its animal-welfare position, its environmental cost, and the alternatives that exist.',
    categories,
    items,
  });
}

export function renderIngredients({ site, data, covers = {} }) {
  const categories = [...new Set(data.ingredients.map((i) => i.cat))].sort();
  const items = data.ingredients.map((i) => ({
    html: wrapItem(
      slugify(i.name),
      i.cat,
      `${i.name} ${(i.aliases ?? []).join(' ')} ${i.what} ${i.note ?? ''}`,
      `<div class="entry__head">
        <h2 class="entry__name"><a href="/tools/ingredients/${esc(slugify(i.name))}/">${typo(i.name)}</a></h2>
        <span class="tag">${esc(i.cat)}</span>
      </div>
      <p class="entry__runby">${typo(i.what)}</p>
      ${i.note ? `<div class="panel${i.cat === 'Animal' ? ' panel--warn' : ''}"><h3>What it costs</h3><p>${typo(i.note)}</p></div>` : ''}
      ${
        (i.aliases ?? []).length
          ? `<p class="src-note">Also listed as — ${i.aliases.map((a) => esc(a)).join(' \u00b7 ')}</p>`
          : ''
      }`
    ),
  }));

  // The paste box is the point of this decoder: an INCI list is unreadable by
  // design, and reading one name at a time is what nobody does standing in a
  // shop. It degrades to the list below when JavaScript does not run.
  const intro = `<div class="panel" data-inci hidden style="margin-bottom:var(--s5);">
      <h2>Paste an ingredients list</h2>
      <p>Straight off the back of the bottle. Names are matched against the ${data.ingredients.length} entries in this file, aliases included.</p>
      <label class="visually-hidden" for="inci">Ingredients list</label>
      <textarea id="inci" rows="4" data-inci-input placeholder="Aqua, Glycerin, Cera Alba, Carmine, Parfum…"></textarea>
      <div class="tracker-controls">
        <button class="chip" type="button" data-inci-run aria-pressed="false">Decode</button>
        <button class="chip" type="button" data-inci-sample aria-pressed="false">Use a sample list</button>
        <button class="chip" type="button" data-inci-clear aria-pressed="false">Clear</button>
      </div>
      <div data-inci-out hidden></div>
    </div>`;

  return decoderShell({
    site,
    data,
    covers,
    path: '/tools/ingredients/',
    description:
      'What each substance on an ingredients list is, where it comes from, and whether an animal paid for it. Paste a list or read the file.',
    categories,
    items,
    intro,
    footer: data.note
      ? note('How to read this', `<p class="mb-0">${typo(data.note)}</p>`)
      : '',
    scripts: ['/assets/js/filter.js', '/assets/js/inci.js'],
  });
}

export function renderRecord({ site, data, covers = {} }) {
  const categories = [...new Set(data.findings.map((f) => f.sector))].sort();
  const items = data.findings.map((f) => ({
    html: wrapItem(
      slugify(f.name),
      f.sector,
      `${f.name} ${f.sector} ${f.finding}`,
      `<div class="entry__head">
        <h2 class="entry__name"><a href="/tools/record/${esc(slugify(f.name))}/">${typo(f.name)}</a></h2>
        <span class="tag">${esc(f.sector)}</span>
      </div>
      <div class="panel"><h3>Documented finding</h3><p>${typo(f.finding)}</p></div>
      <p class="src-note">Source — ${typo(f.src)}${
        f.url ? ` · <a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">Open the record</a>` : ''
      }${(f.more || [])
        .map(
          (m) =>
            ` · <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.label)}</a>`
        )
        .join('')}</p>`
    ),
  }));

  const footer = `<div style="margin-top:2.5rem;">${note(
    'What this holds, and what it does not',
    `<p class="mb-0">This holds only what the public record shows — regulatory actions, court rulings, and formal findings, each tied to a named source. Absence of a record is not evidence of good practice. A company may be absent because it has never been investigated.</p>`
  )}</div>`;

  return decoderShell({
    site,
    data,
    covers,
    path: '/tools/record/',
    description:
      'Documented regulatory actions, court rulings, and formal findings against named companies and sectors, each tied to a public source.',
    categories,
    items,
    footer,
  });
}

export function renderAct({ site, data, covers = {} }) {
  const categories = [...new Set(data.organisations.map((o) => o.cat))].sort();
  const items = data.organisations.map((o) => ({
    html: wrapItem(
      slugify(o.name),
      o.cat,
      `${o.name} ${o.cat} ${o.what}`,
      `<div class="entry__head">
        <h2 class="entry__name">${typo(o.name)}</h2>
        <span class="tag">${esc(o.cat)}</span>
      </div>
      <p style="font-size:.9375rem;line-height:1.7;color:var(--ink-muted);max-width:70ch;">${typo(o.what ?? '')}</p>
      <p style="margin-top:1rem;"><a class="arrow" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Get involved</a></p>`
    ),
  }));

  return decoderShell({
    site,
    data,
    covers,
    path: '/tools/act/',
    description:
      'A directory of established organisations working on the two subjects FERAL FEMME holds at equal weight — women and animals — across the industries it covers.',
    categories,
    items,
  });
}

// -------------------------------------------------------- library, archive

export function renderLibrary({ site, data, covers = {} }) {
  const categories = [...new Set(data.entries.flatMap((e) => e.tags))].filter(Boolean).sort();
  const items = data.entries.map((e) => ({
    html: `<article class="entry reveal" data-category="${esc(e.tags.map(slugify).join(' '))}" data-text="${esc(
      `${e.title} ${e.publisher} ${e.summary} ${e.tags.join(' ')}`.toLowerCase()
    )}">
      <div class="tags">${e.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
      <p class="entry__runby" style="margin-bottom:.5rem;">${typo(e.publisher)}</p>
      <h2 class="entry__name" style="margin-bottom:.75rem;">${typo(e.title)}</h2>
      <p style="font-size:.9375rem;line-height:1.7;color:var(--ink-muted);max-width:74ch;">${typo(e.summary)}</p>
      ${e.url ? `<p style="margin-top:1rem;"><a class="arrow" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">Read the original</a></p>` : ''}
    </article>`,
  }));

  return decoderShell({
    site,
    tier: 'reader',
    data,
    covers,
    path: '/library/',
    description:
      'The investigations, databases, and reports FERAL FEMME returns to — every one public, published by a named organisation, and linked to its original.',
    categories,
    items,
    eyebrow: 'Research',
  });
}

/**
 * The visual essay series. Until `npm run instagram` has run there are no
 * images, and each entry renders as a typographic plate; once the pull has
 * happened the same page leads with the gallery.
 */
export function renderArchive({ site, data, instagram, covers = {} }) {
  const items = data.entries.map((e) => ({
    html: `<article class="entry reveal" data-text="${esc(`${e.title} ${e.caption} ${e.lore} ${e.badge}`.toLowerCase())}">
      <div class="entry__head">
        <h2 class="entry__name"><span class="display is-crimson" style="margin-right:.6rem;">${esc(e.index)}</span>${typo(e.title)}</h2>
        ${e.badge ? `<span class="tag">${esc(e.badge)}</span>` : ''}
      </div>
      ${e.caption ? `<p style="font-size:.9375rem;line-height:1.7;color:var(--ink-muted);max-width:74ch;">${typo(e.caption)}</p>` : ''}
      ${e.lore ? `<div class="panel" style="margin-top:1.25rem;"><h3>The note behind it</h3><p>${typo(e.lore)}</p></div>` : ''}
    </article>`,
  }));

  const hasImages = Boolean(instagram?.posts?.length);

  const gallery = hasImages
    ? `<section class="section--tight">
        <div class="wrap">
          ${sectionHead({
            eyebrow: `From Instagram · ${esc(instagram.handle)}`,
            title: 'The visual essays',
            lede: instagram.summary,
            wide: true,
            stamp: `${instagram.posts.length} frames`,
          })}
          <div class="gallery">
            ${instagram.posts
              .map(
                (post) => `<figure class="shot reveal">
                  <a href="${esc(post.permalink)}" target="_blank" rel="noopener noreferrer">
                    <img src="${esc(post.thumb)}" alt="${esc(post.title)}" loading="lazy" decoding="async"${
                      post.width && post.height ? ` width="${post.width}" height="${post.height}"` : ''
                    }>
                  </a>
                  <figcaption>${typo(post.title)}</figcaption>
                </figure>`
              )
              .join('')}
          </div>
        </div>
      </section>`
    : '';

  const imageryNote = hasImages
    ? `<p class="mb-0">The visual essays are AI-directed editorial work by ${esc(site.founder.name)} — conceptual frames, not documentary photography — and that is disclosed wherever they appear.</p>`
    : `<p class="mb-0">${typo(data.note)} The visual essays are AI-directed editorial work by ${esc(site.founder.name)} — conceptual frames, not documentary photography — and that is disclosed wherever they appear.</p>`;

  const footer = `<div style="margin-top:2.5rem;">${note('On the imagery', imageryNote)}</div>`;

  return decoderShell({
    site,
    tier: 'reader',
    data,
    covers,
    path: '/archive/',
    description:
      'The FERAL FEMME digital archive: numbered entries in the visual essay series, each a single documented case filed with its caption and note.',
    categories: [],
    items,
    footer,
    lead: gallery,
    eyebrow: 'The archive',
  });
}

export function renderSources({ site, data }) {
  const body = `
<section class="section--tight" style="padding-top:clamp(2.5rem,6vw,5rem);">
  <div class="wrap">
    ${sectionHead({
      eyebrow: 'Provenance',
      title: data.title,
      lede: data.summary,
      wide: true,
      level: 1,
      stamp: `${data.authorities.length} authorities`,
    })}

    <div class="rows">
      ${data.authorities
        .map(
          (a) => `<div class="row row--aside">
            <div><h2 class="row__title" style="font-size:1.15rem;">${typo(a.name)}</h2></div>
            <div class="row__aside"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Visit</a></div>
          </div>`
        )
        .join('')}
    </div>

    ${reviewStamp(data)}
  </div>
</section>

${supportBanner(site)}
`;

  return layout({
    site,
    title: data.title,
    description: 'The publishers, regulators, and research bodies FERAL FEMME cites.',
    path: '/sources/',
    body,
  });
}
