'use strict';

/**
 * RGAA's per-criterion rollups: generated from the mapping table, produced
 * only when a run asks for RGAA, and the only rollup some RGAA findings have
 * (heading order, doctype), which a consumer reading rulesResults alone would
 * otherwise miss. Each rule result names the rollups that group it.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { core, rollupOutcome } = require('./helpers/run.js');
const { runa11yCoreOnHtml } = require('./helpers/run.js');
const { renderHtmlReport } = require('@surea11y/core/report');
const { RGAA_RULE_TESTS } = require('../rule-map');
const { RGAA_CRITERIA } = require('../map');

const PAGE =
  '<html lang="en"><head><title>Report</title></head><body><main>' +
  '<img src="a.png"><h1>Quarterly results</h1><h3>Sales by region</h3></main></body></html>';

function scan(engineOptions, runOnly) {
  return runa11yCoreOnHtml(PAGE, { engineOptions, ...(runOnly ? { runOnly } : {}) });
}

const rgaaRollups = (result) => result.rulesResults.filter((r) => r.meta.standard === 'RGAA');
const rollup = (result, id) => result.rulesResults.find((r) => r.ruleId === id);

test('a default run, a WCAG profile and an EN 301 549 profile produce no RGAA rollup', () => {
  for (const options of [{}, { profile: 'wcag22-aa' }, { profile: 'en301549-v4.1.1' }]) {
    assert.deepEqual(rgaaRollups(scan(options)), [], JSON.stringify(options));
  }
});

test('the RGAA profile produces one rollup per criterion a rule is linked to', () => {
  const result = scan({ profile: 'rgaa-4.1.2' });
  const catalog = core
    .getRulesCatalog({ profile: 'rgaa-4.1.2' })
    .filter((c) => c.meta.standard === 'RGAA');
  assert.ok(catalog.length > 40);
  assert.deepEqual(
    rgaaRollups(result)
      .map((r) => r.ruleId)
      .sort(),
    catalog.map((c) => c.id).sort()
  );
  // RGAA alone: no WCAG rollup. The tests' profile with WCAG has both, with the same RGAA ones.
  assert.ok(!result.rulesResults.some((r) => r.ruleId.startsWith('wcag-')));
  const both = scan({ profile: 'rgaa-4.1.2-with-wcag' });
  assert.ok(both.rulesResults.some((r) => r.ruleId === 'wcag-1.1.1-non-text-content'));
  assert.deepEqual(
    rgaaRollups(both).map((r) => [r.ruleId, r.outcome]),
    rgaaRollups(result).map((r) => [r.ruleId, r.outcome])
  );
});

test("an RGAA rollup names its standard, version and criterion, with RGAA's wording as title", () => {
  const headings = rollup(scan({ profile: 'rgaa-4.1.2' }), 'rgaa-4.1.2-9.1');
  assert.equal(headings.meta.standard, 'RGAA');
  assert.equal(headings.data.details.standard, 'RGAA');
  assert.equal(headings.data.details.version, '4.1.2');
  assert.equal(headings.data.details.criterion, '9.1');
  assert.match(headings.title, /^Dans chaque page web, l’information est-elle structurée/);
});

test('findings with no WCAG rollup get one: heading order and the missing doctype', () => {
  const result = scan({ profile: 'rgaa-4.1.2' });
  const headings = rollup(result, 'rgaa-4.1.2-9.1');
  assert.equal(headings.outcome, 'cantTell');
  assert.ok(headings.data.details.checksIds.includes('heading-order'));
  // Named only for the rule that decided, as for WCAG rollups.
  assert.deepEqual(
    headings.meta.normativeMappings.filter((m) => m.standard === 'RGAA').map((m) => m.requirement),
    ['9.1.1']
  );
  assert.equal(rollupOutcome(rollup(result, 'rgaa-4.1.2-8.1')), 'fail');
});

test('each rule result lists the rollups that group it; an empty list means none', () => {
  const plain = scan({ tags: { include: 'a11ycore' } });
  const byId = (result, id) => result.checksResults.find((r) => r.ruleId === id);
  assert.deepEqual(byId(plain, 'img-alt-present').rollupIds, ['wcag-1.1.1-non-text-content']);
  assert.deepEqual(byId(plain, 'heading-order').rollupIds, []);
  for (const r of plain.checksResults) assert.ok(Array.isArray(r.rollupIds), r.ruleId);

  const rgaa = scan({ profile: 'rgaa-4.1.2' });
  assert.deepEqual(byId(rgaa, 'heading-order').rollupIds, ['rgaa-4.1.2-9.1']);
  assert.deepEqual(byId(rgaa, 'rgaa-img-alt-present').rollupIds, ['rgaa-4.1.2-1.1']);
  assert.deepEqual(byId(rgaa, 'rgaa-img-no-alt-decorative').rollupIds, ['rgaa-4.1.2-1.2']);
  // Under the tests' profile with WCAG, a rule is also grouped under its WCAG criterion.
  const both = scan({ profile: 'rgaa-4.1.2-with-wcag' });
  assert.deepEqual(byId(both, 'img-alt-present').rollupIds, ['wcag-1.1.1-non-text-content']);
});

test('excludes apply to RGAA rollups like to any rollup', () => {
  const result = scan({ profile: 'rgaa-4.1.2' }, { excludeRuleIds: ['rgaa-4.1.2-9.1'] });
  assert.equal(rollup(result, 'rgaa-4.1.2-9.1'), undefined);
  assert.ok(rollup(result, 'rgaa-4.1.2-8.1'));
});

test('the catalog lists RGAA rollups only when the options ask for RGAA', () => {
  const rgaaIn = (list) => list.filter((c) => c.meta && c.meta.standard === 'RGAA').length;
  assert.equal(rgaaIn(core.getRulesCatalog()), 0);
  assert.equal(rgaaIn(core.getRulesCatalog({ profile: 'wcag22-aa' })), 0);
  assert.ok(rgaaIn(core.getRulesCatalog({ profile: 'rgaa-4.1.2' })) > 40);
  assert.ok(core.getCompositeRuleById('rgaa-4.1.2-9.1'));
});

test('the HTML report shows RGAA rollups in their own section, only when there are some', () => {
  const withRgaa = renderHtmlReport(scan({ profile: 'rgaa-4.1.2' }));
  assert.match(withRgaa, /<h2[^>]*>RGAA rollup<\/h2>/);
  assert.match(withRgaa, /RGAA 9\.1<br><span class="note">9\.1\.1<\/span>/);
  assert.match(withRgaa, /<td lang="fr">Dans chaque page web/);
  assert.match(withRgaa, /not yet been reviewed by an RGAA auditor/);
  assert.doesNotMatch(renderHtmlReport(scan({})), /RGAA rollup/);
});

// RGAA 13.1.1 accepts a refresh of 20 hours or more, and without a URL it is
// no redirect for 13.1.2. The AAA rule fails any positive delay, so it is not
// linked to 13.1 and the profile does not run it.
test('a refresh of 20 hours or more passes RGAA 13.1', () => {
  const page =
    '<!doctype html><html lang="en"><head><title>t</title><meta http-equiv="refresh" content="86400"></head>' +
    '<body><main><p>x</p></main></body></html>';
  const result = runa11yCoreOnHtml(page, { engineOptions: { profile: 'rgaa-4.1.2' } });
  assert.equal(rollupOutcome(rollup(result, 'rgaa-4.1.2-13.1')), 'passedInPart');
  assert.ok(!result.checksResults.some((r) => r.ruleId === 'meta-refresh-no-exceptions'));
});

test('RGAA rollups group exactly the rules linked to their criterion, and carry the rgaa tag', () => {
  const own = core.COMPOSITE_RULES.filter((c) => c.meta && c.meta.standard === 'RGAA');
  assert.ok(own.length > 0);
  for (const c of own) {
    const { version, criterion } = c.meta;
    assert.equal(c.id, `rgaa-${version}-${criterion}`);
    assert.deepEqual(c.meta.tags, ['rgaa'], c.id);
    assert.deepEqual(c.meta.wcagSc, [], c.id);
    const tests = RGAA_CRITERIA[version][criterion].tests;
    // A row links its tests, those it asks about and those it routes findings to.
    const linked = (row) => [
      ...row.tests,
      ...(row.asks || []),
      ...[...Object.values(row.reasonCodes || {}), ...(row.findings || [])].flatMap(
        (r) => r.tests || []
      )
    ];
    const expected = Object.entries(RGAA_RULE_TESTS[version])
      .filter(([, row]) => linked(row).some((t) => tests.includes(t)))
      .map(([id]) => id)
      .sort();
    assert.deepEqual(c.checksIds, expected, c.id);
    for (const m of c.meta.standardMappings) assert.equal(m.criterion, criterion, c.id);
  }
});

test('text-spacing-content-loss, a WCAG rule, reports RGAA 10.12.1 and joins its rollup', () => {
  const html =
    '<!doctype html><html lang="en"><head><title>t</title><style>body{font-size:16px} ' +
    'p{letter-spacing:0 !important}</style></head><body><p>Opening hours today</p></body></html>';
  const result = runa11yCoreOnHtml(html, { engineOptions: { profile: 'rgaa-4.1.2-with-wcag' } });
  const check = result.checksResults.find((r) => r.ruleId === 'text-spacing-content-loss');
  assert.equal(check.outcome, 'cantTell');
  assert.ok(check.rollupIds.includes('wcag-1.4.12-text-spacing'));
  assert.ok(check.rollupIds.includes('rgaa-4.1.2-10.12'));
  // RGAA alone runs it too, since it checks an RGAA test, under RGAA only.
  const rgaa = runa11yCoreOnHtml(html, { engineOptions: { profile: 'rgaa-4.1.2' } });
  const own = rgaa.checksResults.find((r) => r.ruleId === 'text-spacing-content-loss');
  assert.deepEqual(own.rollupIds, ['rgaa-4.1.2-10.12']);
  assert.deepEqual(RGAA_RULE_TESTS['4.1.2']['text-spacing-content-loss'].tests, ['10.12.1']);
});

// Only a criterion whose rules check all it asks may pass on them alone; any
// other is partial, as core's WCAG rollups are (mappings.js, COMPLETE_CHECK).
test('only 2.1, 8.1, 8.3 and 8.5 pass on their rules alone; every other criterion is partial', () => {
  const { COMPLETE_CHECK } = require('../mappings');
  const rgaaComposites = () => require('..').standard.composites();
  assert.deepEqual(COMPLETE_CHECK['4.1.2'], ['2.1', '8.1', '8.3', '8.5']);
  for (const c of rgaaComposites()) {
    const complete = COMPLETE_CHECK['4.1.2'].includes(c.meta.criterion);
    assert.equal(c.meta.partial, complete ? undefined : true, c.id);
    assert.ok(RGAA_CRITERIA['4.1.2'][c.meta.criterion], c.id);
  }
  const page =
    '<!doctype html><html lang="fr"><head><title>Horaires – Médiathèque</title></head>' +
    '<body><main><h1>Horaires</h1><p>Du lundi au vendredi.</p></main></body></html>';
  const result = runa11yCoreOnHtml(page, { engineOptions: { profile: 'rgaa-4.1.2' } });
  const r = (id) => rollup(result, id);
  assert.equal(r('rgaa-4.1.2-8.5').outcome, 'pass');
  assert.equal(r('rgaa-4.1.2-8.3').outcome, 'pass');
  // The title is there; whether it is relevant (8.6) is for a person.
  assert.equal(r('rgaa-4.1.2-8.6').outcome, 'cantTell');
  // Every 9.1 rule passes, but they check only part of the heading hierarchy.
  assert.equal(rollupOutcome(r('rgaa-4.1.2-9.1')), 'passedInPart');
  assert.equal(r('rgaa-4.1.2-9.1').data.details.partial, true);
});

// aria-role-name-present checks trees, grids and progressbars as well as
// radiogroups, and a mapping applies to every finding of a rule: linked to
// 11.6.1, an unnamed tree failed the criterion on field groups.
test('an unnamed tree or progressbar is a question under 7.1 and leaves 11.6 alone', () => {
  const result = runa11yCoreOnHtml(
    '<html lang="en"><head><title>t</title></head><body><main>' +
      '<ul role="tree"><li role="treeitem" aria-selected="false">Reports</li></ul>' +
      '<div role="progressbar" aria-valuenow="40"></div></main></body></html>',
    { engineOptions: { profile: 'rgaa-4.1.2' } }
  );
  // 7.1.1 passes through another accessible component (steps 3 and 4).
  assert.equal(rollup(result, 'rgaa-4.1.2-7.1').outcome, 'cantTell');
  const fields = rollup(result, 'rgaa-4.1.2-11.6');
  assert.ok(!fields || fields.outcome !== 'fail', fields && fields.outcome);
});
