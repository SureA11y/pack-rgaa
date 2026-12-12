'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { RGAA_RULE_TESTS } = require('../../../rule-map.js');
const { assertRule } = require('@surea11y/core/testing');
const { runa11yCoreOnHtml, rollupOutcome } = require('../../helpers/run.js');

const RULE_ID = 'rgaa-field-label-listed-source';
const RUN = { runOnly: { includeRuleIds: [RULE_ID] } };

function page(body) {
  return `<!doctype html><html lang="fr"><head><title>t</title></head><body><main>${body}</main></body></html>`;
}

function reasons(rule) {
  return rule.occurrences.map((o) => [o.occurrenceOutcome, o.data.details.reasonCode]);
}

test(`${RULE_ID}: a placeholder is not a label`, () => {
  for (const body of [
    '<input type="text" placeholder="Nom">',
    '<input role="textbox" placeholder="Rechercher">',
    '<textarea placeholder="Message"></textarea>'
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'fail', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    const occ = rule.occurrences[0];
    assert.equal(occ.data.details.reasonCode, 'placeholderOnly', body);
    assert.equal(occ.i18n.summaryKey, 'fieldLabelListedSource_summary_fail_placeholderOnly');
    assert.equal(occ.i18n.hintKey, 'fieldLabelListedSource_hint_fail_placeholderOnly');
  }
});

test(`${RULE_ID}: a checkbox, radio or switch named by its content fails`, () => {
  for (const role of ['checkbox', 'radio', 'switch']) {
    const html = page(`<div role="${role}" aria-checked="false" tabindex="0">J’accepte</div>`);
    const rule = assertRule(runa11yCoreOnHtml(html, RUN), RULE_ID, 'fail', { maxOccurrences: 1 });
    assert.deepEqual(reasons(rule), [['fail', 'contentOnly']], role);
  }
});

test(`${RULE_ID}: native meter, progress and output in a form with no label fail`, () => {
  const html = page(
    '<meter value="0.5"></meter><progress value="1" max="2"></progress><form><output>5</output></form>'
  );
  const rule = assertRule(runa11yCoreOnHtml(html, RUN), RULE_ID, 'fail', {
    minOccurrences: 3,
    maxOccurrences: 3
  });
  assert.deepEqual(
    rule.occurrences.map((o) => [o.data.details.field, o.data.details.reasonCode]),
    [
      ['meter', 'noLabel'],
      ['progress', 'noLabel'],
      ['output', 'noLabel']
    ]
  );
});

test(`${RULE_ID}: a field with nothing fails, and a dangling aria-labelledby counts as nothing`, () => {
  for (const body of [
    '<input type="text">',
    '<input type="email" aria-labelledby="nowhere">',
    '<div role="textbox" contenteditable="true">abc</div>',
    '<input type="range">'
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'fail', {
      maxOccurrences: 1
    });
    assert.deepEqual(reasons(rule), [['fail', 'noLabel']], body);
    // A dangling aria-labelledby is named, not said to be absent.
    assert.equal(
      rule.occurrences[0].summary,
      body.includes('nowhere')
        ? 'This form field\'s aria-labelledby names "nowhere", but no element of the page has that id, so it has no label.'
        : 'This form field has no aria-labelledby, aria-label, <label for> or title.',
      body
    );
  }
});

// The hint names what the markup, or a label near the field, holds in place
// of a label source.
test(`${RULE_ID}: the hint names a label that does not reach the field`, () => {
  for (const [body, cause, hint] of [
    [
      '<label>Nom</label><input id="nom">',
      'labelNotAssociated',
      'The <label> "Nom" next to it has no for attribute and does not wrap it, so it labels nothing. Give the label for="nom".'
    ],
    [
      '<label for="Nom">Nom</label><input id="nom">',
      'labelForMismatch',
      'A <label for="Nom"> is on the page, but no element has that id, and this field\'s id is "nom". Set for="nom" exactly: ids are case-sensitive.'
    ],
    [
      '<label for="ville">Ville</label><div><input name="ville"></div>',
      'labelForName',
      'A <label for="ville"> matches this field\'s name attribute, but for refers to an id, not a name. Give the field id="ville".'
    ],
    [
      '<input arialabel="Ville">',
      'misspelledAttribute',
      'It has arialabel="Ville", but browsers do not read arialabel: did you mean aria-label? Rename the attribute.'
    ],
    [
      '<input aria-labelledby="Lib"><span id="lib">Ville</span>',
      'labelledbyMissing',
      'Point aria-labelledby at the id of the text that labels the field (did you mean "lib"?), or give the field a <label for>.'
    ]
  ]) {
    const occ = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'fail').occurrences[0];
    assert.equal(occ.data.details.reasonCode, 'noLabel', body);
    assert.equal(occ.data.details.labelCause, cause, body);
    assert.equal(occ.i18n.hintKey, `fieldLabelListedSource_hint_fail_noLabel_${cause}`, body);
    assert.equal(occ.hint, hint, body);
  }
});

