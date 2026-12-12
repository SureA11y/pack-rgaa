/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-modal-tab-order
 * @atomic true
 * @summary While a modal dialog is open, focus should stay inside it
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to each dialog shown as modal by aria-modal="true" (an element
 *   with role dialog or alertdialog, or a <dialog>), rendered, and not one
 *   core takes as an open modal dialog (helpers.getOpenModalDialogs: opened
 *   with showModal(), or, with engineOptions.assumeModal under jsdom, an
 *   open <dialog aria-modal="true">), which makes the rest of the page
 *   inert. A page with none is notApplicable.
 * @expectation
 *   The 12.8.1 methodology names this case: « l'ordre de tabulation dans
 *   une fenêtre modale ne doit considérer que les éléments … au sein de
 *   cette fenêtre ». aria-modal="true" tells assistive technologies that
 *   the rest of the page is out of reach, but does not stop the Tab key:
 *   elements outside the dialog that can take focus (not disabled, no
 *   tabindex="-1", not inert, not hidden) are reachable unless a script
 *   keeps focus inside the dialog, which only a person can check. The
 *   dialog is asked about (cantTell), naming how many such elements there
 *   are.
 * @implementation-notes
 * - Manual (cantTell): a script may trap focus, which the markup does not
 *   show.
 * - aria-hidden="true" on the rest of the page does not take it out of the
 *   tab order, so it does not count; inert and the hidden attribute do, and
 *   so does an open modal dialog: what is behind one takes no focus
 *   (helpers.isModalInert), as core's getFocusableInfo says, so the rule
 *   counts what core counts.
 * - Opt-in (tag `rgaa`).
 */

const id = 'rgaa-modal-tab-order';

