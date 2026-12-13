import { html, raw, json, prose, fmtDate, money } from '../lib/html.js';
import { layout, star, botFields } from './layout.js';
import { CATEGORIES, COLLECTION, DEV_STATUSES } from '../data/collection.js';
import { CIRCLE_INTERESTS, INTEREST_LABELS, CIRCLE_VOTE, CIRCLE_COUNTRIES, CLOTHING_SIZES, SHOE_SIZES, memberNo } from '../data/circle.js';

export const img = (slug, n = 1) => `/img/products/${slug.replace(/^the-/, '')}-${n}.jpg`;
const hasSecond = (slug) => slug !== 'the-fracture-jacket';
const CONCEPT = 'Concept render. Not a manufactured product; final materials and details will differ.';

const notice = (q) => q.ok ? html`<p class="notice notice--ok" role="status">${q.ok}</p>` : q.err ? html`<p class="notice notice--err" role="alert">${q.err}</p>` : '';

function productCard(p) {
  return html`<li class="card">
    <a href="/collection/${p.slug}">
      <figure><img src="${img(p.slug)}" alt="${p.name}, concept render in ${p.colour_name}" loading="lazy" width="480" height="600"></figure>
      <p class="card__code">${p.code}</p>
      <h3 class="card__name">${p.name}</h3>
      <p class="card__tag">${p.tagline}</p>
    </a>
  </li>`;
}

function newsletterForm(source, q = {}) {
  return html`<form class="newsletter" method="post" action="/newsletter" novalidate>
    ${botFields()}<input type="hidden" name="source" value="${source}">
    <label class="sr" for="nl-email-${source}">Email address</label>
    <div class="newsletter__row"><input id="nl-email-${source}" type="email" name="email" placeholder="Email address" required autocomplete="email"><button type="submit">Join</button></div>
    <label class="consent"><input type="checkbox" name="consent" value="1" required> I agree to receive NOCTURNE letters and Circle invitations. I can leave at any time. See the <a href="/privacy">privacy notice</a>.</label>
  </form>`;
}