test(`${RULE_ID}: each source 11.1.1 lists passes`, () => {
  for (const body of [
    '<label for="n">Nom</label><input id="n">',
    '<span id="v">Ville</span><input aria-labelledby="v">',
    '<input aria-label="Ville">',
    '<select title="Civilité"><option>Madame</option></select>',
    '<div role="switch" aria-checked="false" tabindex="0" aria-label="Notifications"></div>',
    '<input type="checkbox" role="switch" title="Notifications">',
    '<label for="p">Chargement</label><progress id="p" role="progressbar" value="5" max="10"></progress>',
    // A <label for> on a non-labelable field adds nothing, but aria-label is there.
    '<label for="t">Nom</label><div role="textbox" aria-label="Nom" id="t"></div>'
  ]) {
    assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'pass', { maxOccurrences: 0 });
  }
});

// 11.1.1 names « une balise <label> ayant un attribut for ».
test(`${RULE_ID}: a wrapping label without for fails`, () => {
  for (const body of [
    '<label>Nom <input type="text"></label>',
    '<label><select><option></option></select> Pays</label>',
    // A button elsewhere in the form, beside another field, is not adjacent.
    '<form><label>Nom <input type="text"></label><div><input aria-label="Ville"><button>OK</button></div></form>'
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'fail', {
      maxOccurrences: 1
    });
    assert.deepEqual(reasons(rule), [['fail', 'wrappingLabel']], body);
    assert.equal(
      rule.occurrences[0].i18n.summaryKey,
      'fieldLabelListedSource_summary_fail_wrappingLabel'
    );
    assert.equal(
      rule.occurrences[0].i18n.hintKey,
      'fieldLabelListedSource_hint_fail_wrappingLabel'
    );
  }
});

// The fifth condition of 11.1.1, an adjacent button with a visually hidden
// <label>, does not name for.
test(`${RULE_ID}: a wrapping label without for, with a button next to it, is asked about`, () => {
  for (const body of [
    '<form><label><span class="sr">Rechercher</span><input type="search"></label><button>Rechercher</button></form>',
    '<form><label>Rechercher <input type="search"><button>OK</button></label></form>',
    '<form><div class="f"><label>Rechercher <input type="search"></label></div><div class="b"><input type="submit" value="OK"></div></form>'
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'cantTell', {
      maxOccurrences: 1
    });
    assert.deepEqual(reasons(rule), [['cantTell', 'wrappingLabelAdjacentButton']], body);
    assert.equal(rule.occurrences[0].uncertainty.code, 'judgement-required');
  }
});

test(`${RULE_ID}: a label for pointing at an element a label cannot name fails`, () => {
  for (const body of [
    '<label for="l">Pays</label><div role="listbox" id="l" tabindex="0"><div role="option" aria-selected="true">France</div></div>',
    '<label for="t">Nom</label><div role="textbox" contenteditable="true" id="t"></div>'
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'fail', {
      maxOccurrences: 1
    });
    assert.deepEqual(reasons(rule), [['fail', 'labelForNotLabelable']], body);
    assert.equal(
      rule.occurrences[0].i18n.summaryKey,
      'fieldLabelListedSource_summary_fail_labelForNotLabelable'
    );
  }
});

// A form-associated custom element is labelable, so the label may name it.
test(`${RULE_ID}: a label for pointing at a custom element is asked about`, () => {
  const rule = assertRule(
    runa11yCoreOnHtml(
      page(
        '<label for="q">Quantité</label><x-stepper role="spinbutton" id="q" tabindex="0"></x-stepper>'
      ),
      RUN
    ),
    RULE_ID,
    'cantTell',
    { maxOccurrences: 1 }
  );
  assert.deepEqual(reasons(rule), [['cantTell', 'labelForCustomElement']]);
});

