'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { RGAA_RULE_TESTS } = require('../../../rule-map.js');
const { assertRule } = require('@surea11y/core/testing');
const { runa11yCoreOnHtml, rollupOutcome } = require('../../helpers/run.js');

const RULE_ID = 'rgaa-link-label-in-name-sources';
const RUN = { runOnly: { includeRuleIds: [RULE_ID] } };

function page(body) {
  return `<!doctype html><html lang="fr"><head><title>t</title></head><body><main>${body}</main></body></html>`;
}

function reasons(rule) {
  return rule.occurrences.map((o) => [o.occurrenceOutcome, o.data.details.reasonCode]);
}

function run(body) {
  return runa11yCoreOnHtml(page(body), RUN);
}

test(`${RULE_ID}: a title that does not contain the visible label fails (6.1.5 checks every source)`, () => {
  const rule = assertRule(
    run('<a href="/c" title="Ouvre une nouvelle fenêtre">Contact</a>'),
    RULE_ID,
    'fail',
    { maxOccurrences: 1 }
  );
  assert.deepEqual(reasons(rule), [['fail', 'SOURCE_LACKS_VISIBLE_LABEL']]);
  const occ = rule.occurrences[0];
  assert.equal(occ.i18n.summaryKey, 'linkLabelInNameSources_summary_fail_source');
  assert.equal(occ.i18n.hintKey, 'linkLabelInNameSources_hint_fail_source');
  assert.equal(occ.summary, 'The title of this link does not contain its visible label "Contact".');
  assert.deepEqual(occ.data.details.sources, [
    { source: 'title', text: 'Ouvre une nouvelle fenêtre', verdict: 'no' }
  ]);
});

test(`${RULE_ID}: a title fails even when the aria-label that names the link contains the label`, () => {
  const rule = assertRule(
    run('<a href="/c" aria-label="Contact, nouvelle fenêtre" title="Nouvelle fenêtre">Contact</a>'),
    RULE_ID,
    'fail'
  );
  assert.deepEqual(reasons(rule), [['fail', 'SOURCE_LACKS_VISIBLE_LABEL']]);
  assert.equal(rule.occurrences[0].i18n.params.sources, 'title');
});

test(`${RULE_ID}: an accessible name that does not contain the visible label fails as the name`, () => {
  for (const body of [
    '<a href="/c" aria-label="Nous écrire">Contact</a>',
    '<span id="r">Plan du site</span><span role="link" tabindex="0" aria-labelledby="r">Accès rapide</span>'
  ]) {
    const rule = assertRule(run(body), RULE_ID, 'fail', { maxOccurrences: 1 });
    assert.deepEqual(reasons(rule), [['fail', 'NAME_LACKS_VISIBLE_LABEL']], body);
    assert.equal(rule.occurrences[0].i18n.summaryKey, 'linkLabelInNameSources_summary_fail_name');
  }
});

test(`${RULE_ID}: punctuation and capital letters are ignored, accents are not`, () => {
  for (const body of [
    '<a href="/c" title="contact!">Contact</a>',
    '<a href="/c" title="CONTACT - nouvelle fenêtre">Contact</a>',
    '<a href="/c" aria-label="Email">E-mail</a>',
    '<a href="/d" title="Déposer une annonce">Déposer</a>'
  ]) {
    assertRule(run(body), RULE_ID, 'pass', { maxOccurrences: 0 });
  }
  const rule = assertRule(
    run('<a href="/d" title="Deposer une annonce">Déposer</a>'),
    RULE_ID,
    'fail'
  );
  assert.deepEqual(reasons(rule), [['fail', 'SOURCE_LACKS_VISIBLE_LABEL']]);
});

test(`${RULE_ID}: the visible label's words must be adjacent in the source`, () => {
  const rule = assertRule(
    run('<a href="/c" title="Commander le produit X maintenant">Commander maintenant</a>'),
    RULE_ID,
    'fail'
  );
  assert.deepEqual(reasons(rule), [['fail', 'SOURCE_LACKS_VISIBLE_LABEL']]);
  assertRule(
    run('<a href="/c" title="Produit X : commander maintenant">Commander maintenant</a>'),
    RULE_ID,
    'pass'
  );
});

// The particular cases of 6.1.5 excuse only punctuation, capital letters
// and symbols: a source that writes out an abbreviation, gives a word
// another ending or leaves out text in parentheses fails.
test(`${RULE_ID}: an abbreviation written out, another word ending or text in parentheses left out fails`, () => {
  for (const [body, code] of [
    [
      '<a href="/p" title="Plan de l’avenue Foch">Plan de l’av. Foch</a>',
      'SOURCE_LACKS_VISIBLE_LABEL'
    ],
    [
      '<a href="/r.pdf" title="Rapport annuel">Rapport annuel (PDF)</a>',
      'SOURCE_LACKS_VISIBLE_LABEL'
    ],
    ['<a href="/r.pdf" aria-label="Rapport">Rapport (PDF)</a>', 'NAME_LACKS_VISIBLE_LABEL'],
    ['<a href="/s" aria-label="Rechercher">Recherche</a>', 'NAME_LACKS_VISIBLE_LABEL']
  ]) {
    const rule = assertRule(run(body), RULE_ID, 'fail', { maxOccurrences: 1 });
    assert.deepEqual(reasons(rule), [['fail', code]], body);
  }
});