export function home({ site, products, journal, q }) {
  const pick = ['the-sable-top', 'the-eclipse-coat', 'the-eclipse-bag', 'the-astral-pump', 'the-mirage-dress', 'the-orbit-ear-cuff'];
  const featured = pick.map((s) => products.find((p) => p.slug === s)).filter(Boolean);
  const body = html`
  <section class="hero">
    <img class="hero__img" src="/img/editorial/campaign.jpg" alt="Three figures in NOCTURNE concept looks: oxblood, aged ivory and obsidian." width="745" height="470" fetchpriority="high">
    <div class="hero__text">
      ${star('star star--hero')}
      <h1 class="display">NOCTURNE</h1>
      <p class="eyebrow">Design with intention. Made to remain.</p>
      <a class="cta" href="/collection">The Awakening — Collection 001</a>
    </div>
  </section>
  ${notice(q)}
  <section class="intro wrap-narrow">
    <p class="kicker">An experimental contemporary luxury house</p>
    <p class="lede">We make distinctive pieces for a more considered future. Each is shaped to be recognised without a logo, built to be repaired, and meant to be kept.</p>
  </section>

  <section class="collection-intro">
    <div class="collection-intro__head">
      <p class="kicker">Collection 001</p>
      <h2 class="h-display">The Awakening</h2>
      <p>${COLLECTION.intro}</p>
      <a class="link-arrow" href="/collection">View all thirteen pieces</a>
    </div>
    <ul class="grid grid--feature">${featured.map(productCard)}</ul>
    <p class="caption">All product images are concept renders. Collection 001 is in development and is not yet available.</p>
  </section>

  <section class="split">
    <figure class="split__img"><img src="/img/editorial/architecture.jpg" alt="A lone figure in a dark coat in a concrete hall." loading="lazy"></figure>
    <div class="split__text">
      <p class="kicker">Philosophy</p>
      <h2 class="h-display">Fashion worth keeping</h2>
      <p>NOCTURNE exists to challenge disposable fashion — through design that holds its meaning, construction that can be repaired, materials chosen with care, and small, controlled production.</p>
      <p>Sustainability is not our slogan. It is a set of decisions, from the first sketch to the end of a product's life, and we will show our working.</p>
      <a class="link-arrow" href="/world">The world of NOCTURNE</a>
    </div>
  </section>

  <section class="pillars">
    <h2 class="sr">Our standards</h2>
    <ul>
      <li><h3>Vegan, in full</h3><p>No leather, wool, silk, fur, down, horn or shell — down to glues, dyes and labels.</p></li>
      <li><h3>Materials, in order</h3><p>Deadstock and reclaimed first. Verified natural and cellulosic fibres next. New materials only once tested.</p></li>
      <li><h3>Made by people treated fairly</h3><p>No supplier is chosen on price or craft alone. Serious violations disqualify.</p></li>
      <li><h3>Designed to be repaired</h3><p>Every piece is drawn with its heel tips, straps, clasps and hems replaceable.</p></li>
    </ul>
    <a class="link-arrow" href="/responsibility">Our responsibility framework</a>
  </section>

  <section class="split split--rev">
    <figure class="split__img"><img src="/img/editorial/packaging-box.jpg" alt="A dark recycled-board box with the NOCTURNE star." loading="lazy"></figure>
    <div class="split__text">
      <p class="kicker">Planned programme</p>
      <h2 class="h-display">NOCTURNE Forever House</h2>
      <p>Repair, restoration, reconstruction and, in time, authenticated resale — so that a NOCTURNE piece can outlast its first owner.</p>
      <a class="link-arrow" href="/forever-house">Learn about the Forever House</a>
    </div>
  </section>

  ${journal.length ? html`<section class="journal-teaser">
    <div class="row-head"><p class="kicker">Journal</p><a class="link-arrow" href="/journal">All entries</a></div>
    <ul class="journal-list">${journal.slice(0, 3).map(journalCard)}</ul>
  </section>` : ''}

  <section class="signup" id="letters">
    ${star('star star--small')}
    <p class="kicker">For the bold, the conscious and the creative</p>
    <h2 class="h-display">Join the NOCTURNE Circle</h2>
    <p>A numbered founding membership. First sight of every sample, the studio letters, and the first chance to reserve — before anyone else.</p>
    ${newsletterForm('home', q)}
    <p class="small"><a href="/circle">What membership means</a></p>
  </section>`;
  return layout({ site, path: '/', body, bodyClass: 'page-home' });
}

export function collection({ site, products }) {
  const groups = Object.entries(CATEGORIES).sort((a, b) => a[1].order - b[1].order);
  const body = html`
  <header class="page-head">
    <p class="kicker">Collection 001</p>
    <h1 class="h-display">The Awakening</h1>
    <p class="lede">${COLLECTION.intro}</p>
    <p class="status-note">${star('star star--inline')} In development. Images are concept renders; materials, measurements and prices are not final.</p>
  </header>
  <nav class="filter" aria-label="Categories">${groups.map(([k, c]) => html`<a href="#${k}">${c.label}</a>`)}</nav>
  ${groups.map(([k, c]) => {
    const list = products.filter((p) => p.category === k);
    return list.length ? html`<section class="cat" id="${k}"><h2 class="cat__title">${c.label}</h2><ul class="grid">${list.map(productCard)}</ul></section>` : '';
  })}`;
  return layout({ site, path: '/collection', title: 'The Awakening — Collection 001', description: COLLECTION.intro, body });
}

const kindLabel = { goal: 'Goal', in_progress: 'In progress', measured: 'Measured result', verified: 'Independently verified' };

