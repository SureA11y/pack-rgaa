'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { assertRule } = require('@surea11y/core/testing');
const { runa11yCoreOnHtml } = require('../../helpers/run.js');

const RULE_ID = 'rgaa-status-message-review';
const RUN = { runOnly: { includeRuleIds: [RULE_ID] } };

function page(body) {
  return `<!doctype html><html lang="fr"><head><title>t</title></head><body><main>${body}</main></body></html>`;
}

// 7.5.1 to 7.5.3 name role="status", "alert", "log" and "progressbar".
test(`${RULE_ID}: possible status messages with none of those roles are asked about`, () => {
  for (const [body, code] of [
    ['<div aria-live="polite">Votre panier est mis à jour</div>', 'liveWithoutRole'],
    ['<p class="alert alert-success">Message envoyé avec succès</p>', 'possibleStatusMessage'],
    ['<div class="error-message">Le champ nom est obligatoire</div>', 'possibleStatusMessage'],
    [
      '<div class="flash"><p class="flash-msg">Connexion réussie, bienvenue</p></div>',
      'possibleStatusMessage'
    ]
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'cantTell', {
      minOccurrences: 1,
      maxOccurrences: 1
    });
    assert.equal(rule.occurrences[0].data.details.reasonCode, code, body);
  }
});

test(`${RULE_ID}: the summary names the aria-live value, class or id that made the element look like a message`, () => {
  const occ = (body, locale) =>
    assertRule(
      runa11yCoreOnHtml(page(body), { ...RUN, engineOptions: locale ? { locale } : {} }),
      RULE_ID,
      'cantTell'
    ).occurrences[0];
  const byClass = occ('<p class="box alert-success">Message envoyé avec succès</p>');
  assert.equal(
    byClass.i18n.summaryKey,
    'statusMessageReview_summary_cantTell_possibleStatusMessage_class'
  );
  assert.equal(byClass.data.details.class, 'alert-success');
  assert.equal(
    byClass.summary,
    'This element\'s class "alert-success" suggests a status message ("Message envoyé avec succès"), but it has no role="status", "alert", "log" or "progressbar".'
  );
  const byId = occ('<div id="toast">Panier mis à jour</div>', 'fr');
  assert.equal(
    byId.i18n.summaryKey,
    'statusMessageReview_summary_cantTell_possibleStatusMessage_id'
  );
  assert.equal(
    byId.summary,
    'L’id « toast » de cet élément évoque un message de statut (« Panier mis à jour »), mais il n’a pas de role="status", "alert", "log" ni "progressbar".'
  );
  const live = occ('<div aria-live="assertive">Votre panier est mis à jour</div>');
  assert.equal(live.data.details.live, 'assertive');
  assert.match(live.summary, /^This element has aria-live="assertive" but no role/);
});

test(`${RULE_ID}: a role 7.5 names, an empty or long block, or a sign is not applicable`, () => {
  for (const body of [
    '<div role="status" class="message">Enregistré avec succès</div>',
    '<div role="alert" aria-live="assertive">Erreur de saisie</div>',
    '<section class="messages"><h2>Messagerie</h2><ul><li>a</li></ul></section>',
    '<div class="error"></div>',
    '<span class="icon-warning">!</span>',
    '<div aria-live="off">Texte statique ici</div>'
  ]) {
    assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'notApplicable');
  }
});

test(`${RULE_ID}: fixture coverage (tests/fixtures/${RULE_ID}-all-scenarios.html)`, () => {
  const fixturePath = path.join(__dirname, '../..', 'fixtures', `${RULE_ID}-all-scenarios.html`);
  const result = runa11yCoreOnHtml(fs.readFileSync(fixturePath, 'utf8'), RUN);
  const rule = assertRule(result, RULE_ID, 'cantTell', { minOccurrences: 1, maxOccurrences: 1 });
  assert.match(rule.occurrences[0].html, /id="smr_case_01"/);
});

test(`${RULE_ID}: a message with no way to be announced is moderate, one with aria-live minor`, () => {
  for (const [body, severity, key] of [
    ['<p class="alert alert-success">Message envoyé avec succès</p>', 'moderate', 'notAnnounced'],
    ['<div aria-live="polite">Votre panier est mis à jour</div>', 'minor', 'roleMissing']
  ]) {
    const rule = assertRule(runa11yCoreOnHtml(page(body), RUN), RULE_ID, 'cantTell');
    assert.equal(rule.occurrences[0].severity, severity, body);
    assert.equal(rule.occurrences[0].severityBasis.key, key, body);
  }
});
