'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('@surea11y/core/testing');
const { runa11yCoreOnHtml, rollupOutcome } = require('../../helpers/run.js');

const RULE_ID = 'rgaa-main-element-structure';
const RUN = { runOnly: { includeRuleIds: [RULE_ID] } };
const RGAA = { engineOptions: { profile: 'rgaa-4.1.2' } };

const HTML401 =
  '<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01//EN" "http://www.w3.org/TR/html4/strict.dtd">';
const XHTML10 =
  '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd">';

function page(body, doctype = '<!doctype html>') {
  return `${doctype}<html lang="en"><head><title>t</title></head><body>${body}</body></html>`;
}

const run = (html, opts = RUN) => runa11yCoreOnHtml(html, opts);
const rollup = (result, id) => result.rulesResults.find((r) => r.ruleId === id);
const reasons = (rule) => rule.occurrences.map((o) => o.data.details.reasonCode);

test(`${RULE_ID}: one <main> passes, and so do others that carry hidden`, () => {
  for (const body of [
    '<main><p>a</p></main>',
    '<main><p>a</p></main><main hidden><p>b</p></main>',
    '<main hidden><p>a</p></main><main><p>b</p></main><main hidden="until-found"><p>c</p></main>'
  ]) {
    assertRule(run(page(body)), RULE_ID, 'pass', { maxOccurrences: 0 });
  }
});

// 9.2.1 step 5: « les autres occurrences de l'élément sont pourvues d'un
// attribut hidden »; the 9.2 technical note: a style alone is not enough.
test(`${RULE_ID}: a second <main> without the hidden attribute fails, whatever hides it`, () => {
  for (const second of [
    '<main><p>b</p></main>',
    '<main aria-hidden="true"><p>b</p></main>',
    '<main style="display:none"><p>b</p></main>',
    '<main class="off"><p>b</p></main><style>.off{visibility:hidden}</style>'
  ]) {
    const rule = assertRule(run(page('<main id="m1"><p>a</p></main>' + second)), RULE_ID, 'fail', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    const occ = rule.occurrences[0];
    assert.deepEqual(reasons(rule), ['extraMain']);
    assert.doesNotMatch(occ.html, /id="m1"/);
    assert.equal(occ.i18n.summaryKey, 'mainElementStructure_summary_fail_extraMain');
    assert.equal(occ.i18n.hintKey, 'mainElementStructure_hint_fail_extraMain');
  }
});

test(`${RULE_ID}: each extra <main> is reported`, () => {
  const html = page('<main>a</main><main>b</main><main hidden>c</main><main>d</main>');
  const rule = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 2, maxOccurrences: 2 });
  assert.deepEqual(reasons(rule), ['extraMain', 'extraMain']);
});