export function product({ site, p, related, claims, q, commerce }) {
  const features = json(p.features), construction = json(p.construction), measurements = json(p.measurements), repair = json(p.repair);
  const stage = DEV_STATUSES[p.status - 1] ?? 'Concept';
  const available = commerce && p.status === 15 && p.price_confirmed;
  const body = html`
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/collection">Collection 001</a> / <a href="/collection#${p.category}">${CATEGORIES[p.category].label}</a></nav>
  <article class="product">
    <div class="product__gallery">
      <figure><img src="${img(p.slug)}" alt="${p.name} in ${p.colour_name}, concept render" width="480" height="600"><figcaption>${CONCEPT}</figcaption></figure>
      ${hasSecond(p.slug) ? html`<figure><img src="${img(p.slug, 2)}" alt="${p.name}, styled concept render" loading="lazy" width="480" height="600"><figcaption>Styled concept.</figcaption></figure>` : ''}
      <div class="flats">
        <p class="kicker">Technical views</p>
        <ul><li>Front</li><li>Back</li><li>Side</li><li>Detail</li></ul>
        <p>Technical flats are in development and will be published here once the technical pack is approved.</p>
      </div>
    </div>
    <div class="product__info">
      <p class="product__code">${p.code}</p>
      <h1 class="h-display">${p.name}</h1>
      <p class="product__tag">${p.tagline}</p>
      <p class="product__stage"><span class="dot"></span> Development stage: <strong>${stage}</strong></p>
      <p class="product__price">${p.price_confirmed && p.price_amount ? money(p.price_amount, p.price_currency) : 'Price to be announced'}</p>
      <p class="product__desc">${p.description}</p>
      <p class="swatch"><span class="swatch__chip" style="background:${p.colour_hex}"></span>${p.colour_alt_hex ? html`<span class="swatch__chip" style="background:${p.colour_alt_hex}"></span>` : ''} ${p.colour_name}</p>
      ${p.colour_decision ? html`<p class="pending">${p.colour_decision}</p>` : ''}

      ${available ? html`<p class="pending">Checkout is not connected.</p>` : p.waitlist_open ? html`
      <form class="waitlist" method="post" action="/collection/${p.slug}/waitlist">
        ${botFields()}
        ${notice(q)}
        <p class="waitlist__title">Join the waitlist</p>
        <p class="small">We will write once when ${p.name} can be reserved. Joining is not an order and asks for no payment.</p>
        <label class="sr" for="wl-email">Email address</label>
        <div class="newsletter__row"><input id="wl-email" type="email" name="email" placeholder="Email address" required autocomplete="email"><button type="submit">Notify me</button></div>
        <label class="consent"><input type="checkbox" name="consent" value="1" required> Email me about this piece. See the <a href="/privacy">privacy notice</a>.</label>
        <p class="small">Members of the <a href="/circle">NOCTURNE Circle</a> are offered reservations first.</p>
      </form>` : ''}

      <div class="details">
        <details open><summary>Design</summary><p>${p.concept}</p><ul>${features.map((f) => html`<li>${f}</li>`)}</ul></details>
        <details><summary>Materials <span class="label">Awaiting sourcing</span></summary>
          <p>${p.material}</p>
          <p class="small">The final composition will be confirmed from supplier documentation before it is published as fact. NOCTURNE uses no animal-derived materials, including adhesives, finishes and labels.</p></details>
        <details><summary>${p.category === 'clothing' ? 'Garment measurements' : 'Dimensions'} <span class="label">${p.size_basis}</span></summary>
          <table class="specs"><tbody>${measurements.map(([k, v]) => html`<tr><th scope="row">${k}</th><td>${v}</td></tr>`)}</tbody></table>
          <p class="small">Preliminary targets. Final measurements and a full size guide follow pattern development and fit testing.</p></details>
        <details><summary>Construction</summary><ul>${construction.map((c) => html`<li>${c}</li>`)}</ul>${p.engineering_note ? html`<p class="small">${p.engineering_note}</p>` : ''}</details>
        <details><summary>Repair and longevity</summary><ul>${repair.map((r) => html`<li>${r}</li>`)}</ul><p class="small">Repairs will be offered through the <a href="/forever-house">NOCTURNE Forever House</a>.</p></details>
        <details><summary>Care</summary><p>${p.care}</p></details>
        <details><summary>Sustainability evidence</summary>
          ${claims.length ? html`<ul class="claims">${claims.map((c) => html`<li><span class="label label--${c.kind}">${kindLabel[c.kind]}</span> ${c.statement}${c.evidence_note ? html`<br><span class="small">${c.evidence_note}</span>` : ''}</li>`)}</ul>`
            : html`<p>No sustainability claim is made for this piece yet. Claims will appear here only with the evidence behind them, labelled as a goal, a measured result, or an independently verified fact.</p>`}
        </details>
        <details><summary>Product passport</summary><p>Each finished piece will carry a QR code linking to its digital passport: materials, components, where it was made, care and repair history. <a href="/passport/SPECIMEN-0001">See a specimen passport</a>.</p></details>
      </div>
    </div>
  </article>
  <section class="related"><h2 class="cat__title">Also in Collection 001</h2><ul class="grid grid--small">${related.map(productCard)}</ul></section>`;
  const jsonLd = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.code, brand: { '@type': 'Brand', name: 'NOCTURNE' }, description: p.description, image: (site.baseUrl || '') + img(p.slug), color: p.colour_name };
  return layout({ site, path: `/collection/${p.slug}`, title: p.name, description: `${p.name} — ${p.tagline} ${p.concept}`, image: img(p.slug),
    body: html`${body}<script type="application/ld+json">${raw(JSON.stringify(jsonLd).replace(/</g, '\\u003c'))}</script>` });
}