// An étiquette is a « texte » (glossary « Étiquette de champ de formulaire »):
// an empty source gives the field none (insee.fr and univ-nantes.fr search
// fields with title="" and a placeholder).
test(`${RULE_ID}: a field whose sources are all empty fails, naming the source`, () => {
  for (const [body, source] of [
    ['<input aria-label="">', 'aria-label'],
    ['<input title=" ">', 'title'],
    ['<label for="e"></label><input id="e">', 'label-for'],
    ['<span id="z"></span><input aria-labelledby="z">', 'aria-labelledby']
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'fail', {
      maxOccurrences: 1
    });
    const occ = rule.occurrences[0];
    assert.equal(occ.data.details.reasonCode, 'emptySource', body);
    assert.equal(occ.data.details.source, source);
    assert.deepEqual(occ.i18n.params, { source });
    assert.equal(
      occ.summary,
      `This form field has a ${source} label source, but it is empty, so it has no label.`
    );
  }
  // A placeholder does not make up for it.
  const nantes = assertRule(
    runa11yCoreOnHtml(page('<input type="text" placeholder="Mot-clé" title="">'), RUN),
    RULE_ID,
    'fail'
  );
  assert.deepEqual(reasons(nantes), [['fail', 'emptySource']]);
});

test(`${RULE_ID}: one source with text is enough, whatever the others hold`, () => {
  for (const body of [
    '<input title="" aria-label="Rechercher">',
    '<label for="e"></label><input id="e" title="Nom">',
    '<label for="e"><img src="x.png" alt="Nom"></label><input id="e">'
  ]) {
    assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'pass');
  }
});

test(`${RULE_ID}: a fail and a question on one page give fail with both occurrences`, () => {
  const html = page(
    '<input type="text"><form><label>Nom <input type="text"></label><button>OK</button></form>'
  );
  const rule = assertRule(runa11yCoreOnHtml(html, RUN), RULE_ID, 'fail');
  assert.deepEqual(reasons(rule), [
    ['fail', 'noLabel'],
    ['cantTell', 'wrappingLabelAdjacentButton']
  ]);
});

test(`${RULE_ID}: buttons, hidden inputs, options and hidden fields are not applicable`, () => {
  for (const body of [
    '<input type="submit"><input type="reset"><input type="button"><input type="image" alt="Go"><input type="hidden">',
    '<button></button><div role="button" tabindex="0"></div>',
    '<div hidden><input></div>',
    '<input aria-hidden="true">',
    '<p>No field</p>'
  ]) {
    assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'notApplicable', {
      maxOccurrences: 0
    });
  }
  // The options of a labelled select are not fields of their own.
  assertRule(
    runa11yCoreOnHtml(
      page(
        '<label for="s">Pays</label><select id="s"><option></option><optgroup label="x"><option>a</option></optgroup></select>'
      ),
      RUN
    ),
    RULE_ID,
    'pass',
    { maxOccurrences: 0 }
  );
});

// --- opt-in gate -------------------------------------------------------------

const PLACEHOLDER_PAGE = page('<input type="text" placeholder="Nom">');

test(`${RULE_ID}: opt-in, so a default run, a WCAG profile and an EN 301 549 profile do not include it`, () => {
  for (const engineOptions of [{}, { profile: 'wcag22-aa' }, { profile: 'en301549-v4.1.1' }]) {
    const result = runa11yCoreOnHtml(PLACEHOLDER_PAGE, { engineOptions });
    assert.ok(
      !result.checksResults.some((r) => r.ruleId === RULE_ID),
      JSON.stringify(engineOptions)
    );
  }
});

test(`${RULE_ID}: the rgaa-4.1.2 profile, the rgaa tag and the 11.1 rollup run it`, () => {
  for (const options of [
    { engineOptions: { profile: 'rgaa-4.1.2-with-wcag' } },
    { engineOptions: { tags: { include: 'rgaa' } } },
    { engineOptions: { rules: { include: 'rgaa-4.1.2-11.1' } } }
  ]) {
    const result = runa11yCoreOnHtml(PLACEHOLDER_PAGE, options);
    assert.ok(
      result.checksResults.some((r) => r.ruleId === RULE_ID),
      JSON.stringify(options)
    );
  }
});

