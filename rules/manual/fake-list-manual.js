/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-fake-list
 * @atomic true
 * @summary Text laid out as a list should use list markup
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to text outside any list that looks like one: two or more lines
 *   of one element, split by <br>, or two or more consecutive sibling
 *   paragraphs, each starting with the same bullet character (•, -, *, …)
 *   or with consecutive numbers ("1.", "2." or "1)", "2)"). A page with
 *   none is notApplicable.
 * @expectation
 *   Such text is flagged for a person to decide whether it is a list, which
 *   RGAA 9.3.1 (bullets) and 9.3.2 (numbers) want marked up with <ul>/<ol>
 *   and <li>, or role="list" and role="listitem".
 * @implementation-notes
 * - Manual (cantTell): a run of lines starting with a dash can be dialogue.
 * - Text inside <ul>, <ol>, role="list", <pre>, <code> or <textarea> is
 *   skipped. A <div> counts as a paragraph only when it holds no block
 *   elements.
 * - One occurrence per run, reported on the element holding the lines or on
 *   the first paragraph of the run.
 * - Opt-in (tag `rgaa`).
 */

const id = 'rgaa-fake-list';

const meta = {
  title: 'Text laid out as a list uses list markup',
  description:
    'Flags consecutive lines or paragraphs that start with bullets or consecutive numbers but are not marked up as a list, for a person to decide whether they are one.',
  i18n: {
    titleKey: 'fakeList_title',
    descriptionKey: 'fakeList_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'structure', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'listNotMarked',
      when: 'Text that is a list, ordered or not, is marked up as lines or paragraphs.',
      why: "Screen reader users hear the items as lines of text, not as a list, so they are not told how many there are and can't move from item to item, though each can still be read.",
      i18n: {
        whenKey: 'fakeList_severity_listNotMarked_when',
        whyKey: 'fakeList_severity_listNotMarked_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'manual',
  defaultConfidence: 'low',
  coverage: {},
  reasonCodes: ['unorderedListAsText', 'orderedListAsText'],
  review: {
    unorderedListAsText: {
      steps: [
        'Find the text the report names: lines or paragraphs starting with the same bullet character.',
        'Read it and decide whether it is a list of items or something else, such as lines of dialogue.',
        'Inspect it: the items are lines or paragraphs, not a <ul> with <li> or role="list" with role="listitem".'
      ],
      passWhen: 'The text is not a list (dialogue, a poem, a single statement split over lines).',
      failWhen:
        'The text is a list of items marked up as lines or paragraphs, which fails RGAA 9.3.1.'
    },
    orderedListAsText: {
      steps: [
        'Find the text the report names: lines or paragraphs numbered 1, 2, 3.',
        'Read it and decide whether it is a list whose order matters, such as steps, or something else.',
        'Inspect it: the items are lines or paragraphs, not an <ol> with <li> or role="list" with role="listitem".'
      ],
      passWhen:
        'The text is not a list, or its numbers are part of something else (dates, references).',
      failWhen:
        'The text is an ordered list marked up as lines or paragraphs, which fails RGAA 9.3.2.'
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const BULLETS = '•·‣◦▪▫■□●○◆◇►▸▶–—-*+✓✔→';
  const SKIP = 'ul, ol, pre, code, textarea, script, style, template';
  const BLOCKS = 'p, div, ul, ol, dl, table, h1, h2, h3, h4, h5, h6, section, article, blockquote';
  const MIN_ITEMS = 2;

  function collapse(v) {
    return String(v == null ? '' : v)
      .replace(/\s+/g, ' ')
      .trim();
  }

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

  // Inside a list or preformatted content. A role selector matches the token
  // anywhere in the fallback list, so an ancestor found by role counts only
  // when list is its role.
  function isSkipped(el) {
    if (dom.closest(el, SKIP)) return true;
    const listAbove = (n) => (n ? dom.closest(n, '[role~="list" i]') : null);
    for (let cur = listAbove(el); cur; cur = listAbove(dom.parentElement(cur))) {
      if (explicitRole(cur) === 'list') return true;
    }
    return false;
  }

  // The marker a line starts with: { kind, key, n }, or null.
  function markerOf(line) {
    const first = line.charAt(0);
    if (first && BULLETS.includes(first) && /^.\s+\S/u.test(line)) {
      return { kind: 'unordered', key: first };
    }
    const m = line.match(/^(\d{1,3})([.)])\s+\S/);
    if (m) return { kind: 'ordered', key: m[2], n: Number(m[1]) };
    return null;
  }

  // Whether every line starts with the same kind of marker, numbers counting up by one.
  function listKind(lines) {
    if (lines.length < MIN_ITEMS) return null;
    const markers = lines.map(markerOf);
    if (markers.some((m) => !m)) return null;
    const [first] = markers;
    for (let i = 1; i < markers.length; i += 1) {
      const m = markers[i];
      if (m.kind !== first.kind || m.key !== first.key) return null;
      if (m.kind === 'ordered' && m.n !== first.n + i) return null;
    }
    return first.kind;
  }

  function linesOf(el) {
    const lines = [''];
    for (const node of [...dom.childNodes(el)]) {
      if (dom.nodeType(node) === 1 && String(dom.tagName(node)).toLowerCase() === 'br')
        lines.push('');
      else lines[lines.length - 1] += ' ' + (dom.textContent(node) || '');
    }
    return lines.map(collapse).filter(Boolean);
  }

  function isParagraph(el) {
    const tag = String(dom.tagName(el)).toLowerCase();
    if (tag === 'p') return true;
    return tag === 'div' && !dom.querySelector(el, BLOCKS);
  }

  const found = [];
  const reported = new Set();

  // firstLine: the text of the first line, marker included.
  function report(el, kind, items, firstLine) {
    reported.add(el);
    const ordered = kind === 'ordered';
    // The marker and the first item's text, for the summary.
    const m = ordered ? /^(\d{1,3}[.)])\s+(.*)$/.exec(firstLine) : /^(.)\s+(.*)$/u.exec(firstLine);
    const marker = m ? m[1] : '';
    const rest = m ? m[2] : '';
    const first = rest.length > 40 ? `${rest.slice(0, 39)}…` : rest;
    const named = !!(marker && first);
    found.push({
      el,
      occurrence: helpers.reportOccurrence(el, {
        summary: named
          ? ordered
            ? `These ${items} lines start with consecutive numbers, from "${marker}", but are not marked up as a list; the first reads "${first}".`
            : `These ${items} lines start with the same bullet, "${marker}", but are not marked up as a list; the first reads "${first}".`
          : ordered
            ? `These ${items} lines start with consecutive numbers but are not marked up as a list.`
            : `These ${items} lines start with the same bullet but are not marked up as a list.`,
        hint: ordered
          ? 'If this is a list, use <ol> and <li> (or role="list" and role="listitem"), and let the list number the items.'
          : 'If this is a list, use <ul> and <li> (or role="list" and role="listitem"), and style the bullets with CSS.',
        i18n: {
          summaryKey:
            (ordered
              ? 'fakeList_summary_cantTell_ordered'
              : 'fakeList_summary_cantTell_unordered') + (named ? '_marker' : ''),
          hintKey: ordered ? 'fakeList_hint_cantTell_ordered' : 'fakeList_hint_cantTell_unordered',
          params: named ? { items: String(items), marker, first } : { items: String(items) }
        },
        data: {
          details: {
            reasonCode: ordered ? 'orderedListAsText' : 'unorderedListAsText',
            items,
            ...(named ? { marker, first } : {})
          },
          visibilityFilter: { targetSet: 'dom', accEligible: null, reasons: [] }
        }
      })
    });
  }

  const candidates = helpers.queryAllSmart
    ? helpers.queryAllSmart('p, div, td, th, dd, li, blockquote')
    : helpers.queryAll('p, div, td, th, dd, li, blockquote');

  // Lines split by <br> inside one element.
  for (const el of candidates) {
    if (!el || !dom.get(el, 'querySelector') || isSkipped(el)) continue;
    if (
      ![...dom.querySelectorAll(el, ':scope > *')].some(
        (c) => String(dom.tagName(c)).toLowerCase() === 'br'
      )
    )
      continue;
    const lines = linesOf(el);
    const kind = listKind(lines);
    if (kind) report(el, kind, lines.length, lines[0]);
  }

  // Runs of consecutive sibling paragraphs.
  const seen = new Set();
  for (const el of candidates) {
    if (!el || seen.has(el) || !isParagraph(el) || isSkipped(el)) continue;
    const run = [el];
    let next = dom.nextElementSibling(el);
    while (next && isParagraph(next)) {
      run.push(next);
      next = dom.nextElementSibling(next);
    }
    run.forEach((p) => seen.add(p));
    // Within a run, keep the longest stretch that reads as one list. Every
    // start of a list is a list, so one walk along the run finds it.
    const markers = run.map((p) => markerOf(collapse(dom.textContent(p))));
    let start = 0;
    while (start < run.length) {
      const first = markers[start];
      let end = start;
      if (first && !reported.has(run[start])) {
        end += 1;
        while (
          end < run.length &&
          !reported.has(run[end]) &&
          markers[end] &&
          markers[end].kind === first.kind &&
          markers[end].key === first.key &&
          (first.kind !== 'ordered' || markers[end].n === first.n + (end - start))
        ) {
          end += 1;
        }
      }
      if (end - start >= MIN_ITEMS) {
        report(run[start], first.kind, end - start, collapse(dom.textContent(run[start])));
        start = end;
      } else {
        start += 1;
      }
    }
  }

  // Both passes report in document order; merge them.
  const occurrences = found
    .sort((a, b) => (dom.compareDocumentPosition(a.el, b.el) & 2 ? 1 : -1))
    .map((f) => f.occurrence);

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