export function world({ site }) {
  return layout({ site, path: '/world', title: 'The World of NOCTURNE', body: html`
  <header class="page-head page-head--image" style="--hero-img:url('/img/editorial/texture-drape.jpg')">
    <p class="kicker">The World of NOCTURNE</p>
    <h1 class="h-display">Design with intention.<br>Made to remain.</h1>
  </header>
  <div class="essay wrap-narrow">
    <h2>A house with its own language</h2>
    <p>NOCTURNE should be recognisable without a logo. The language is set in Collection 001: a shoulder that folds outward, symmetry interrupted on purpose, fluid drape set against architectural structure, and hardware drawn from a single four-pointed star.</p>
    <p>We look to sculpture, brutalist architecture and the dark, warm colours of the night — espresso, black cherry, oxblood, obsidian, aged ivory and weathered silver. We do not look to other fashion houses. Every design is developed as an original NOCTURNE concept and checked for similarity before it is released.</p>
    <h2>Experimental, and meant to last</h2>
    <p>Experiment usually means novelty, and novelty usually means waste. We want the opposite: pieces strange enough to be new and resolved enough to be worn for a decade. That means editing hard, producing little, and designing every piece so it can be altered and repaired.</p>
    <h2>Longevity is designed in</h2>
    <p>Each concept starts with what will wear out first. Heel tips, outsoles, footbeds, straps, clasps, zips and hems are all planned as replaceable parts. The NOCTURNE Forever House will carry those repairs out.</p>
    <h2>Vegan, without pretending that is enough</h2>
    <p>No animal-derived material is used anywhere in a NOCTURNE product. But a vegan material can still be a plastic-coated problem, so vegan is where our material decisions begin, not where they end.</p>
    <h2>Made by people treated fairly</h2>
    <p>No manufacturer will be chosen for price or craftsmanship alone. Every partner is assessed against our Supplier Code of Conduct, and a serious labour or environmental violation rules them out regardless of anything else.</p>
    <h2>Transparent by default</h2>
    <p>We separate what we intend from what we have measured, and what we have measured from what someone independent has verified. Where we do not know something yet, we say so.</p>
  </div>`});
}