test(`${RULE_ID}: the map links it to 11.1.1 alone, and the WCAG field-name rules no longer`, () => {
  const tests = (id) => RGAA_RULE_TESTS['4.1.2'][id].tests;
  assert.deepEqual(tests(RULE_ID), ['11.1.1']);
  for (const id of [
    'aria-role-name-present',
    'binary-control-name-present',
    'combobox-name-present',
    'listbox-name-present',
    'searchbox-name-present',
    'slider-name-present',
    'spinbutton-name-present',
    'textbox-name-present',
    'meter-name-present',
    'progressbar-name-present',
    'form-control-programmatic-label-present',
    'form-control-programmatic-label-quality'
  ]) {
    assert.ok(!tests(id).includes('11.1.1'), id);
  }
  assert.deepEqual(tests('aria-role-name-present'), ['7.1.1', '11.6.1']);
  assert.deepEqual(tests('form-control-programmatic-label-quality'), [
    '11.1.3',
    '11.2.2',
    '11.2.3',
    '11.2.4'
  ]);
});

// --- RGAA and WCAG rollups in one run --------------------------------------------

function rollups(body) {
  const result = runa11yCoreOnHtml(page(body), {
    engineOptions: { profile: 'rgaa-4.1.2-with-wcag' }
  });
  const outcome = (id) => {
    const r = result.rulesResults.find((x) => x.ruleId === id);
    return r ? rollupOutcome(r) : 'missing';
  };
  return {
    rgaa: outcome('rgaa-4.1.2-11.1'),
    wcagName: outcome('wcag-4.1.2-name'),
    wcagNonText: outcome('wcag-1.1.1-non-text-content'),
    wcagLabels: outcome('wcag-3.3.2-labels-or-instructions'),
    result
  };
}

test(`${RULE_ID}: WCAG passes a checkbox named by its content, RGAA 11.1 fails it`, () => {
  const r = rollups('<div role="checkbox" aria-checked="false" tabindex="0">J’accepte</div>');
  assert.equal(r.wcagName, 'passedInPart');
  assert.equal(r.rgaa, 'fail');
  const rgaa = r.result.rulesResults.find((x) => x.ruleId === 'rgaa-4.1.2-11.1');
  assert.ok(rgaa.data.details.checksIds.includes(RULE_ID));
  assert.ok(!rgaa.data.details.checksIds.includes('binary-control-name-present'));
});

// The placeholder names the field, so WCAG 4.1.2 passes; whether a label is
// shown to everyone is WCAG 3.3.2's question, which asks. RGAA 11.1 fails it.
test(`${RULE_ID}: WCAG 4.1.2 finds a name and 3.3.2 asks about a placeholder-only field, RGAA 11.1 fails it`, () => {
  const r = rollups('<input type="text" placeholder="Nom">');
  assert.equal(r.wcagName, 'passedInPart');
  assert.equal(r.wcagLabels, 'cantTell');
  assert.equal(r.rgaa, 'fail');
});

test(`${RULE_ID}: WCAG fails a role="meter" named by <label for>, RGAA 11.1 does not`, () => {
  const r = rollups(
    '<label for="m">Remplissage</label><meter id="m" role="meter" value="0.5"></meter>'
  );
  assert.equal(r.wcagNonText, 'fail');
  assert.equal(r.rgaa, 'passedInPart');
});

test(`${RULE_ID}: WCAG and RGAA 11.1 both fail a <label for> on a role="listbox"`, () => {
  const r = rollups(
    '<label for="l">Pays</label><div role="listbox" id="l" tabindex="0"><div role="option" aria-selected="true">France</div></div>'
  );
  assert.equal(r.wcagName, 'fail');
  assert.equal(r.rgaa, 'fail');
});

