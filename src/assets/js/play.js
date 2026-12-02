/**
 * Three more tools, built for the moment in the shop rather than at the desk.
 *
 *   [data-aon]    Animal or Not?      a card game on the names a label prints
 *   [data-marks]  Compare the Marks   two or three certification schemes, side by side
 *   [data-fibre]  What's It Made Of?  a garment's fibre label, drawn as a bar
 *
 * Like the scanner, none of these knows anything the site does not already
 * publish. Every answer, every description and every "does not promise" is
 * an entry in window.FF_LEX, which the build writes from the four reviewed
 * datasets, so correcting a dataset corrects the tools.
 *
 * They need nothing but this file and the lexicon: no request, no library, no
 * storage. That is what lets them run inside the single-file edition of the
 * site exactly as they run on the full one.
 *
 * Every control starts hidden and is revealed here, so a reader without
 * JavaScript never sees a game that would not start.
 */
(function () {
  'use strict';

  var SINGLE = document.documentElement.hasAttribute('data-single');
  var path = function (p) {
    return SINGLE ? '#' + p : p;
  };
  var calm = function () {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function pick(a) {
    return a[Math.floor(Math.random() * a.length)];
  }

  function entries(kind) {
    var lex = window.FF_LEX;
    return lex ? lex.entries.filter(function (e) { return e.k === kind; }) : [];
  }

  /** A phrase the lexicon stores for matching, written the way a label prints it. */
  function printed(p) {
    if (p === 'rpet') return 'rPET';
    return p.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
  }

  // Not a fibre, so out of the game and out of the garment builder.
  var NOT_A_FIBRE = { 'Deadstock / recycled fabric': 1 };

  function card() {
    return window.FF && window.FF.card;
  }

  // ========================================================== ANIMAL OR NOT?

  var DECKS = {
    shelf: {
      label: 'The bathroom shelf',
      noun: 'ingredient names',
      kind: 'i',
      mix: { animal: 4, either: 3, not: 3 },
      answers: [
        ['animal', 'From an animal'],
        ['not', 'Not from an animal'],
        ['either', 'Could be either'],
      ],
    },
    wardrobe: {
      label: 'The wardrobe',
      noun: 'fibre names',
      kind: 'm',
      mix: { animal: 5, not: 5 },
      answers: [
        ['animal', 'From an animal'],
        ['not', 'Not from an animal'],
      ],
    },
  };

  var TRUTH_LABEL = { animal: 'From an animal', not: 'Not from an animal', either: 'Could be either' };

  function truth(e) {
    if (e.k === 'i') return e.c === 'Animal' ? 'animal' : e.c === 'Varies' ? 'either' : 'not';
    return e.c === 'animal' ? 'animal' : 'not';
  }

  /** What the stamp says once the card is turned: the dataset's own category. */
  function stampOf(e) {
    if (e.k === 'i') return e.c === 'Varies' ? 'Varies — ask' : e.c;
    return e.c === 'animal' ? 'Animal' : e.c === 'plant' ? 'Plant' : 'Synthetic';
  }

  /** The name to put on the card: an alias where there is one, since that is the hard part. */
  function faceOf(e) {
    var names = e.p.filter(function (p) { return !/^[%=]/.test(p); });
    if (e.k === 'i') {
      var other = names.filter(function (p) { return p.toLowerCase() !== e.n.toLowerCase(); });
      return other.length && Math.random() < 0.7 ? pick(other) : e.n;
    }
    // Fibre names: the dataset's own name, or a word a label actually uses
    // for it ("nubuck", "lambswool"), but never the generic ones.
    var plain = names.filter(function (p) { return p.split(' ').length <= 2 && !/^(feathers|fur)$/.test(p); });
    if (plain.length && Math.random() < 0.6) return printed(pick(plain));
    return pick(e.n.replace(/\s*\(.*\)$/, '').split(' / '));
  }

  function deal(deck) {
    var pool = entries(deck.kind).filter(function (e) { return !NOT_A_FIBRE[e.n]; });
    var hand = [];
    Object.keys(deck.mix).forEach(function (t) {
      hand = hand.concat(shuffle(pool.filter(function (e) { return truth(e) === t; })).slice(0, deck.mix[t]));
    });
    return shuffle(hand).map(function (e) { return { e: e, face: faceOf(e), truth: truth(e), said: null }; });
  }

  var AON_BANDS = [
    [10, 'Not one got past you'],
    [8, 'You can read a label'],
    [5, 'Halfway to fluent'],
    [0, 'The small print is winning'],
  ];

  function band(n) {
    for (var i = 0; i < AON_BANDS.length; i++) if (n >= AON_BANDS[i][0]) return AON_BANDS[i][1];
    return '';
  }

  /** One true example for the card, taken from the file: "Beeswax can be printed as Cera Alba." */
  function aliasLine(deck) {
    if (deck.kind === 'i') {
      var a = entries('i').filter(function (e) { return e.c === 'Animal' && e.p.length > 1; });
      if (a.length) {
        var e = pick(a);
        var other = e.p.filter(function (p) { return p.toLowerCase() !== e.n.toLowerCase(); });
        if (other.length) return e.n + ' comes from an animal. On a label it can be printed as ' + pick(other) + '.';
      }
    }
    return 'A label tells you what something is made of. Not what it cost.';
  }

  function aonCard(score, total, deck) {
    var K = card();
    var C = K.colors;
    var W = 1080, H = 1920, M = 96;
    var c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    var ctx = c.getContext('2d');
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, W, H);
    K.masthead(ctx, W, M, C.white, '#d2535c');
    ctx.font = '400 22px "Space Mono", monospace';
    ctx.fillStyle = C.blush;
    ctx.textAlign = 'right';
    ctx.fillText('ANIMAL OR NOT?', W - M, M + 24);
    ctx.textAlign = 'left';

    ctx.fillStyle = C.white;
    ctx.font = '400 60px "Cormorant Garamond", Georgia, serif';
    K.wrap(ctx, 'I read ten ' + deck.noun + ' off ' + deck.label.toLowerCase() + ' and got', M, 470, W - M * 2, 70);
    ctx.fillStyle = '#d2535c';
    ctx.font = '600 380px "Bodoni Moda", Georgia, serif';
    ctx.fillText(score + '/' + total, M - 8, 930);
    ctx.fillStyle = C.blush;
    ctx.fillRect(M, 1030, 220, 4);
    ctx.fillStyle = C.white;
    ctx.font = '600 96px "Bodoni Moda", Georgia, serif';
    var y = K.wrap(ctx, band(score) + '.', M, 1170, W - M * 2, 104);
    ctx.fillStyle = C.blush;
    ctx.font = '400 44px "Cormorant Garamond", Georgia, serif';
    K.wrap(ctx, aliasLine(deck), M, y + 60, W - M * 2, 56, 3);

    ctx.fillStyle = C.white;
    ctx.fillRect(M, H - 250, W - M * 2, 3);
    ctx.font = '400 26px "Space Mono", monospace';
    ctx.fillText('YOUR TURN:', M, H - 190);
    ctx.font = '700 30px "Space Mono", monospace';
    ctx.fillText('FERAL-FEMME.CO/TOOLS/ANIMAL-OR-NOT', M, H - 144);
    return c;
  }

  function initAon() {
    var root = document.querySelector('[data-aon]');
    if (!root || root.getAttribute('data-ready') || !window.FF_LEX) return;
    root.setAttribute('data-ready', '1');
    root.hidden = false;

    var stage = root.querySelector('[data-aon-stage]');
    var status = root.querySelector('[data-aon-status]');
    var deckKey = 'shelf';
    var hand = [];
    var at = 0;

    function say(t) {
      status.textContent = t || '';
      status.hidden = !t;
    }

    function score() {
      return hand.filter(function (h) { return h.said === h.truth; }).length;
    }

    function pips() {
      return (
        '<ol class="aon-pips" aria-label="Progress">' +
        hand
          .map(function (h, i) {
            var s = h.said == null ? (i === at ? ' is-now' : '') : h.said === h.truth ? ' is-right' : ' is-wrong';
            var label = h.said == null ? (i === at ? 'this card' : 'to come') : h.said === h.truth ? 'right' : 'wrong';
            return '<li class="aon-pip' + s + '"><span class="visually-hidden">Card ' + (i + 1) + ': ' + label + '</span></li>';
          })
          .join('') +
        '</ol>'
      );
    }

    function decks() {
      return (
        '<div class="aon-decks" role="group" aria-label="Choose what to play">' +
        Object.keys(DECKS)
          .map(function (k) {
            return '<button type="button" class="chip" data-aon-deck="' + k + '" aria-pressed="' + (k === deckKey) + '">' + esc(DECKS[k].label) + '</button>';
          })
          .join('') +
        '</div>'
      );
    }

    function start(k) {
      if (k) deckKey = k;
      hand = deal(DECKS[deckKey]);
      at = 0;
      say('');
      show();
    }

    function show(focus) {
      var deck = DECKS[deckKey];
      var h = hand[at];
      stage.innerHTML =
        '<div class="aon-top">' + decks() + pips() + '</div>' +
        '<div class="aon-card" data-aon-card>' +
        '<p class="aon-card__eyebrow">' + esc(deck.label) + ' · card ' + (at + 1) + ' of ' + hand.length + '</p>' +
        '<p class="aon-card__hint">As printed on the label</p>' +
        '<p class="aon-card__name">' + esc(h.face) + '</p>' +
        '<p class="aon-card__q">Where does it come from?</p>' +
        '</div>' +
        '<div class="aon-answers" role="group" aria-label="Your answer">' +
        deck.answers
          .map(function (a, i) {
            return '<button type="button" class="btn' + (i ? ' btn--ghost' : '') + '" data-aon-say="' + a[0] + '"><kbd aria-hidden="true">' + (i + 1) + '</kbd> ' + esc(a[1]) + '</button>';
          })
          .join('') +
        '</div>' +
        '<div class="aon-reveal" data-aon-reveal aria-live="polite"></div>';
      if (focus !== false) {
        var first = stage.querySelector('[data-aon-say]');
        if (first && root.contains(document.activeElement)) first.focus({ preventScroll: true });
      }
    }

    function answer(said) {
      var h = hand[at];
      if (!h || h.said != null) return;
      h.said = said;
      var right = said === h.truth;
      var e = h.e;
      var cardEl = stage.querySelector('[data-aon-card]');
      cardEl.classList.add('is-turned', right ? 'is-right' : 'is-wrong');
      cardEl.insertAdjacentHTML('beforeend', '<span class="aon-stamp aon-stamp--' + h.truth + '" aria-hidden="true">' + esc(stampOf(e)) + '</span>');
      Array.prototype.forEach.call(stage.querySelectorAll('[data-aon-say]'), function (b) {
        b.disabled = true;
        if (b.getAttribute('data-aon-say') === h.truth) b.classList.add('is-answer');
        if (b.getAttribute('data-aon-say') === said && !right) b.classList.add('is-chosen');
      });
      stage.querySelector('.aon-pips').outerHTML = pips();

      var same = h.face.toLowerCase() === e.n.toLowerCase() || e.n.toLowerCase().indexOf(h.face.toLowerCase()) === 0;
      var body =
        '<p class="aon-verdict">' + (right ? 'Right.' : 'Not this time.') + ' <span>' + esc(TRUTH_LABEL[h.truth]) + '.</span></p>' +
        (same ? '' : '<p class="aon-alias"><strong>' + esc(h.face) + '</strong> is a name for <strong>' + esc(e.n) + '</strong>.</p>') +
        '<p class="aon-what">' + esc(e.a) + '</p>' +
        (e.k === 'i' && e.b ? '<p class="aon-note">' + esc(e.b) + '</p>' : '') +
        (e.k === 'm' && h.truth === 'animal' && e.b ? '<p class="aon-note">' + esc(e.b) + '</p>' : '') +
        (e.k === 'm' && h.truth === 'animal' && e.alt ? '<p class="aon-instead"><span>Instead</span> ' + esc(e.alt) + '</p>' : '') +
        '<div class="aon-next">' +
        '<button type="button" class="btn" data-aon-next>' + (at + 1 < hand.length ? 'Next card' : 'See my score') + ' <kbd aria-hidden="true">↵</kbd></button>' +
        '<a class="lab-link" href="' + esc(path(e.u)) + '">The full entry</a>' +
        '</div>';
      var reveal = stage.querySelector('[data-aon-reveal]');
      reveal.innerHTML = body;
      var next = reveal.querySelector('[data-aon-next]');
      if (next) next.focus({ preventScroll: true });
      var r = reveal.getBoundingClientRect();
      if (r.bottom > window.innerHeight) reveal.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' });
    }

    function next() {
      if (at + 1 < hand.length) {
        at++;
        show();
        var top = stage.getBoundingClientRect().top;
        if (top < 0) stage.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
      } else end();
    }

    function end() {
      var deck = DECKS[deckKey];
      var n = score();
      var other = deckKey === 'shelf' ? 'wardrobe' : 'shelf';
      stage.innerHTML =
        '<div class="aon-top">' + decks() + pips() + '</div>' +
        '<div class="aon-end">' +
        '<p class="spot-end__n">' + n + '<span>/' + hand.length + '</span></p>' +
        '<p class="spot-end__band">' + esc(band(n)) + '.</p>' +
        '<ul class="aon-list">' +
        hand
          .map(function (h) {
            var ok = h.said === h.truth;
            return (
              '<li class="aon-list__i' + (ok ? '' : ' is-wrong') + '"><span class="aon-list__m" aria-hidden="true">' + (ok ? '✓' : '✕') + '</span>' +
              '<a href="' + esc(path(h.e.u)) + '">' + esc(h.face) + '</a>' +
              '<span class="aon-list__t">' + esc(TRUTH_LABEL[h.truth]) + '<span class="visually-hidden">' + (ok ? ', you were right' : ', you said ' + TRUTH_LABEL[h.said]) + '</span></span></li>'
            );
          })
          .join('') +
        '</ul>' +
        '<div class="lab__controls">' +
        '<button type="button" class="btn" data-aon-again>Play again</button>' +
        '<button type="button" class="btn btn--ghost" data-aon-deck="' + other + '">Try ' + esc(DECKS[other].label.toLowerCase()) + '</button>' +
        (card() ? '<button type="button" class="btn btn--quiet" data-aon-save>Save my score as an image</button>' : '') +
        '</div>' +
        '<p class="spot-end__note">Every answer is the category in the <a href="' + esc(path(deck.kind === 'i' ? '/tools/ingredients/' : '/tools/materials/')) + '">' + (deck.kind === 'i' ? 'Ingredient' : 'Material') + ' Decoder</a>, which names its sources. A new round deals ten different cards.</p>' +
        '</div>';
      var again = stage.querySelector('[data-aon-again]');
      if (again) again.focus({ preventScroll: true });
      if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
    }

    stage.addEventListener('click', function (ev) {
      var t = ev.target.closest ? ev.target.closest('button') : null;
      if (!t) return;
      if (t.hasAttribute('data-aon-say')) answer(t.getAttribute('data-aon-say'));
      else if (t.hasAttribute('data-aon-next')) next();
      else if (t.hasAttribute('data-aon-again')) start();
      else if (t.hasAttribute('data-aon-deck')) start(t.getAttribute('data-aon-deck'));
      else if (t.hasAttribute('data-aon-save')) {
        var K = card();
        K.fontsReady().then(function () {
          K.save(aonCard(score(), hand.length, DECKS[deckKey]), 'feral-femme-animal-or-not.png', status);
        });
      }
    });

    // 1, 2, 3 answer; Enter moves on. Only while the game has the reader's
    // attention, so typing anywhere else on the page is never hijacked.
    root.addEventListener('keydown', function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var h = hand[at];
      if (!h) return;
      if (h.said == null && /^[1-3]$/.test(ev.key)) {
        var a = DECKS[deckKey].answers[Number(ev.key) - 1];
        if (a) {
          ev.preventDefault();
          answer(a[0]);
        }
      }
    });

    start();
  }

  // ======================================================= COMPARE THE MARKS

  var CAT_LABEL = {
    animals: 'Animal welfare',
    climate: 'Climate',
    social: 'People & work',
    food: 'Food',
    environment: 'Environment',
  };

  // The comparisons people actually stand in a shop trying to make. Names are
  // the dataset's own; a set whose names have gone from the dataset is dropped.
  var SETS = [
    ['No animal testing', ['Leaping Bunny', 'PETA — Beauty Without Bunnies', 'Certified Vegan (Vegan Society / Vegan Action)']],
    ['Farm animals', ['RSPCA Assured', 'Certified Humane', 'Soil Association Organic']],
    ['Fair trade', ['Fairtrade', 'Fair Trade Certified (US)', 'Rainforest Alliance']],
    ['Clothes', ['GOTS', 'OEKO-TEX Standard 100', 'Global Recycled Standard (GRS)']],
    ['Wool & down', ['Responsible Down / Wool Standard (RDS / RWS)', 'ZQ Merino', 'GOTS']],
    ['The whole company', ['B Corp', 'Fair Wear Foundation', 'Cradle to Cradle Certified']],
  ];

  function initMarks() {
    var root = document.querySelector('[data-marks]');
    if (!root || root.getAttribute('data-ready') || !window.FF_LEX) return;
    root.setAttribute('data-ready', '1');
    root.hidden = false;

    var all = entries('s');
    var byName = {};
    all.forEach(function (e) { byName[e.n] = e; });
    var sets = SETS.map(function (s) {
      return [s[0], s[1].filter(function (n) { return byName[n]; })];
    }).filter(function (s) { return s[1].length >= 2; });

    var presets = root.querySelector('[data-marks-sets]');
    var selects = Array.prototype.slice.call(root.querySelectorAll('[data-marks-pick]'));
    var grid = root.querySelector('[data-marks-grid]');

    var cats = {};
    all.forEach(function (e) { (cats[e.c] = cats[e.c] || []).push(e); });
    var options =
      Object.keys(cats)
        .sort()
        .map(function (c) {
          return (
            '<optgroup label="' + esc(CAT_LABEL[c] || c) + '">' +
            cats[c]
              .sort(function (a, b) { return a.n.localeCompare(b.n); })
              .map(function (e) { return '<option value="' + esc(e.n) + '">' + esc(e.n) + '</option>'; })
              .join('') +
            '</optgroup>'
          );
        })
        .join('');
    selects.forEach(function (s, i) {
      s.innerHTML = (i === 2 ? '<option value="">None</option>' : '') + options;
    });

    presets.innerHTML = sets
      .map(function (s, i) {
        return '<button type="button" class="chip" data-marks-set="' + i + '" aria-pressed="false">' + esc(s[0]) + '</button>';
      })
      .join('');

    function column(e) {
      return (
        '<article class="scheme scheme--' + esc(e.c) + '">' +
        '<p class="scheme__cat">' + esc(CAT_LABEL[e.c] || e.c) + '</p>' +
        '<h2 class="scheme__name">' + esc(e.n) + '</h2>' +
        '<div class="scheme__row"><p class="scheme__k">Run by</p><p class="scheme__v">' + esc(e.r) + '</p></div>' +
        '<div class="scheme__row"><p class="scheme__k">What it checks</p><p class="scheme__v">' + esc(e.a) + '</p></div>' +
        '<div class="scheme__row scheme__row--not"><p class="scheme__k">What it does not promise</p><p class="scheme__v">' + esc(e.b) + '</p></div>' +
        '<a class="lab-link scheme__more" href="' + esc(path(e.u)) + '">The full entry</a>' +
        '</article>'
      );
    }

    function draw() {
      var chosen = [];
      selects.forEach(function (s) {
        if (s.value && byName[s.value] && chosen.indexOf(s.value) < 0) chosen.push(s.value);
      });
      grid.style.setProperty('--n', chosen.length);
      grid.setAttribute('data-n', chosen.length);
      grid.innerHTML = chosen.map(function (n) { return column(byName[n]); }).join('');
      var match = -1;
      sets.forEach(function (s, i) {
        if (s[1].length === chosen.length && s[1].every(function (n, j) { return chosen[j] === n; })) match = i;
      });
      Array.prototype.forEach.call(presets.querySelectorAll('[data-marks-set]'), function (b, i) {
        b.setAttribute('aria-pressed', String(i === match));
      });
    }

    function use(i) {
      var s = sets[i];
      selects.forEach(function (sel, j) { sel.value = s[1][j] || ''; });
      draw();
    }

    presets.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-marks-set]') : null;
      if (b) use(Number(b.getAttribute('data-marks-set')));
    });
    selects.forEach(function (s) { s.addEventListener('change', draw); });
    use(0);
  }

  // ===================================================== WHAT'S IT MADE OF?

  // The common synthetics are not in the Material Decoder, which covers the
  // fibres with an animal or a contested story behind them. They are listed so
  // a real label adds up, and nothing is said about them beyond what they are.
  var SYNTH = [
    { n: 'Polyester', p: ['polyester'] },
    { n: 'Nylon / Polyamide', p: ['nylon', 'polyamide'] },
    { n: 'Elastane', p: ['elastane', 'spandex', 'lycra'] },
    { n: 'Acrylic', p: ['acrylic'] },
  ].map(function (s) {
    return { k: 'x', n: s.n, c: 'synthetic', p: s.p, a: 'A synthetic fibre. It is not covered in the Material Decoder, which holds the fibres with an animal or a contested story behind them.' };
  });

  var FAUX = /\b(faux|vegan|imitation|fake|synthetic|man[- ]made)\b/i;

  var GROUP = {
    animal: { label: 'From an animal', short: 'Animal', color: '#8e0b14' },
    plant: { label: 'From plants', short: 'Plant', color: '#a88a5c' },
    synthetic: { label: 'Synthetic', short: 'Synthetic', color: '#4a3c3e' },
    unknown: { label: 'Not in this file', short: 'Unknown', color: '#c9b9bc' },
  };

  var GARMENTS = [
    ['A wool-blend coat', [['Wool', 60], ['Polyester', 30], ['Cashmere', 10]]],
    ['A knitted jumper', [['Merino wool', 50], ['Alpaca', 20], ['Nylon / Polyamide', 30]]],
    ['A summer dress', [['Viscose / Rayon', 70], ['Hemp & Linen', 30]]],
    ['A puffer filling', [['Down & Feathers', 100]]],
    ['A going-out top', [['Silk', 92], ['Elastane', 8]]],
  ];

  function fibreList() {
    return entries('m').filter(function (e) { return !NOT_A_FIBRE[e.n]; }).concat(SYNTH);
  }

  /** "60% wool, 40% polyester" → rows. Unknown names are kept, as unknown. */
  function parseLabel(text, list) {
    var phrases = [];
    list.forEach(function (e) {
      e.p.forEach(function (p) {
        if (!/^[%=]/.test(p)) phrases.push([p.toLowerCase(), e]);
      });
    });
    phrases.sort(function (a, b) { return b[0].length - a[0].length; });
    var rows = [];
    var re = /(\d{1,3}(?:[.,]\d+)?)\s*%\s*([^\d%,;\n\/]+)|([a-z][a-z \-]+?)\s*(\d{1,3}(?:[.,]\d+)?)\s*%/gi;
    var m;
    while ((m = re.exec(text))) {
      var pct = parseFloat((m[1] || m[4]).replace(',', '.'));
      var name = (m[2] || m[3] || '').trim().replace(/[.:]+$/, '');
      if (!name || !(pct > 0)) continue;
      var low = ' ' + name.toLowerCase() + ' ';
      var hit = null;
      if (!FAUX.test(name)) {
        for (var i = 0; i < phrases.length; i++) {
          if (low.indexOf(' ' + phrases[i][0] + ' ') > -1 || low.indexOf(' ' + phrases[i][0]) > -1) {
            hit = phrases[i][1];
            break;
          }
        }
      }
      rows.push({ n: hit ? hit.n : printed(name.toLowerCase()), pct: pct, faux: FAUX.test(name) });
    }
    return rows;
  }

  function fibreCard(rows, totals, animal, list) {
    var K = card();
    var C = K.colors;
    var W = 1080, H = 1350, M = 90;
    var c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    var ctx = c.getContext('2d');
    ctx.fillStyle = C.blush;
    ctx.fillRect(0, 0, W, H);
    K.masthead(ctx, W, M, C.ink, C.crimson);
    ctx.font = '400 22px "Space Mono", monospace';
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'right';
    ctx.fillText("WHAT'S IT MADE OF?", W - M, M + 24);
    ctx.textAlign = 'left';

    ctx.fillStyle = C.crimson;
    ctx.font = '600 300px "Bodoni Moda", Georgia, serif';
    ctx.fillText(Math.round(animal) + '%', M - 8, 470);
    ctx.fillStyle = C.ink;
    ctx.font = '400 64px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(animal > 0 ? 'of this came from an animal.' : 'Nothing here came from an animal.', M, 570);

    // the bar
    var x = M, bw = W - M * 2, by = 640, bh = 70, sum = 0;
    rows.forEach(function (r) { sum += r.pct; });
    sum = Math.max(sum, 100);
    rows.forEach(function (r) {
      var w = (r.pct / sum) * bw;
      ctx.fillStyle = GROUP[r.g].color;
      ctx.fillRect(x, by, Math.max(0, w - 3), bh);
      x += w;
    });
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(M, by, bw, bh);

    var y = 800;
    rows.slice(0, 6).forEach(function (r) {
      ctx.fillStyle = GROUP[r.g].color;
      ctx.fillRect(M, y - 26, 26, 26);
      ctx.fillStyle = C.ink;
      ctx.font = '500 44px "Bodoni Moda", Georgia, serif';
      ctx.fillText(r.n.replace(/\s*\(.*\)$/, ''), M + 50, y);
      ctx.textAlign = 'right';
      ctx.font = '400 30px "Space Mono", monospace';
      ctx.fillText(Math.round(r.pct) + '% · ' + GROUP[r.g].short.toUpperCase(), W - M, y - 4);
      ctx.textAlign = 'left';
      y += 72;
    });

    ctx.fillStyle = C.ink;
    ctx.fillRect(M, H - 170, W - M * 2, 2);
    ctx.font = '400 24px "Space Mono", monospace';
    ctx.fillText('READ YOUR OWN LABEL:', M, H - 118);
    ctx.font = '700 28px "Space Mono", monospace';
    ctx.fillText('FERAL-FEMME.CO/TOOLS/FIBRES', M, H - 78);
    return c;
  }

  function initFibre() {
    var root = document.querySelector('[data-fibre]');
    if (!root || root.getAttribute('data-ready') || !window.FF_LEX) return;
    root.setAttribute('data-ready', '1');
    root.hidden = false;

    var list = fibreList();
    var byName = {};
    list.forEach(function (e) { byName[e.n] = e; });

    var rowsEl = root.querySelector('[data-fibre-rows]');
    var out = root.querySelector('[data-fibre-out]');
    var paste = root.querySelector('[data-fibre-paste]');
    var status = root.querySelector('[data-fibre-status]');
    var presets = root.querySelector('[data-fibre-presets]');
    var rows = [];

    function say(t) {
      status.textContent = t || '';
      status.hidden = !t;
    }

    var groups = ['animal', 'plant', 'synthetic'];
    function optionsFor(sel) {
      return (
        '<option value="">Choose a fibre…</option>' +
        groups
          .map(function (g) {
            return (
              '<optgroup label="' + GROUP[g].label + '">' +
              list
                .filter(function (e) { return e.c === g; })
                .map(function (e) {
                  return '<option value="' + esc(e.n) + '"' + (e.n === sel ? ' selected' : '') + '>' + esc(e.n) + '</option>';
                })
                .join('') +
              '</optgroup>'
            );
          })
          .join('') +
        (sel && !byName[sel] ? '<option value="' + esc(sel) + '" selected>' + esc(sel) + ' (not in this file)</option>' : '')
      );
    }

    function drawRows() {
      rowsEl.innerHTML = rows
        .map(function (r, i) {
          return (
            '<div class="fibre-row">' +
            '<label class="visually-hidden" for="fibre-n-' + i + '">Fibre ' + (i + 1) + '</label>' +
            '<select id="fibre-n-' + i + '" data-row="' + i + '" data-k="n">' + optionsFor(r.n) + '</select>' +
            '<span class="fibre-row__pct"><label class="visually-hidden" for="fibre-p-' + i + '">Percentage of fibre ' + (i + 1) + '</label>' +
            '<input id="fibre-p-' + i + '" type="number" inputmode="decimal" min="0" max="100" step="1" value="' + esc(r.pct) + '" data-row="' + i + '" data-k="pct"><span aria-hidden="true">%</span></span>' +
            '<button type="button" class="fibre-row__x" data-remove="' + i + '" aria-label="Remove fibre ' + (i + 1) + '">×</button>' +
            '</div>'
          );
        })
        .join('');
    }

    function classify(r) {
      var e = byName[r.n];
      if (r.faux) return 'synthetic';
      return e ? e.c : 'unknown';
    }

    function drawOut() {
      var used = rows.filter(function (r) { return r.n && r.pct > 0; });
      if (!used.length) {
        out.innerHTML = '<p class="lab-empty">Add a fibre and its percentage, or choose a garment above.</p>';
        return;
      }
      // Same fibre twice (a "wool" and a "lambswool") is shown once.
      var merged = [];
      used.forEach(function (r) {
        var g = classify(r);
        var key = r.n + '|' + g;
        var m = merged.filter(function (x) { return x.key === key; })[0];
        if (m) m.pct += Number(r.pct);
        else merged.push({ key: key, n: r.n, pct: Number(r.pct), g: g, faux: r.faux });
      });
      // Grouped, then largest first, so the animal share reads as one block.
      var order = { animal: 0, plant: 1, synthetic: 2, unknown: 3 };
      merged.sort(function (a, b) { return order[a.g] - order[b.g] || b.pct - a.pct; });
      var total = 0;
      var totals = { animal: 0, plant: 0, synthetic: 0, unknown: 0 };
      merged.forEach(function (r) {
        total += r.pct;
        totals[r.g] += r.pct;
      });
      var scale = Math.max(total, 100);
      var animal = (totals.animal / scale) * 100;
      var animals = merged.filter(function (r) { return r.g === 'animal'; }).map(function (r) { return r.n.replace(/\s*\(.*\)$/, ''); });

      var warn = '';
      if (Math.round(total) > 100) warn = 'These add up to ' + Math.round(total) + '%. A label lists each part (shell, lining, filling) separately: check one part at a time.';
      else if (Math.round(total) < 100) warn = 'These add up to ' + Math.round(total) + '%. A fibre label adds up to 100, so something may be missing.';

      var head =
        '<div class="fibre-head">' +
        '<p class="fibre-head__n' + (animal ? '' : ' is-none') + '">' + Math.round(animal) + '<span>%</span></p>' +
        '<p class="fibre-head__t">' +
        (animal
          ? 'of this came from an animal: <strong>' + esc(animals.join(', ').replace(/, ([^,]*)$/, ' and $1')) + '</strong>.'
          : 'Nothing on this label came from an animal.') +
        '</p></div>';

      var bar =
        '<div class="fibre-bar" role="img" aria-label="' +
        esc(merged.map(function (r) { return Math.round(r.pct) + '% ' + r.n; }).join(', ')) +
        '">' +
        merged
          .map(function (r) {
            return '<span class="fibre-bar__seg fibre-bar__seg--' + r.g + '" style="flex-basis:' + ((r.pct / scale) * 100).toFixed(2) + '%" title="' + esc(Math.round(r.pct) + '% ' + r.n) + '"></span>';
          })
          .join('') +
        '</div>' +
        '<ul class="fibre-legend">' +
        ['animal', 'plant', 'synthetic', 'unknown']
          .filter(function (g) { return totals[g] > 0; })
          .map(function (g) {
            return '<li><span class="fibre-key fibre-key--' + g + '" aria-hidden="true"></span>' + GROUP[g].label + ' <b>' + Math.round(totals[g]) + '%</b></li>';
          })
          .join('') +
        '</ul>';

      var detail = merged
        .map(function (r) {
          var e = byName[r.n];
          var g = GROUP[r.g];
          var ask = r.g === 'animal' ? '<button type="button" class="lab-link" data-fibre-ask="' + esc(Math.round(r.pct) + '% ' + r.n.replace(/\s*\(.*\)$/, '').toLowerCase()) + '">Ask the brand if it is certified</button>' : '';
          var body;
          if (r.faux) body = '<p class="lab-row__v">The label says imitation, so this is not counted as coming from an animal.</p>';
          else if (!e) body = '<p class="lab-row__v">Not in this file. Check the spelling, or look it up in the <a href="' + esc(path('/tools/materials/')) + '">Material Decoder</a>.</p>';
          else {
            body = '<p class="lab-row__v">' + esc(e.a) + '</p>';
            if (r.g === 'animal' && e.b) body += '<div class="lab-row"><p class="lab-row__k">What it costs</p><p class="lab-row__v">' + esc(e.b) + '</p></div>';
            if (r.g === 'animal' && e.alt) body += '<div class="lab-row"><p class="lab-row__k">What exists instead</p><p class="lab-row__v">' + esc(e.alt) + '</p></div>';
            if (e.u) body += '<a class="lab-link" href="' + esc(path(e.u)) + '">The full entry</a>';
          }
          return (
            '<article class="lab-item fibre-item fibre-item--' + r.g + '">' +
            '<div class="lab-item__head"><h3 class="lab-item__name">' + esc(r.n) + ' <span class="fibre-item__pct">' + Math.round(r.pct) + '%</span></h3>' +
            '<span class="tag" style="border-color:' + g.color + '">' + g.short + '</span></div>' +
            body + (ask ? '<p class="fibre-item__ask">' + ask + '</p>' : '') +
            '</article>'
          );
        })
        .join('');

      out.innerHTML =
        head + bar +
        (warn ? '<p class="fibre-warn">' + esc(warn) + '</p>' : '') +
        '<div class="fibre-detail">' + detail + '</div>' +
        '<div class="lab__after">' +
        (card() ? '<button type="button" class="btn btn--quiet btn--sm" data-fibre-image>Save the result as an image</button>' : '') +
        '</div>';
      out._last = { rows: merged, totals: totals, animal: animal };
    }

    function set(newRows) {
      rows = newRows.length ? newRows : [{ n: '', pct: '' }];
      drawRows();
      drawOut();
    }

    presets.innerHTML = GARMENTS.map(function (g, i) {
      return '<button type="button" class="chip" data-garment="' + i + '">' + esc(g[0]) + '</button>';
    }).join('');

    presets.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-garment]') : null;
      if (!b) return;
      var g = GARMENTS[Number(b.getAttribute('data-garment'))];
      say('');
      set(g[1].filter(function (r) { return byName[r[0]]; }).map(function (r) { return { n: r[0], pct: r[1] }; }));
    });

    rowsEl.addEventListener('change', function (ev) {
      var t = ev.target;
      var i = t.getAttribute('data-row');
      if (i == null) return;
      rows[i][t.getAttribute('data-k')] = t.getAttribute('data-k') === 'pct' ? parseFloat(t.value) || 0 : t.value;
      if (t.getAttribute('data-k') === 'n') rows[i].faux = false;
      drawOut();
    });
    rowsEl.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t.getAttribute('data-k') !== 'pct') return;
      rows[t.getAttribute('data-row')].pct = parseFloat(t.value) || 0;
      drawOut();
    });
    rowsEl.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-remove]') : null;
      if (!b) return;
      rows.splice(Number(b.getAttribute('data-remove')), 1);
      set(rows);
    });
    root.querySelector('[data-fibre-add]').addEventListener('click', function () {
      rows.push({ n: '', pct: '' });
      drawRows();
      var sels = rowsEl.querySelectorAll('select');
      if (sels.length) sels[sels.length - 1].focus();
    });
    root.querySelector('[data-fibre-read]').addEventListener('click', function () {
      var got = parseLabel(paste.value, list);
      if (!got.length) {
        say('No percentages found. Type it the way the label prints it, for example: 70% wool, 30% polyamide.');
        paste.focus();
        return;
      }
      var unknown = got.filter(function (r) { return !byName[r.n] && !r.faux; }).length;
      say('Read ' + got.length + ' fibre' + (got.length > 1 ? 's' : '') + ' from the label.' + (unknown ? ' ' + unknown + ' not in this file.' : ''));
      set(got);
    });
    paste.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        root.querySelector('[data-fibre-read]').click();
      }
    });

    out.addEventListener('click', function (ev) {
      var t = ev.target.closest ? ev.target.closest('button') : null;
      if (!t) return;
      if (t.hasAttribute('data-fibre-image') && out._last) {
        var K = card();
        K.fontsReady().then(function () {
          K.save(fibreCard(out._last.rows, out._last.totals, out._last.animal, list), 'feral-femme-what-its-made-of.png', status);
        });
      } else if (t.hasAttribute('data-fibre-ask')) {
        var fibre = t.getAttribute('data-fibre-ask');
        if (SINGLE) {
          window.FF.askWith = { kind: 'fibre', fibre: fibre };
          location.href = '#/tools/ask/';
        } else {
          location.href = '/tools/ask/?kind=fibre&fibre=' + encodeURIComponent(fibre);
        }
      }
    });

    set(GARMENTS[0][1].map(function (r) { return { n: r[0], pct: r[1] }; }));
  }

  // ------------------------------------------------------------------ start

  function init() {
    initAon();
    initMarks();
    initFibre();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.FF = window.FF || {};
  window.FF.initPlay = init;
})();