export function responsibility({ site, claims }) {
  const groups = ['goal', 'in_progress', 'measured', 'verified'];
  return layout({ site, path: '/responsibility', title: 'Responsibility', description: 'NOCTURNE material policy, supplier standards, circularity and progress — with goals, measurements and verified facts kept apart.', body: html`
  <header class="page-head"><p class="kicker">Responsibility</p><h1 class="h-display">Show the working</h1>
  <p class="lede">How NOCTURNE chooses materials and makers, what we have committed to, and what we have not yet proved. Goals, measured results and independently verified facts are always labelled separately.</p></header>
  <div class="essay wrap-narrow">
    <h2 id="materials">Material hierarchy</h2>
    <ol class="steps">
      <li><strong>Deadstock, reclaimed, recovered and surplus textiles.</strong> The lowest-impact fabric is one that already exists.</li>
      <li><strong>Responsibly produced natural fibres</strong> — organic cotton, hemp, linen — certified or independently verified.</li>
      <li><strong>Traceable cellulosic fibres</strong> such as lyocell, subject to verification of sourcing and processing.</li>
      <li><strong>Recycled fibres</strong>, including recycled polyester and nylon, where there is a real technical reason.</li>
      <li><strong>Emerging materials</strong> from mycelium, agricultural waste or plants — only after full assessment of composition, coatings, durability and environmental impact.</li>
    </ol>
    <h2 id="vegan">Vegan material policy</h2>
    <p>We do not use leather, suede, fur, wool, cashmere, mohair, silk, down, feathers, animal-derived glues, beeswax, shell, horn, mother-of-pearl, or animal-derived dyes and finishes. The policy covers hidden ingredients too: adhesives, coatings, processing aids, labels and trims. Every supplier confirms composition and vegan status in writing.</p>
    <p>Vegan does not mean environmentally friendly. We do not market plastic-coated synthetic leather as sustainable.</p>
    <h2 id="suppliers">What we ask of manufacturers</h2>
    <p>Fair wages; safe conditions; no forced or child labour; lawful hours; worker protections; transparent subcontracting; responsible chemical and wastewater management; energy and water management; material traceability; waste reduction; audits with corrective action.</p>
    <p>Manufacturers are scored on worker welfare (25%), environmental management (25%), material traceability (20%), craftsmanship (15%), repairability and circularity (10%) and logistics (5%). A serious labour or environmental violation disqualifies a manufacturer, whatever the score.</p>
    <h2 id="transparency">Transparency</h2>
    <p>As manufacturing partners are confirmed, we intend to name them and say what each makes. Each finished piece will have a digital product passport.</p>
    <h2 id="certifications">Certifications</h2>
    <p><strong>NOCTURNE holds no certifications at present.</strong> We are researching how standards such as GOTS, the Global Recycled Standard, OEKO-TEX STANDARD 100 and STeP, ZDHC, FSC and ISO 14001 apply to our materials and partners. We will name a certification only when it has been obtained and covers the specific product, material, facility or process described.</p>
    <h2 id="circularity">Circularity and waste</h2>
    <p>Small, planned production runs. No intentional destruction of unsold stock. Surplus materials returned or reused. Repair, restoration and resale through the <a href="/forever-house">Forever House</a>.</p>
    <h2 id="targets">Commitments and progress</h2>
    <p>We will set measurable environmental targets only once a baseline has been measured. Until then, these are commitments, not achievements.</p>
    ${groups.map((g) => {
      const list = claims.filter((c) => c.kind === g);
      return html`<h3>${kindLabel[g]}</h3>${list.length ? html`<ul class="claims">${list.map((c) => html`<li>${c.statement}${c.evidence_note ? html`<br><span class="small">${c.evidence_note}</span>` : ''}</li>`)}</ul>` : html`<p class="small">Nothing in this category yet.</p>`}`;
    })}
    <h2 id="reporting">Progress reporting</h2>
    <p>We plan to track reclaimed and recycled content, virgin fossil-derived inputs, water and energy, production waste, durability, repair, resale and recovery rates, transport emissions and worker welfare, and to report against them once collected. No measurements have been published yet.</p>
  </div>`});
}

export function foreverHouse({ site }) {
  const services = [
    ['Repairs and alterations', 'Seams, hems, linings, fastenings — and alterations as bodies and lives change.'],
    ['Handbag restoration', 'Handle and strap replacement, hardware and clasp replacement, base reinforcement.'],
    ['Footwear renewal', 'Heel tips, outsoles and footbeds replaced, uppers cleaned and restored.'],
    ['Cleaning and restoration', 'Specialist care for materials that need it.'],
    ['Reconstruction', 'Pieces redesigned and remade in the studio.'],
    ['Authenticated resale', 'A future route for NOCTURNE pieces to find their next owner, verified by product passport.'],
    ['Recovery', 'When a piece truly ends, its materials are recovered and recycled responsibly.'],
  ];
  return layout({ site, path: '/forever-house', title: 'NOCTURNE Forever House', body: html`
  <header class="page-head page-head--image" style="--hero-img:url('/img/editorial/packaging-box.jpg')">
    <p class="kicker">Planned programme</p><h1 class="h-display">The Forever House</h1>
    <p class="lede">A piece should outlive its first season, and its first owner.</p>
  </header>
  <div class="essay wrap-narrow">
    <p>The NOCTURNE Forever House is how we intend to keep our pieces in use: repair, restoration, reconstruction and resale, linked to each piece's digital passport. It is in development alongside Collection 001; services and partners will be announced before the first piece is sold.</p>
    <ul class="services">${services.map(([t, d]) => html`<li><h2>${t}</h2><p>${d}</p></li>`)}</ul>
    <p class="small">Pricing, turnaround times and where services will be offered are not yet decided.</p>
  </div>`});
}

