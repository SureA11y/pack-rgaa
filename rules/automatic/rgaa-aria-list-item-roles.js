/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-aria-list-item-roles
 * @atomic true
 * @summary The items of a role="list" must have role="listitem"
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to every element other than <ul> and <ol> whose role attribute
 *   makes it a list (first token "list") and that has at least one child
 *   element other than <script> and <template>. Lists hidden by the
 *   default hidden-content policy are not checked. A page with none is
 *   notApplicable.
 * @expectation
 *   Every child element has role="listitem". RGAA 9.3.1 and 9.3.2 accept a
 *   list built with <ul> or <ol> and <li>, or with role="list" and
 *   role="listitem" (step 2). A role="list" whose items are <li> elements
 *   without role="listitem", or other elements, is neither.
 *   Such a list is asked about (cantTell), never failed: 9.3.1 and 9.3.2
 *   judge information "regroupées visuellement sous forme de liste", which
 *   is visual. A list whose children all have role="listitem" passes.
 *   Each finding is filed under one test: a list whose items are numbered
 *   (a numeric list-style-type, a CSS counter, or a text starting with a
 *   number) reads as an ordered list, under 9.3.2 (the `…Ordered` codes);
 *   any other under 9.3.1.
 * @implementation-notes
 * - aria-required-children asks about the same role="list" for WCAG 1.3.1
 *   and no longer carries 9.3.1 and 9.3.2, since most of its findings are
 *   on widgets (tablist, menu, listbox) that the 9.3 technical note says
 *   are not lists.
 * - An <li> outside <ul>, <ol> or <menu> is also a nesting error, which
 *   RGAA judges under 8.2.1; this rule does not report that test.
 * - Only direct children count; a child wrapper with no role around the
 *   items is reported, for a person to judge.
 * - Opt-in (tag `rgaa`): the rule runs only under the rgaa-4.1.2 profile,
 *   the `rgaa` tag or its own id.
 */

const id = 'rgaa-aria-list-item-roles';

// The steps for one code: an ordered list (numbered items) is filed under
// 9.3.2, any other under 9.3.1; <li> items, or other children.
function listReview(kind, li) {
  const ordered = kind === 'ordered';
  const test = ordered ? '9.3.2' : '9.3.1';
  const html = ordered ? '<ol>' : '<ul>';
  return {
    steps: [
      'Find the role="list" element the report names, and look at it on screen.',
      ordered
        ? 'Decide whether its items read as an ordered list: grouped visually one after another and numbered, as the rule found them.'
        : 'Decide whether its items read as an unordered list: grouped visually one after another, with bullets or a clear common layout, and not numbered.',
      li
        ? 'Inspect its children: they are <li> elements, but without role="listitem".'
        : 'Inspect its children: some are neither <li> nor role="listitem".'
    ],
    passWhen: `The content is not presented as a list, so RGAA ${test} does not apply to it; or each item is given role="listitem".`,
    failWhen: li
      ? `The content reads as an ${kind} list, but its <li> items have no role="listitem" under the role="list" container, which fails RGAA ${test}.`
      : `The content reads as an ${kind} list, but some of its items are neither <li> in a ${html} nor role="listitem" in the role="list" container, which fails RGAA ${test}.`
  };
}

