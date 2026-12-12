/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-radio-group-present
 * @atomic true
 * @summary Radio buttons sharing a name should be grouped
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to sets of two or more <input type="radio"> with the same name
 *   in the same form (or outside any form). A page with none is
 *   notApplicable. When every set is grouped, the rule passes; under a
 *   scoped scan it reports notApplicable instead, since a set can reach
 *   past the scanned part of the page (ENGINE_OPTIONS.md, "What a scoped
 *   result means").
 * @expectation
 *   Every radio button of the set sits in one <fieldset>, role="group" or
 *   role="radiogroup" element, one of the ways RGAA 11.5.1 accepts. That
 *   element need not be the closest group around each radio: an outer
 *   fieldset holding every radio of the set groups them even when inner
 *   groups split them. A set that is not is flagged: 11.5.1 applies "si
 *   nécessaire", so a person decides whether this set needs grouping.
 * @implementation-notes
 * - Manual (cantTell): a lone yes/no pair with a clear label can be fine.
 * - Custom role="radio" widgets are left out; aria-required-parent reports
 *   one with no radiogroup.
 * - One occurrence per set, reported on its first radio button.
 * - Opt-in (tag `rgaa`).
 */

const id = 'rgaa-radio-group-present';

const meta = {
  title: 'Radio buttons sharing a name are grouped',
  description:
    'Flags a set of radio buttons with the same name that is not inside one fieldset, role="group" or role="radiogroup", for a person to decide whether it needs grouping.',
  i18n: {
    titleKey: 'radioGroupPresent_title',
    descriptionKey: 'radioGroupPresent_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'forms', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'groupUnnamed',
      when: 'Radio buttons that answer one question are not grouped, and only their layout shows the question.',
      why: 'A screen reader user hears the options without the question they answer, and has to find it in the text around them.',
      i18n: {
        whenKey: 'radioGroupPresent_severity_groupUnnamed_when',
        whyKey: 'radioGroupPresent_severity_groupUnnamed_why'
      }
    }
  ],
  category: 'understandable',
  type: 'manual',
  defaultConfidence: 'medium',
  coverage: {},
  reasonCodes: ['radiosNotGrouped'],
  review: {
    radiosNotGrouped: {
      steps: [
        'Find the radio buttons the report names, which share one name.',
        'Read their labels and decide whether each one is understood on its own, or only with the question they answer.',
        'If they need the question, check that a <fieldset> with a <legend>, or an element with role="group" or role="radiogroup", holds them all.'
      ],
      passWhen: 'Each radio button’s label is clear on its own, so the set needs no grouping.',
      failWhen:
        'The radio buttons answer one question that only their layout shows, and nothing groups them, which fails RGAA 11.5.1.'
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  // A role selector matches the token anywhere in the fallback list, so an
  // element found by role is a group only when that is its role.
  const GROUP = 'fieldset, [role~="group" i], [role~="radiogroup" i]';

  // The resolved explicit role: the first token of the role fallback list
  // that names a known role, lower-cased, or '' when none does.
  function explicitRole(el) {
    try {
      return el && helpers.aria && typeof helpers.aria.getExplicitRole === 'function'
        ? helpers.aria.getExplicitRole(el)
        : '';
    } catch {
      return '';
    }
  }

  function isGroup(el) {
    if (String(dom.localName(el) || '').toLowerCase() === 'fieldset') return true;
    const role = explicitRole(el);
    return role === 'group' || role === 'radiogroup';
  }

  const radios = helpers.queryAllSmart
    ? helpers.queryAllSmart('input[type="radio" i][name]')
    : helpers.queryAll('input[type="radio" i][name]');

  // Sets keyed by form owner and name, in document order.
  const sets = new Map();
  const formKeys = new Map();
  for (const radio of radios) {
    if (!radio || !dom.get(radio, 'getAttribute')) continue;
    const name = String(dom.getAttribute(radio, 'name'));
    if (!name) continue;
    const form = radio.form || null;
    if (!formKeys.has(form)) formKeys.set(form, formKeys.size);
    const key = `${formKeys.get(form)}|${name}`;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(radio);
  }

  // True when some grouping ancestor of the first radio contains every radio
  // of the set.
  function hasCommonGroup(set) {
    const parentGroup = (el) =>
      dom.parentElement(el) ? dom.closest(dom.parentElement(el), GROUP) : null;
    for (let g = parentGroup(set[0]); g; g = parentGroup(g)) {
      if (isGroup(g) && set.every((r) => dom.contains(g, r))) return true;
    }
    return false;
  }

  // The fields' labels for a message: the first four accessible names (or,
  // for an ARIA radio, its text), each cut at 30 characters, joined with
  // " | ", or '' when none has a name.
  function labelsText(set) {
    const names = set
      .map((el) => {
        let v = '';
        try {
          const info = helpers.getAccessibleNameInfo
            ? helpers.getAccessibleNameInfo(el, ctx)
            : null;
          v = String((info && info.value) || '');
        } catch {}
        if (!v.trim() && String(dom.localName(el)).toLowerCase() !== 'input') {
          v = String(dom.textContent(el) || '');
        }
        return v.replace(/\s+/g, ' ').trim();
      })
      .filter(Boolean);
    const shown = names.slice(0, 4).map((t) => (t.length > 30 ? `${t.slice(0, 29)}…` : t));
    return shown.join(' | ') + (names.length > 4 ? ' | …' : '');
  }

  const occurrences = [];
  let applicableCount = 0;

  for (const set of sets.values()) {
    if (set.length < 2) continue;
    applicableCount += 1;
    if (hasCommonGroup(set)) continue;

    const name = String(dom.getAttribute(set[0], 'name'));
    // Quote the labels: whether they say what they answer is the question.
    const labels = labelsText(set);
    occurrences.push(
      helpers.reportOccurrence(set[0], {
        summary: `The ${set.length} radio buttons named "${name}" are not grouped in one fieldset or group.${labels ? ` Their labels: "${labels}".` : ''}`,
        hint: 'If the buttons answer a question their own labels don\'t state, put them in a <fieldset> with a <legend>, or in an element with role="radiogroup" and a name, so the question is announced with them. A set whose labels already say what they answer, such as a lone yes/no pair, may need no group (RGAA 11.5.1).',
        i18n: {
          summaryKey: labels
            ? 'radioGroupPresent_summary_cantTell_labels'
            : 'radioGroupPresent_summary_cantTell',
          hintKey: 'radioGroupPresent_hint_cantTell',
          params: labels
            ? { count: String(set.length), name, labels }
            : { count: String(set.length), name }
        },
        data: {
          details: {
            reasonCode: 'radiosNotGrouped',
            name,
            count: set.length,
            ...(labels ? { labels } : {})
          },
          visibilityFilter: { targetSet: 'dom', accEligible: null, reasons: [] }
        }
      })
    );
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  if (!occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: helpers.isWholeDocumentScope() ? 'pass' : 'notApplicable',
      severity: 'minor',
      occurrences: []
    };
  }
  return {
    ruleId: rule.ruleId,
    outcome: 'cantTell',
    severity: rule.defaultSeverity || 'moderate',
    occurrences
  };
}

module.exports = { id, meta, runInPage };