test(`${RULE_ID}: a visible label that may be a symbol is asked about`, () => {
  const rule = assertRule(
    run('<a href="/" aria-label="Fermer le menu">X</a>'),
    RULE_ID,
    'cantTell',
    { maxOccurrences: 1 }
  );
  assert.deepEqual(reasons(rule), [['cantTell', 'POSSIBLE_SYMBOL']]);
  const occ = rule.occurrences[0];
  assert.equal(occ.i18n.summaryKey, 'linkLabelInNameSources_summary_cantTell_symbol');
  assert.equal(occ.uncertainty.code, 'equivalence-unknown');
});

test(`${RULE_ID}: a sure failure and a question on one page give fail with both`, () => {
  const rule = assertRule(
    run('<a href="/c" title="Écrire">Contact</a><a href="/" aria-label="Fermer">X</a>'),
    RULE_ID,
    'fail'
  );
  assert.deepEqual(reasons(rule), [
    ['fail', 'SOURCE_LACKS_VISIBLE_LABEL'],
    ['cantTell', 'POSSIBLE_SYMBOL']
  ]);
});

test(`${RULE_ID}: links with no other source, no visible text, SVG links and non-links are not applicable`, () => {
  for (const body of [
    '<a href="/c">Contact</a>',
    '<a href="/" title="Accueil"><img src="a.png" alt="Accueil"></a>',
    '<a href="/c" title="Écrire" hidden>Contact</a>',
    '<a title="Écrire">Contact</a>',
    '<svg><a href="/x" aria-label="Suite"><text>Autre</text></a></svg>',
    '<button aria-label="Fermer">Valider</button>',
    '<a href="/c" role="button" aria-label="Fermer">Valider</a>'
  ]) {
    assertRule(run(body), RULE_ID, 'notApplicable', { maxOccurrences: 0 });
  }
});

// --- opt-in gate -------------------------------------------------------------

const LINK_PAGE = page('<a href="/c" title="Ouvre une nouvelle fenêtre">Contact</a>');

test(`${RULE_ID}: opt-in, so a default run, a WCAG profile and an EN 301 549 profile do not include it`, () => {
  for (const engineOptions of [{}, { profile: 'wcag22-aa' }, { profile: 'en301549-v4.1.1' }]) {
    const result = runa11yCoreOnHtml(LINK_PAGE, { engineOptions });
    assert.ok(
      !result.checksResults.some((r) => r.ruleId === RULE_ID),
      JSON.stringify(engineOptions)
    );
  }
});

test(`${RULE_ID}: the rgaa-4.1.2 profile, the rgaa tag and the 6.1 rollup run it`, () => {
  for (const options of [
    { engineOptions: { profile: 'rgaa-4.1.2-with-wcag' } },
    { engineOptions: { tags: { include: 'rgaa' } } },
    { engineOptions: { rules: { include: 'rgaa-4.1.2-6.1' } } }
  ]) {
    const result = runa11yCoreOnHtml(LINK_PAGE, options);
    assert.ok(
      result.checksResults.some((r) => r.ruleId === RULE_ID),
      JSON.stringify(options)
    );
  }
});

test(`${RULE_ID}: the map links it to 6.1.5, and label-in-name to no RGAA test`, () => {
  const map = RGAA_RULE_TESTS['4.1.2'];
  assert.deepEqual(map[RULE_ID].tests, ['6.1.5']);
  assert.deepEqual(map['label-in-name'].tests, []);
});

// --- RGAA and WCAG rollups in one run --------------------------------------------

function rollups(body) {
  const result = runa11yCoreOnHtml(page(body), {
    engineOptions: { profile: 'rgaa-4.1.2-with-wcag' }
  });
  const outcome = (ruleId) => {
    const r = result.rulesResults.find((x) => x.ruleId === ruleId);
    return r ? rollupOutcome(r) : 'missing';
  };
  return { rgaa: outcome('rgaa-4.1.2-6.1'), wcag: outcome('wcag-2.5.3-label-in-name'), result };
}

test(`${RULE_ID}: a title without the link text is outside WCAG 2.5.3 but fails RGAA 6.1`, () => {
  const r = rollups('<a href="/c" title="Ouvre une nouvelle fenêtre">Contact</a>');
  assert.equal(r.wcag, 'notApplicable');
  assert.equal(r.rgaa, 'fail');
  const rgaa = r.result.rulesResults.find((x) => x.ruleId === 'rgaa-4.1.2-6.1');
  assert.ok(!rgaa.data.details.checksIds.includes('label-in-name'));
});