// Step 4: « la zone de contenu principal est structurée au moyen d'un
// élément <main> ».
test(`${RULE_ID}: role="main" with no <main> element fails`, () => {
  const rule = assertRule(run(page('<div role="main"><p>a</p></div>')), RULE_ID, 'fail', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  assert.deepEqual(reasons(rule), ['roleMainOnly']);
  assert.equal(
    rule.occurrences[0].summary,
    'The main content is marked with role="main" but the page has no <main> element.'
  );
});

// Every page has a main content zone (glossary « Zone de contenu
// principal »): with text and no <main>, 9.2.1 step 4 fails.
test(`${RULE_ID}: a page with text and neither <main> nor role="main" fails`, () => {
  const rule = assertRule(run(page('<div><p>a</p></div>')), RULE_ID, 'fail', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  assert.deepEqual(reasons(rule), ['noMain']);
  assert.equal(rule.occurrences[0].i18n.summaryKey, 'mainElementStructure_summary_fail_noMain');
});

test(`${RULE_ID}: a page with no text of its own and no <main> is asked about`, () => {
  for (const body of [
    '<iframe src="app.html" title="App"></iframe>',
    '<canvas width="300" height="150"></canvas><script>var a = "text";</script>',
    '<my-app></my-app><template><p>a</p></template>'
  ]) {
    const rule = assertRule(run(page(body)), RULE_ID, 'cantTell', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.deepEqual(reasons(rule), ['noMain'], body);
    assert.equal(rule.occurrences[0].uncertainty.code, 'judgement-required');
  }
});

// 9.2.1: « une balise <main> visible unique », « en permanence » (technical
// note). A closed <details> opens with a click, and hidden="until-found"
// with the browser's find-in-page, with no script: two <main> elements are
// then visible at once.
test(`${RULE_ID}: a second <main> the user can reveal without a script fails`, () => {
  for (const second of [
    '<details><summary>More</summary><main><p>b</p></main></details>',
    '<div hidden="until-found"><main><p>b</p></main></div>',
    '<details><summary>More</summary><div hidden="until-found"><main><p>b</p></main></div></details>'
  ]) {
    const rule = assertRule(run(page('<main><p>a</p></main>' + second)), RULE_ID, 'fail', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.deepEqual(reasons(rule), ['revealableMain'], second);
    assert.equal(rule.occurrences[0].uncertainty, undefined);
  }
});

test(`${RULE_ID}: a <main> only a script can show is asked about`, () => {
  for (const second of [
    '<div hidden><main><p>b</p></main></div>',
    '<dialog><main><p>b</p></main></dialog>',
    // A closed <details> inside a hidden ancestor: only a script shows it.
    '<div hidden><details><summary>More</summary><main><p>b</p></main></details></div>'
  ]) {
    const rule = assertRule(run(page('<main><p>a</p></main>' + second)), RULE_ID, 'cantTell', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.deepEqual(reasons(rule), ['hiddenByAncestor']);
  }
});

test(`${RULE_ID}: a <main> in an exclusive <details> group with the shown one is asked about`, () => {
  // Opening the second <details> closes the first, so both <main> are never
  // shown at once.
  const rule = assertRule(
    run(
      page(
        '<details name="g" open><summary>A</summary><main><p>a</p></main></details>' +
          '<details name="g"><summary>B</summary><main><p>b</p></main></details>'
      )
    ),
    RULE_ID,
    'cantTell'
  );
  assert.deepEqual(reasons(rule), ['hiddenByAncestor']);
});

test(`${RULE_ID}: a page whose every <main> carries hidden is asked about`, () => {
  const rule = assertRule(run(page('<main hidden><p>a</p></main>')), RULE_ID, 'cantTell');
  assert.deepEqual(reasons(rule), ['allHidden']);
});

// 9.2 particular case: not applicable when the declared doctype is not HTML5.
test(`${RULE_ID}: a page without the HTML5 doctype is not applicable`, () => {
  for (const doctype of [HTML401, XHTML10, '']) {
    assertRule(run(page('<main>a</main><main>b</main>', doctype)), RULE_ID, 'notApplicable', {
      maxOccurrences: 0
    });
  }
  assertRule(
    run(page('<main>a</main><main>b</main>', '<!DOCTYPE html SYSTEM "about:legacy-compat">')),
    RULE_ID,
    'fail'
  );
});

test(`${RULE_ID}: a scoped or fragment run is not applicable`, () => {
  const html = page('<main>a</main><main>b</main>');
  assertRule(run(html, { ...RUN, contextSelector: 'main' }), RULE_ID, 'notApplicable');
  assertRule(run(html, { ...RUN, engineOptions: { fragment: true } }), RULE_ID, 'notApplicable');
});

test(`${RULE_ID}: messages follow the scan locale`, () => {
  const rule = assertRule(
    run(page('<div role="main">a</div>'), { ...RUN, engineOptions: { locale: 'fr' } }),
    RULE_ID,
    'fail'
  );
  assert.equal(
    rule.occurrences[0].summary,
    'La zone de contenu principal est indiquée par role="main", mais la page n’a pas de balise <main>.'
  );
});

test(`${RULE_ID}: opt-in, so a default, WCAG or EN 301 549 run does not include it`, () => {
  for (const engineOptions of [{}, { profile: 'wcag22-aa' }, { profile: 'en301549-v4.1.1' }]) {
    const result = runa11yCoreOnHtml(page('<div role="main">a</div>'), { engineOptions });
    assert.ok(
      !result.checksResults.some((r) => r.ruleId === RULE_ID),
      JSON.stringify(engineOptions)
    );
  }
});

test(`${RULE_ID}: the RGAA profile, the rgaa tag and the 9.2 rollup id run it`, () => {
  for (const opts of [
    RGAA,
    { engineOptions: { tags: { include: 'rgaa' } } },
    { engineOptions: { rules: { include: 'rgaa-4.1.2-9.2' } } }
  ]) {
    const result = runa11yCoreOnHtml(page('<div role="main">a</div>'), opts);
    const rule = result.checksResults.find((r) => r.ruleId === RULE_ID);
    assert.ok(rule, JSON.stringify(opts));
    assert.equal(rule.outcome, 'fail');
  }
});

// The landmark rules are best practice, with no WCAG rollup; they are no
// longer linked to 9.2.1, so the RGAA profile does not run them, and a
// best-practice run gives their own verdict: they pass a page they accept,
// and ask or fail, depending on core's version, when they don't.
function landmarks(html) {
  const result = runa11yCoreOnHtml(html, { runOnly: { bestPractices: true } });
  const byId = (id) => result.checksResults.find((r) => r.ruleId === id);
  return {
    one: byId('landmark-one-main').outcome,
    duplicate: byId('landmark-no-duplicate-main').outcome
  };
}

test(`${RULE_ID}: RGAA 9.2 fails role="main" and a CSS-hidden duplicate that the landmark rules accept`, () => {
  const roleMain = page('<div role="main"><p>a</p></div>');
  assert.equal(rollupOutcome(rollup(runa11yCoreOnHtml(roleMain, RGAA), 'rgaa-4.1.2-9.2')), 'fail');
  assert.equal(landmarks(roleMain).one, 'pass');

  const cssHidden = page('<main><p>a</p></main><main style="display:none"><p>b</p></main>');
  const result = runa11yCoreOnHtml(cssHidden, RGAA);
  assert.equal(rollupOutcome(rollup(result, 'rgaa-4.1.2-9.2')), 'fail');
  // page-zones-landmark (core 1.17) asks about 9.2.1's other zones, and finds none here.
  assert.deepEqual(rollup(result, 'rgaa-4.1.2-9.2').data.details.checksIds, [
    'page-zones-landmark',
    RULE_ID
  ]);
  assert.equal(
    result.checksResults.find((r) => r.ruleId === 'page-zones-landmark').outcome,
    'notApplicable'
  );
  assert.ok(!result.checksResults.some((r) => r.ruleId === 'landmark-no-duplicate-main'));
  assert.equal(landmarks(cssHidden).duplicate, 'pass');
});

test(`${RULE_ID}: RGAA 9.2 finds nothing to check on HTML 4.01, where the landmark rule reports it`, () => {
  const html = page('<main><p>a</p></main><main><p>b</p></main>', HTML401);
  assert.equal(
    rollupOutcome(rollup(runa11yCoreOnHtml(html, RGAA), 'rgaa-4.1.2-9.2')),
    'noneFoundInPart'
  );
  assert.match(landmarks(html).duplicate, /^(cantTell|fail)$/);
});

test(`${RULE_ID}: RGAA 9.2 and the landmark rules agree on one <main>; with none, 9.2 fails and they report it`, () => {
  const one = page('<main><p>a</p></main>');
  assert.equal(
    rollupOutcome(rollup(runa11yCoreOnHtml(one, RGAA), 'rgaa-4.1.2-9.2')),
    'passedInPart'
  );
  assert.equal(landmarks(one).one, 'pass');
  assert.equal(landmarks(one).duplicate, 'pass');
  const none = page('<div><p>a</p></div>');
  assert.equal(rollup(runa11yCoreOnHtml(none, RGAA), 'rgaa-4.1.2-9.2').outcome, 'fail');
  assert.match(landmarks(none).one, /^(cantTell|fail)$/);
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/${RULE_ID}-all-scenarios.html)`, () => {
  const fixturePath = path.join(__dirname, '../..', 'fixtures', `${RULE_ID}-all-scenarios.html`);
  const rule = assertRule(run(fs.readFileSync(fixturePath, 'utf8')), RULE_ID, 'fail', {
    minOccurrences: 1,
    maxOccurrences: 1
  });
  assert.match(rule.occurrences[0].html, /id="mes_main_2"/);
  // Without the CSS-hidden one, the <main> in the closed <details> fails.
  const html = fs
    .readFileSync(fixturePath, 'utf8')
    .replace(/<main id="mes_main_2"[\s\S]*?<\/main>/, '');
  const revealed = assertRule(run(html), RULE_ID, 'fail', { minOccurrences: 1, maxOccurrences: 1 });
  assert.match(revealed.occurrences[0].html, /id="mes_main_3"/);
  assert.equal(revealed.occurrences[0].data.details.reasonCode, 'revealableMain');
});

// Steps 1, 2 and 6 of 9.2.1 name <header>, <nav> and <footer>, as step 4
// names <main>: a role on another element does not do.
test(`${RULE_ID}: a header, navigation or footer zone marked by a role alone fails`, () => {
  const rule = assertRule(
    run(
      page(
        '<div role="banner">Logo</div><div role="navigation"><a href="/a">A</a></div>' +
          '<main><p>a</p></main><div role="contentinfo">Mentions</div>'
      )
    ),
    RULE_ID,
    'fail',
    { minOccurrences: 3, maxOccurrences: 3 }
  );
  assert.deepEqual(reasons(rule), ['roleZoneOnly', 'roleZoneOnly', 'roleZoneOnly']);
  assert.deepEqual(rule.occurrences[1].i18n.params, {
    tag: 'div',
    role: 'navigation',
    element: 'nav'
  });
  // The element itself, or one around or inside it, structures the zone.
  for (const body of [
    '<header role="banner">Logo</header><main><p>a</p></main>',
    '<nav><ul role="navigation"><li><a href="/a">A</a></li></ul></nav><main><p>a</p></main>',
    '<div role="contentinfo"><footer>Mentions</footer></div><main><p>a</p></main>'
  ]) {
    assertRule(run(page(body)), RULE_ID, 'pass', { maxOccurrences: 0 });
  }
});

// The page holds the header, navigation and footer, and a frame the main
// content: the page's own text is not its main content zone, so a visible
// frame big enough to hold it is asked about rather than failed.
test(`${RULE_ID}: a page with no <main> and a frame that may hold the main content is asked about`, () => {
  const AROUND = (frame) =>
    `<header><p>Mairie de Lunel</p></header><nav><a href="/">Accueil</a></nav>${frame}<footer><p>Mentions légales</p></footer>`;
  for (const frame of [
    '<iframe src="contenu.html" title="Contenu"></iframe>',
    '<iframe src="contenu.html" title="Contenu" width="100%" height="600"></iframe>'
  ]) {
    const rule = assertRule(run(page(AROUND(frame))), RULE_ID, 'cantTell', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.deepEqual(reasons(rule), ['mainMayBeInFrame'], frame);
    const occ = rule.occurrences[0];
    assert.equal(occ.i18n.summaryKey, 'mainElementStructure_summary_cantTell_mainMayBeInFrame');
    assert.match(occ.selector, /iframe/);
    assert.equal(occ.uncertainty.code, 'judgement-required');
  }
  // A hidden frame, or a tracker of a pixel, holds no main content.
  for (const frame of [
    '<iframe src="t.html" width="1" height="1"></iframe>',
    '<iframe src="t.html" hidden></iframe>',
    '<iframe src="t.html" style="display:none"></iframe>',
    '<div hidden><iframe src="t.html"></iframe></div>'
  ]) {
    const rule = assertRule(run(page(AROUND(frame))), RULE_ID, 'fail', { maxOccurrences: 1 });
    assert.deepEqual(reasons(rule), ['noMain'], frame);
  }
});