function journalCard(j) {
  return html`<li class="jcard"><a href="/journal/${j.slug}">${j.image ? html`<figure><img src="${j.image}" alt="" loading="lazy"></figure>` : ''}<p class="kicker">${j.kicker}</p><h3>${j.title}</h3><p>${j.excerpt}</p></a></li>`;
}
export function journalIndex({ site, posts }) {
  return layout({ site, path: '/journal', title: 'Journal', body: html`
  <header class="page-head"><p class="kicker">Journal</p><h1 class="h-display">From the studio</h1><p class="lede">Design stories, material research, manufacturing notes and behind-the-scenes development.</p></header>
  <ul class="journal-list journal-list--index">${posts.map(journalCard)}</ul>`});
}
export function journalPost({ site, post }) {
  return layout({ site, path: `/journal/${post.slug}`, title: post.title, description: post.excerpt, image: post.image, body: html`
  <article class="essay wrap-narrow post">
    <p class="kicker">${post.kicker} · <time datetime="${post.published_at}">${fmtDate(post.published_at)}</time></p>
    <h1 class="h-display">${post.title}</h1>
    <p class="lede">${post.excerpt}</p>
    ${post.image ? html`<figure class="post__img"><img src="${post.image}" alt=""></figure>` : ''}
    ${prose(post.body)}
    <p><a class="link-arrow" href="/journal">All journal entries</a></p>
  </article>`});
}

export function about({ site }) {
  return layout({ site, path: '/about', title: 'About', body: html`
  <header class="page-head"><p class="kicker">About</p><h1 class="h-display">The intention behind the house</h1></header>
  <div class="essay wrap-narrow">
    <p>NOCTURNE is an experimental contemporary luxury house being built in South Africa, for an international audience. It begins from a simple refusal: that fashion should not be designed to be thrown away.</p>
    <p>We want to make pieces that are unmistakable — sculptural, dark, elegant and unconventional — and to make them in a way we can stand behind: vegan in every component, from responsible materials, by people treated fairly, and designed to be repaired for as long as someone wants to wear them.</p>
    <p>The first collection, The Awakening, is in development. This site is where we will share how it is made, as it is made.</p>
    <h2>The founder</h2>
    <p class="placeholder">[Founder biography to be provided.]</p>
    <h2>The studio</h2>
    <p class="placeholder">[Studio location and team to be provided.]</p>
  </div>`});
}

export const CONTACT_TOPICS = [
  ['general', 'General enquiries'], ['support', 'Customer support'], ['press', 'Press'], ['wholesale', 'Wholesale'], ['suppliers', 'Manufacturers and suppliers'],
];
export function contact({ site, q }) {
  return layout({ site, path: '/contact', title: 'Contact', body: html`
  <header class="page-head"><p class="kicker">Contact</p><h1 class="h-display">Write to the house</h1></header>
  <div class="wrap-narrow">
    ${notice(q)}
    <form class="form" method="post" action="/contact">
      ${botFields()}
      <label>Subject<select name="topic">${CONTACT_TOPICS.map(([v, l]) => html`<option value="${v}"${q.topic === v ? raw(' selected') : ''}>${l}</option>`)}</select></label>
      <label>Name<input name="name" autocomplete="name" maxlength="200"></label>
      <label>Email<input type="email" name="email" required autocomplete="email" maxlength="254"></label>
      <label>Organisation <span class="small">(press, wholesale and suppliers)</span><input name="organisation" maxlength="200"></label>
      <label>Message<textarea name="body" rows="7" required maxlength="5000"></textarea></label>
      <label class="consent"><input type="checkbox" name="consent" value="1" required> NOCTURNE may use these details to reply to me, as described in the <a href="/privacy">privacy notice</a>.</label>
      <button type="submit">Send message</button>
    </form>
    <p class="small">Manufacturers and material suppliers: please tell us what you make, your minimum order quantities, and any certifications you hold (with their scope).</p>
  </div>`});
}