test(`${RULE_ID}: WCAG passes a name that drops the parenthesised text, RGAA fails it`, () => {
  const r = rollups('<a href="/r.pdf" aria-label="Rapport">Rapport (PDF)</a>');
  assert.equal(r.wcag, 'passedInPart');
  assert.equal(r.rgaa, 'fail');
});

test(`${RULE_ID}: WCAG asks about a hyphenation difference, RGAA ignores punctuation and passes`, () => {
  const r = rollups('<a href="/m" aria-label="Email">E-mail</a>');
  assert.equal(r.wcag, 'cantTell');
  assert.equal(r.rgaa, 'passedInPart');
});

test(`${RULE_ID}: WCAG and RGAA agree on a replaced name and on a name that contains the label`, () => {
  const bad = rollups('<a href="/c" aria-label="Nous écrire">Contact</a>');
  assert.equal(bad.wcag, 'fail');
  assert.equal(bad.rgaa, 'fail');
  const good = rollups('<a href="/c" aria-label="Contact, nouvelle fenêtre">Contact</a>');
  assert.equal(good.wcag, 'passedInPart');
  assert.equal(good.rgaa, 'passedInPart');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/rgaa-link-label-in-name-sources-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'rgaa-link-label-in-name-sources-all-scenarios.html'
  );
  const result = runa11yCoreOnHtml(fs.readFileSync(fixturePath, 'utf8'), RUN);
  const rule = assertRule(result, RULE_ID, 'fail');
  const got = rule.occurrences.map((o) => [
    (o.html.match(/id="([^"]+)"/) || [])[1],
    o.occurrenceOutcome,
    o.data.details.reasonCode
  ]);
  got.sort((a, b) => a[0].localeCompare(b[0]));
  assert.deepEqual(got, [
    ['lins_case_01', 'fail', 'SOURCE_LACKS_VISIBLE_LABEL'],
    ['lins_case_02', 'fail', 'NAME_LACKS_VISIBLE_LABEL'],
    ['lins_case_03', 'fail', 'SOURCE_LACKS_VISIBLE_LABEL'],
    ['lins_case_04', 'fail', 'NAME_LACKS_VISIBLE_LABEL'],
    ['lins_case_05', 'cantTell', 'POSSIBLE_SYMBOL'],
    ['lins_case_06', 'fail', 'SOURCE_LACKS_VISIBLE_LABEL'],
    ['lins_case_07', 'fail', 'SOURCE_LACKS_VISIBLE_LABEL']
  ]);
});

// Visually hidden text (clipped, 1px with overflow hidden) is read by
// assistive technologies but not seen, so it is not part of the visible label.
test(`${RULE_ID}: visually hidden text is not part of the visible label`, () => {
  for (const [body, outcome] of [
    [
      '<a href="/allocataires" title="Allocataires">Allocataires <span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">Page active</span></a>',
      'pass'
    ]
  ]) {
    assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, outcome);
  }
});

// The visible label is read as the browser renders it: a word split across
// inline elements stays one word, and a line break, a block boundary or
// whitespace in the source separates words.
test(`${RULE_ID}: a word split across inline elements is one word of the visible label`, () => {
  for (const body of [
    '<a href="/a" aria-label="Télécharger le rapport">Télé<b>charger</b> le rapport</a>',
    '<a href="/a" title="Télécharger le rapport"><span>Télé</span><span>charger</span> le <em>rapport</em></a>',
    '<a href="/a" aria-label="Lire la suite">Lire<br>la suite</a>',
    '<a href="/a" aria-label="Plan du site"><span>Plan</span> <span>du site</span></a>',
    '<a href="/a" aria-label="Page 2"><span>Page</span><div>2</div></a>'
  ]) {
    assertRule(run(body), RULE_ID, 'pass', { maxOccurrences: 0 });
  }
  const rule = assertRule(
    run('<a href="/a" aria-label="Télé charger">Télé<b>charger</b></a>'),
    RULE_ID,
    'fail'
  );
  assert.equal(rule.occurrences[0].data.details.visibleLabel, 'Télécharger');
  // Screen-reader-only text stays out of the visible label.
  assertRule(
    run(
      '<style>.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}</style><a href="/a" aria-label="Lire la suite">Lire la suite<span class="sr"> de l’article</span></a>'
    ),
    RULE_ID,
    'pass',
    { maxOccurrences: 0 }
  );
});

const graded = (rule) =>
  rule.occurrences.map((o) => [o.data.details.reasonCode, o.severity, o.severityBasis.key]);

test(`${RULE_ID}: a name without the label is serious, another source without it minor`, () => {
  const rule = assertRule(
    run(
      '<a href="/a" aria-label="Accueil du site">Contact</a><a href="/b" aria-label="Plan du site" title="Aller">Plan du site</a>'
    ),
    RULE_ID,
    'fail'
  );
  assert.deepEqual(graded(rule), [
    ['NAME_LACKS_VISIBLE_LABEL', 'serious', 'labelNotInName'],
    ['SOURCE_LACKS_VISIBLE_LABEL', 'minor', 'sourceLacksLabel']
  ]);
  assert.equal(rule.severity, 'serious');
});