test(`${RULE_ID}: WCAG and RGAA agree on an unlabelled field and on a <label for>`, () => {
  const bad = rollups('<input type="text">');
  assert.equal(bad.wcagName, 'fail');
  assert.equal(bad.rgaa, 'fail');
  const good = rollups('<label for="n">Nom</label><input type="text" id="n">');
  assert.equal(good.wcagName, 'passedInPart');
  assert.equal(good.rgaa, 'passedInPart');
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/rgaa-field-label-listed-source-all-scenarios.html)`, () => {
  const fixturePath = path.join(
    __dirname,
    '../..',
    'fixtures',
    'rgaa-field-label-listed-source-all-scenarios.html'
  );
  const result = runa11yCoreOnHtml(fs.readFileSync(fixturePath, 'utf8'), RUN);
  const rule = assertRule(result, RULE_ID, 'fail');
  const got = rule.occurrences.map((o) => [
    (o.html.match(/id="([^"]+)"/) || [])[1],
    o.occurrenceOutcome,
    o.data.details.reasonCode
  ]);
  assert.deepEqual(got, [
    ['flls_case_01', 'fail', 'placeholderOnly'],
    ['flls_case_02', 'fail', 'placeholderOnly'],
    ['flls_case_03', 'fail', 'contentOnly'],
    ['flls_case_04', 'fail', 'noLabel'],
    ['flls_case_05', 'fail', 'noLabel'],
    ['flls_case_06', 'fail', 'noLabel'],
    ['flls_case_07', 'fail', 'noLabel'],
    ['flls_case_08', 'fail', 'wrappingLabel'],
    ['flls_case_09', 'fail', 'labelForNotLabelable'],
    ['flls_case_10', 'fail', 'emptySource'],
    ['flls_case_16', 'cantTell', 'wrappingLabelAdjacentButton'],
    ['flls_case_17', 'cantTell', 'labelForCustomElement']
  ]);
});

// An earlier element with the same id takes the label: the field still has
// none, and the message says why.
test(`${RULE_ID}: a label that goes to an earlier element with the same id fails with its own reason`, () => {
  const rule = assertRule(
    runa11yCoreOnHtml(
      page(
        '<div id="email"></div><label for="email">Courriel</label><input id="email" type="email">'
      ),
      RUN
    ),
    RULE_ID,
    'fail',
    { minOccurrences: 1, maxOccurrences: 1 }
  );
  assert.deepEqual(reasons(rule), [['fail', 'duplicateId']]);
  assert.equal(
    rule.occurrences[0].i18n.summaryKey,
    'fieldLabelListedSource_summary_fail_duplicateId'
  );
});

// An <output> outside any form (insee.fr: an empty aria-live region) is
// no « objet d'un formulaire »: its message is judged under 7.5, not 11.1.
// One that belongs to a form, inside it or through its form attribute,
// needs a label.
test(`${RULE_ID}: an <output> outside any form is not applicable, one in a form needs a label`, () => {
  for (const body of [
    '<output aria-live="polite"></output>',
    '<output role="status">3 résultats</output>',
    '<output>5</output>',
    '<output form="nowhere">5</output>'
  ]) {
    assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'notApplicable', {
      maxOccurrences: 0
    });
  }
  for (const body of [
    '<form><input id="a" aria-label="A"><output for="a">12</output></form>',
    '<form><output aria-live="polite"></output></form>',
    '<div role="form" aria-label="Calcul"><output>12</output></div>',
    '<form id="f"></form><output form="f">12</output>'
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'fail');
    assert.deepEqual(reasons(rule), [['fail', 'noLabel']], body);
  }
  assertRule(
    runa11yCoreOnHtml(page('<form><output aria-label="Total">12</output></form>'), RUN),
    RULE_ID,
    'pass'
  );
});

const graded = (rule) =>
  rule.occurrences.map((o) => [o.data.details.reasonCode, o.severity, o.severityBasis.key]);

test(`${RULE_ID}: no label is serious, a placeholder moderate, an unlisted source minor`, () => {
  const rule = assertRule(
    runa11yCoreOnHtml(
      page(
        '<input type="text"><input type="text" placeholder="Nom"><label>Ville <input type="text"></label>'
      ),
      RUN
    ),
    RULE_ID,
    'fail'
  );
  assert.deepEqual(graded(rule), [
    ['noLabel', 'serious', 'labelMissing'],
    ['placeholderOnly', 'moderate', 'placeholderOnly'],
    ['wrappingLabel', 'minor', 'sourceNotListed']
  ]);
  assert.equal(rule.severity, 'serious');
});