export function legalPage({ site, path, title, sections }) {
  return layout({ site, path, title, body: html`
  <header class="page-head"><p class="kicker">Legal</p><h1 class="h-display">${title}</h1>
  <p class="status-note">Framework draft — to be reviewed by a qualified legal adviser before launch. Bracketed items are not yet decided.</p></header>
  <div class="essay wrap-narrow legal">${sections.map(([h, b]) => html`<h2>${h}</h2>${prose(b)}`)}</div>`});
}

export function passport({ site, ps, p }) {
  const components = json(ps.components), history = json(ps.history);
  return layout({ site, path: `/passport/${ps.serial}`, title: `Passport ${ps.serial}`, body: html`
  <article class="passport wrap-narrow">
    <header>${star('star star--small')}<p class="kicker">Digital product passport</p><h1 class="h-display">${p.name}</h1><p class="product__code">${p.code} · Serial ${ps.serial}</p></header>
    ${ps.is_specimen ? html`<p class="notice notice--warn">Specimen passport. This shows the format only — no product with this serial exists.</p>` : ''}
    <table class="specs"><tbody>
      <tr><th scope="row">Style</th><td>${p.name} (${p.code})</td></tr>
      <tr><th scope="row">Colour</th><td>${p.colour_name}</td></tr>
      <tr><th scope="row">Materials</th><td>${p.material}</td></tr>
      <tr><th scope="row">Components</th><td>${components.length ? html`<ul>${components.map((c) => html`<li>${c}</li>`)}</ul>` : '—'}</td></tr>
      <tr><th scope="row">Country of manufacture</th><td>${ps.country || '—'}</td></tr>
      <tr><th scope="row">Factory</th><td>${ps.factory || '—'}</td></tr>
      <tr><th scope="row">Production batch</th><td>${ps.batch || '—'}</td></tr>
      <tr><th scope="row">Care</th><td>${p.care}</td></tr>
      <tr><th scope="row">Repair</th><td>${json(p.repair).join('; ')}</td></tr>
    </tbody></table>
    <h2>History</h2>
    <ol class="history">${history.map((h) => html`<li><time>${h.date}</time> ${h.event}</li>`)}</ol>
    <h2>Resale and recovery</h2>
    <p>When this piece is ready for a new owner or the end of its life, the <a href="/forever-house">Forever House</a> will handle authenticated resale and material recovery.</p>
  </article>`});
}

export function simple({ site, path, title, message, status }) {
  return layout({ site, path, title, body: html`<section class="page-head page-head--tall">${star('star star--small')}<p class="kicker">${status || ''}</p><h1 class="h-display">${title}</h1><p class="lede">${message}</p><p><a class="link-arrow" href="/">Return to NOCTURNE</a></p></section>` });
}

const sizeSel = (name, label, list) => html`<label>${label}<select name="${name}"><option value="">Prefer not to say</option>${list.map((v) => html`<option>${v}</option>`)}</select></label>`;