const meta = {
  title: 'Focus stays inside an open modal dialog',
  description:
    'Flags each open dialog marked aria-modal="true" while elements outside it can still take focus, for a person to check that focus stays inside it.',
  i18n: {
    titleKey: 'modalTabOrder_title',
    descriptionKey: 'modalTabOrder_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'keyboard', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'behindModal',
      when: 'While the modal dialog is open, keyboard focus reaches elements outside it.',
      why: "Focus moves to elements under the dialog, so a sighted keyboard user can't see where it is and loses their place.",
      i18n: {
        whenKey: 'modalTabOrder_severity_behindModal_when',
        whyKey: 'modalTabOrder_severity_behindModal_why'
      }
    }
  ],
  category: 'operable',
  type: 'manual',
  defaultConfidence: 'high',
  coverage: {},
  reasonCodes: ['focusableOutsideModal'],
  review: {
    focusableOutsideModal: {
      steps: [
        'Open the dialog the report names, as a visitor would.',
        'Press Tab repeatedly until you have gone past its last element, watching where the focus goes.',
        'Press Shift+Tab repeatedly in the same way, going back past its first element.'
      ],
      passWhen: 'The focus stays inside the dialog while it is open.',
      failWhen:
        'The focus reaches elements outside the dialog while it is open, which fails RGAA 12.8.1.'
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  const trim = (v) => String(v == null ? '' : v).trim();
  const tagOf = (el) => String(dom.localName(el) || dom.tagName(el) || '').toLowerCase();

  function layout() {
    const html = dom.documentElement(document);
    try {
      return !!(html && (dom.getClientRects(html) || []).length);
    } catch {
      return false;
    }
  }
  const hasLayout = layout();

  function rendered(el) {
    if (!hasLayout) return true;
    try {
      return (dom.getClientRects(el) || []).length > 0;
    } catch {
      return true;
    }
  }

  // A dialog core takes as an open modal one, which the browser keeps focus
  // in by itself.
  const modals =
    typeof helpers.getOpenModalDialogs === 'function' ? helpers.getOpenModalDialogs() : null;
  function shownModally(el) {
    if (modals) return modals.includes(el);
    try {
      return dom.matches(el, ':modal');
    } catch {
      return false;
    }
  }

  // Behind an open modal dialog, which makes it inert, by core's view.
  const modalInert = (el) => typeof helpers.isModalInert === 'function' && helpers.isModalInert(el);

  // Inert, hidden, disabled or behind a modal dialog: out of the tab order.
  function outOfTabOrder(el) {
    if (modalInert(el)) return true;
    for (let a = el; a && dom.nodeType(a) === 1; a = dom.parentElement(a)) {
      if (dom.hasAttribute(a, 'inert') || dom.hasAttribute(a, 'hidden')) return true;
    }
    try {
      if (dom.matches(el, ':disabled')) return true;
    } catch {}
    return !rendered(el);
  }

  const FOCUSABLE =
    'a[href], area[href], button, input:not([type="hidden" i]), select, textarea, iframe, [tabindex], [contenteditable]:not([contenteditable="false" i]), summary';

  // Every element of the document, not only those the scan keeps: while a
  // modal is open, the scan sees the dialog alone.
  const all = [...dom.querySelectorAll(document, '[aria-modal]')];
  const dialogs = all.filter((el) => {
    if (trim(dom.getAttribute(el, 'aria-modal')).toLowerCase() !== 'true') return false;
    const role = helpers.aria.getExplicitRole(el);
    if (!(role === 'dialog' || role === 'alertdialog' || tagOf(el) === 'dialog')) return false;
    if (tagOf(el) === 'dialog' && !dom.hasAttribute(el, 'open')) return false;
    return !shownModally(el) && !outOfTabOrder(el);
  });

  // A short name for an element outside the dialog: its accessible name,
  // else its text, cut at 60 characters.
  function nameOf(el) {
    let v = '';
    try {
      const info = helpers.getAccessibleNameInfo ? helpers.getAccessibleNameInfo(el, ctx) : null;
      v = info && info.value ? info.value : '';
    } catch {}
    if (!v) v = dom.textContent(el) || '';
    v = String(v).replace(/\s+/g, ' ').trim();
    return v.length > 60 ? `${v.slice(0, 59)}…` : v;
  }

  const occurrences = [];
  for (const dialog of dialogs) {
    const outside = [...dom.querySelectorAll(document, FOCUSABLE)].filter((el) => {
      if (dom.contains(dialog, el)) return false;
      if (trim(dom.getAttribute(el, 'tabindex')) === '-1') return false;
      return !outOfTabOrder(el);
    });
    if (!outside.length) continue;
    const count = outside.length;
    // The first of them, named, so the reviewer knows where to look.
    const first = outside[0];
    const element = tagOf(first);
    const name = nameOf(first);
    const which = name ? 'Named' : 'Element';
    const tail = name
      ? `; the first is the <${element}> "${name}"`
      : `; the first is an unnamed <${element}>`;
    occurrences.push(
      helpers.reportOccurrence(dialog, {
        summary: `This dialog is marked aria-modal="true", but ${count} element(s) outside it can still take focus with the Tab key${tail}.`,
        hint: 'Check that focus stays inside the dialog while it is open, for instance by making the rest of the page inert or by opening a <dialog> with showModal() (RGAA 12.8.1).',
        i18n: {
          summaryKey: `modalTabOrder_summary_cantTell_first${which}`,
          hintKey: 'modalTabOrder_hint_cantTell',
          params: { count, element, name }
        },
        uncertainty: {
          code: 'judgement-required',
          needed: 'Whether a script keeps focus inside the dialog while it is open.'
        },
        data: {
          details: {
            reasonCode: 'focusableOutsideModal',
            count,
            firstOutside: { element, name }
          },
          visibilityFilter: { targetSet: 'dom', accEligible: null, reasons: [] }
        }
      })
    );
  }

  if (!occurrences.length) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  return {
    ruleId: rule.ruleId,
    outcome: 'cantTell',
    severity: rule.defaultSeverity || 'moderate',
    occurrences
  };
}

module.exports = { id, meta, runInPage };