const meta = {
  title: 'ARIA lists use role="listitem" for their items',
  description:
    'Checks that the children of an element with role="list" have role="listitem", which RGAA requires of a list built with ARIA.',
  i18n: {
    titleKey: 'ariaListItemRoles_title',
    descriptionKey: 'ariaListItemRoles_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'structure', 'atomic', 'automatic'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'itemsNotListItems',
      when: 'Children of a role="list" container that reads as a list do not have role="listitem".',
      why: "A screen reader user may be told the wrong number of items, or none, so the list's length and grouping can't be relied on, though every item can still be read.",
      i18n: {
        whenKey: 'ariaListItemRoles_severity_itemsNotListItems_when',
        whyKey: 'ariaListItemRoles_severity_itemsNotListItems_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'medium',
  coverage: {},
  reasonCodes: [
    'liWithoutListitemRole',
    'childWithoutListitemRole',
    'liWithoutListitemRoleOrdered',
    'childWithoutListitemRoleOrdered'
  ],
  review: {
    liWithoutListitemRole: listReview('unordered', true),
    childWithoutListitemRole: listReview('unordered', false),
    liWithoutListitemRoleOrdered: listReview('ordered', true),
    childWithoutListitemRoleOrdered: listReview('ordered', false)
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  // The role the attribute resolves to: its first known, non-abstract token,
  // in any case.
  function firstRole(el) {
    return helpers.aria.getExplicitRole(el);
  }

  // Numbered items: a numeric list-style-type on an item shown as a list
  // item, a CSS counter on the items or their ::before, or every item's text
  // starting with a number (1. 2) 3 -).
  const NUMERIC =
    /^(decimal|decimal-leading-zero|(lower|upper)-(roman|alpha|latin|greek)|lower-greek|armenian|georgian|cjk-decimal|hebrew|arabic-indic|devanagari)$/;
  function styleOf(el, pseudo) {
    try {
      const view = dom.ownerDocument(el) && dom.defaultView(dom.ownerDocument(el));
      return view && typeof view.getComputedStyle === 'function'
        ? view.getComputedStyle(el, pseudo || null)
        : null;
    } catch {
      return null;
    }
  }
  function numbered(items) {
    const counted = items.some((c) => {
      const cs = styleOf(c);
      if (!cs) return false;
      if (cs.display === 'list-item' && NUMERIC.test(String(cs.listStyleType || ''))) return true;
      if (cs.counterIncrement && cs.counterIncrement !== 'none') return true;
      const before = styleOf(c, '::before');
      return !!before && /counter\(/.test(String(before.content || ''));
    });
    if (counted) return true;
    return (
      items.length > 1 &&
      items.every((c) => /^\s*\d+\s*[.)\-–]/.test(String(dom.textContent(c) || '')))
    );
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('[role]')
    : helpers.queryAll('[role]');

  const occurrences = [];
  let applicableCount = 0;

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute') || !dom.tagName(el)) continue;
    if (firstRole(el) !== 'list') continue;
    const tag = String(dom.tagName(el)).toLowerCase();
    if (tag === 'ul' || tag === 'ol') continue;

    const items = [...dom.querySelectorAll(el, ':scope > *')].filter((c) => {
      const t = String(dom.tagName(c)).toLowerCase();
      return t !== 'script' && t !== 'template';
    });
    if (!items.length) continue;
    applicableCount += 1;

    const others = items.filter((c) => firstRole(c) !== 'listitem');
    if (!others.length) continue;

    const liOnly = others.every(
      (c) => String(dom.tagName(c)).toLowerCase() === 'li' && !dom.hasAttribute(c, 'role')
    );
    const reasonCode =
      (liOnly ? 'liWithoutListitemRole' : 'childWithoutListitemRole') +
      (numbered(items) ? 'Ordered' : '');

    // The first child that is not an item, by its tag and role attribute,
    // and whether that role is listitem misspelled (list-item, listitme).
    const firstOther = others.find(
      (c) => !(String(dom.tagName(c)).toLowerCase() === 'li' && !dom.hasAttribute(c, 'role'))
    );
    const element = firstOther ? String(dom.tagName(firstOther)).toLowerCase() : '';
    // eslint-disable-next-line safe-dom/no-raw-role -- the attribute as written, quoted in the message
    const roleAttr = firstOther ? dom.getAttribute(firstOther, 'role') : '';
    const rawRole = String(roleAttr || '')
      .replace(/\s+/g, ' ')
      .trim();
    const role = rawRole.length > 40 ? `${rawRole.slice(0, 39)}…` : rawRole;
    const token = rawRole.toLowerCase().split(' ')[0];
    const bare = token.replace(/[^a-z]/g, '');
    let misspelled = false;
    if (bare && token !== 'listitem') {
      if (bare === 'listitem' || bare === 'item' || bare === 'li') misspelled = true;
      else {
        // Optimal string alignment distance to "listitem".
        const b = 'listitem';
        const d = [];
        for (let i = 0; i <= bare.length; i++) d.push([i]);
        for (let j = 1; j <= b.length; j++) d[0][j] = j;
        for (let i = 1; i <= bare.length; i++) {
          for (let j = 1; j <= b.length; j++) {
            const cost = bare[i - 1] === b[j - 1] ? 0 : 1;
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
            if (i > 1 && j > 1 && bare[i - 1] === b[j - 2] && bare[i - 2] === b[j - 1]) {
              d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
            }
          }
        }
        misspelled = d[bare.length][b.length] <= 2;
      }
    }
    const count = others.length;
    const params = liOnly ? {} : { count, element, ...(role ? { role } : {}) };
    const tagText = `<${element}${role ? ` role="${role}"` : ''}>`;

    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: liOnly
          ? 'This role="list" holds <li> elements without role="listitem".'
          : `This role="list" has ${count} child element(s) without role="listitem", the first ${tagText}.`,
        hint: misspelled
          ? `Its child ${tagText} has no WAI-ARIA role: did you mean role="listitem"? Correct the role of each item, or build the list with <ul> or <ol> and <li>.`
          : 'If the content reads as a list, build it with <ul> or <ol> and <li>, or give each item role="listitem".',
        i18n: {
          summaryKey: liOnly
            ? 'ariaListItemRoles_summary_cantTell_li'
            : 'ariaListItemRoles_summary_cantTell_other',
          hintKey: misspelled
            ? 'ariaListItemRoles_hint_cantTell_misspelled'
            : 'ariaListItemRoles_hint_cantTell',
          params
        },
        uncertainty: {
          code: 'judgement-required',
          needed:
            'Whether the content is visually a list (ordered or unordered) whose items need role="listitem".',
          evidence: { itemsWithoutListitemRole: others.length }
        },
        data: {
          details: {
            reasonCode,
            itemsWithoutListitemRole: others.length,
            items: items.length,
            ...(liOnly ? {} : { firstChild: element, ...(role ? { firstChildRole: role } : {}) })
          },
          visibilityFilter: { targetSet: 'dom', accEligible: null, reasons: [] }
        }
      })
    );
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  if (occurrences.length) {
    return {
      ruleId: rule.ruleId,
      outcome: 'cantTell',
      severity: rule.defaultSeverity || 'moderate',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