export function circle({ site, q, members }) {
  return layout({ site, path: '/circle', title: 'The NOCTURNE Circle', description: 'A numbered founding community for the bold, the conscious and the creative. First sight of every NOCTURNE sample and first access to reserve.', body: html`
  <header class="page-head page-head--image" style="--hero-img:url('/img/editorial/texture-oxblood.jpg')">
    ${star('star star--hero')}
    <p class="kicker">The NOCTURNE Circle</p>
    <h1 class="h-display">For the bold, the conscious<br>and the creative</h1>
    <p class="lede">A small community around a house still being made. Every founding member holds a number, issued in the order they join.</p>
    ${members > 0 ? html`<p class="small">${members} founding ${members === 1 ? 'member' : 'members'} so far.</p>` : ''}
  </header>
  <div class="essay wrap-narrow">
    <h2>What members receive</h2>
    <ul class="services services--compact">
      <li><h3>First sight</h3><p>Every piece as it is sampled — fittings, failures and revisions included. Members see the collection become real before anyone else.</p></li>
      <li><h3>First to reserve</h3><p>When a piece is ready, members can reserve it before it is offered publicly. Production is small because we make only what we expect to sell, not to create artificial scarcity.</p></li>
      <li><h3>A voice in the studio</h3><p>We put real open decisions to members — colours, details, what to make next. The studio makes the final call and tells you why.</p></li>
      <li><h3>The studio letters</h3><p>Material research, supplier visits and the decisions we make against things, written plainly.</p></li>
      <li><h3>Invitations</h3><p>Sample try-ons, studio evenings and Forever House repair sessions, when and where we hold them.</p></li>
      <li><h3>Your number, for good</h3><p>Founding numbers are never reissued. When pieces carry digital passports, members' numbers will be recognised there.</p></li>
    </ul>
    <h2 id="join">Join</h2>
    ${q.ok ? html`<p class="notice notice--ok" role="status">${q.ok}</p>` : q.err ? html`<p class="notice notice--err" role="alert">${q.err}</p>` : ''}
    <form class="form" method="post" action="/circle">
      ${botFields()}<input type="hidden" name="source" value="circle">
      <label>Email<input type="email" name="email" required autocomplete="email" maxlength="254"></label>
      <label>First name <span class="small">(optional)</span><input name="first_name" autocomplete="given-name" maxlength="60"></label>
      <label>Country<select name="country"><option value="">Prefer not to say</option>${CIRCLE_COUNTRIES.map((c) => html`<option>${c}</option>`)}</select></label>
      <fieldset class="form__group"><legend>What draws you to NOCTURNE? <span class="small">(optional)</span></legend>
        ${CIRCLE_INTERESTS.map((i) => html`<label class="consent"><input type="checkbox" name="interests" value="${i}"> ${INTEREST_LABELS[i]}</label>`)}</fieldset>
      <div class="form__pair">${sizeSel('size_clothing', 'Clothing size', CLOTHING_SIZES)}${sizeSel('size_shoe', 'Shoe size (EU)', SHOE_SIZES)}</div>
      <p class="small">Sizes are optional. They help us decide how many of each size to make, so less is wasted.</p>
      <fieldset class="form__group vote"><legend>Your first vote — ${CIRCLE_VOTE.question}</legend>
        ${CIRCLE_VOTE.options.map((o) => html`<label class="consent"><input type="radio" name="vote" value="${o}"> <span class="swatch__chip" style="background:${CIRCLE_VOTE.hex[o]}"></span> ${o}</label>`)}
        <p class="small">Your vote informs the decision; the studio makes the final call and will share the result.</p></fieldset>
      <label class="consent"><input type="checkbox" name="consent" value="1" required> I agree to receive NOCTURNE letters and Circle invitations, and for NOCTURNE to keep my answers to plan production. I can leave at any time. See the <a href="/privacy">privacy notice</a>.</label>
      <button type="submit">Join the Circle</button>
    </form>
    <p class="small">Membership is free. Joining reserves nothing and asks for no payment.</p>
  </div>`});
}

export function circleWelcome({ site, n, pending }) {
  return layout({ site, path: '/circle/welcome', title: 'Welcome to the Circle', body: html`
  <section class="page-head page-head--tall member">
    <div class="member-card" aria-label="Founding member card">
      ${star('star star--hero')}
      <p class="member-card__brand">NOCTURNE</p>
      <p class="kicker">The Circle · Founding member</p>
      <p class="member-card__no">${memberNo(n)}</p>
      <p class="tagline">Design with intention. Made to remain.</p>
    </div>
    <h1 class="h-display">Welcome to the Circle</h1>
    <p class="lede">${pending ? 'Please confirm your membership from the email we have just sent. ' : ''}Your first letter will follow when there is something real to show you.</p>
    <p><a class="link-arrow" href="/collection">See Collection 001 in development</a></p>
  </section>`});
}
