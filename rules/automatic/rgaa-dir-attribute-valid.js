/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-dir-attribute-valid
 * @atomic true
 * @summary A dir attribute must be ltr or rtl
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to elements carrying a dir attribute. An element with dir="auto"
 *   applies only when its text (content, or the value of a text field)
 *   contains a strong character of the direction opposite to the one it
 *   inherits: RGAA 8.10.2 step 1 covers only the passages of 8.10.1, text
 *   that reads in the reverse direction of the document. A page with no
 *   applicable element is notApplicable.
 * @expectation
 *   The value is ltr or rtl, in any case (RGAA 8.10.2: « La valeur de
 *   l'attribut dir est conforme (rtl ou ltr) »). Surrounding spaces are not
 *   ignored: HTML matches the keyword exactly, apart from case, so a
 *   browser ignores dir=" rtl ". dir="auto", which HTML allows, fails with
 *   its own reasonCode on reverse-direction text, since RGAA names only
 *   those two values. The relevance condition of the same test fails a
 *   dir that changes the direction on text whose letters all read in the
 *   old one (directionNotRelevant): dir="rtl" on French text. Other
 *   questions of relevance are left to a person.
 * @implementation-notes
 * - The inherited direction comes from the nearest ancestor whose dir is
 *   ltr or rtl, or, for an ancestor with dir="auto", from the first strong
 *   character of its text; with neither it is ltr. Right-to-left strong
 *   characters are those of the Hebrew, Arabic, Syriac, Thaana, NKo and
 *   related blocks; any other letter is a left-to-right strong character.
 * - Opt-in (tag `rgaa`): WCAG does not restrict the dir values, so the rule
 *   runs only under the rgaa-4.1.2 profile, the `rgaa` tag or its own id.
 */

const id = 'rgaa-dir-attribute-valid';

const meta = {
  title: 'dir attributes are ltr or rtl',
  description:
    'Checks that every dir attribute is ltr or rtl, the two values RGAA accepts, and fails one that turns text the wrong way.',
  i18n: {
    titleKey: 'dirAttributeValid_title',
    descriptionKey: 'dirAttributeValid_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'language', 'atomic', 'automatic'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'minor',
  category: 'understandable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {},
  reasonCodes: ['invalidDir', 'autoDir', 'directionNotRelevant'],
  severities: [
    {
      severity: 'minor',
      key: 'directionMarkup',
      when: 'A dir value other than ltr or rtl, dir="auto" on reverse-direction text, or a dir that changes the direction of text written in the other one.',
      why: 'Browsers still lay out the letters of each word in their own direction, so the text stays readable, though punctuation and the order of words around it may show in the wrong place.',
      i18n: {
        whenKey: 'dirAttributeValid_severity_directionMarkup_when',
        whyKey: 'dirAttributeValid_severity_directionMarkup_why'
      }
    }
  ]
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const nodes = helpers.queryAllSmart ? helpers.queryAllSmart('[dir]') : helpers.queryAll('[dir]');

  const occurrences = [];
  let applicableCount = 0;

  const RTL_CHAR =
    /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;
  const LETTER = /\p{L}/u;

  // 'rtl', 'ltr' or '' for the first strong character of `text`.
  function firstStrong(text) {
    for (const ch of String(text || '')) {
      if (RTL_CHAR.test(ch)) return 'rtl';
      if (LETTER.test(ch)) return 'ltr';
    }
    return '';
  }

  function hasStrong(text, dir) {
    for (const ch of String(text || '')) {
      const rtl = RTL_CHAR.test(ch);
      if (dir === 'rtl' ? rtl : !rtl && LETTER.test(ch)) return true;
    }
    return false;
  }

  function ownText(el) {
    const tag = String(dom.tagName(el) || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') {
      return String(el.value || dom.getAttribute(el, 'value') || '');
    }
    return String(dom.textContent(el) || '');
  }

  // The element's text, without that of descendants with their own dir,
  // scripts or styles.
  function textOutsideOwnDir(el) {
    const tag = String(dom.tagName(el) || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return ownText(el);
    const parts = [];
    const visit = (node) => {
      for (const n of [...(dom.childNodes(node) || [])]) {
        const type = dom.nodeType(n);
        if (type === 3) parts.push(String(dom.nodeValue(n) || ''));
        else if (type === 1) {
          const t = String(dom.tagName(n) || '').toLowerCase();
          if (['head', 'script', 'style', 'template', 'noscript'].includes(t)) continue;
          if (dom.hasAttribute(n, 'dir')) continue;
          visit(n);
        }
      }
    };
    visit(el);
    return parts.join(' ');
  }

  function inheritedDir(el) {
    for (let p = dom.parentElement(el); p; p = dom.parentElement(p)) {
      if (!dom.get(p, 'hasAttribute') || !dom.hasAttribute(p, 'dir')) continue;
      const v = String(dom.getAttribute(p, 'dir')).toLowerCase();
      if (v === 'ltr' || v === 'rtl') return v;
      if (v === 'auto') return firstStrong(ownText(p)) || 'ltr';
    }
    return 'ltr';
  }

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    const raw = String(dom.getAttribute(el, 'dir'));
    const value = raw.toLowerCase();

    const isAuto = value === 'auto';
    if (isAuto) {
      const opposite = inheritedDir(el) === 'rtl' ? 'ltr' : 'rtl';
      if (!hasStrong(ownText(el), opposite)) continue;
    }

    applicableCount += 1;
    if (value === 'ltr' || value === 'rtl') {
      // A dir that changes the direction, on text with letters of the old
      // direction only, is not relevant (8.10.2): dir="rtl" on French text.
      if (value === inheritedDir(el)) continue;
      const text = textOutsideOwnDir(el);
      const old = value === 'rtl' ? 'ltr' : 'rtl';
      if (!hasStrong(text, old) || hasStrong(text, value)) continue;
      occurrences.push(
        helpers.reportOccurrence(el, {
          summary: `This element has dir="${raw}", but its text reads ${value === 'rtl' ? 'left to right' : 'right to left'}.`,
          hint: 'Remove the dir attribute, or set it to the direction the text reads in.',
          i18n: {
            summaryKey: `dirAttributeValid_summary_fail_irrelevant_${value}`,
            hintKey: 'dirAttributeValid_hint_fail_irrelevant',
            params: { value: raw }
          },
          data: {
            details: { reasonCode: 'directionNotRelevant', value: raw },
            visibilityFilter: { targetSet: 'dom', accEligible: null, reasons: [] }
          }
        })
      );
      continue;
    }
    // Optimal string alignment distance: a transposition counts as one edit.
    const distance = (a, b) => {
      const d = [];
      for (let i = 0; i <= a.length; i++) d.push([i]);
      for (let j = 1; j <= b.length; j++) d[0][j] = j;
      for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
          if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
            d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
          }
        }
      }
      return d[a.length][b.length];
    };
    // The value meant, for a misspelled one: rlt, right, left-to-right.
    const bare = isAuto
      ? ''
      : String(raw)
          .toLowerCase()
          .replace(/[^a-z]/g, '');
    let meant = '';
    if (/^(right(toleft)?|droite)$/.test(bare)) meant = 'rtl';
    else if (/^(left(toright)?|gauche)$/.test(bare)) meant = 'ltr';
    else if (bare) {
      const toRtl = distance(bare, 'rtl');
      const toLtr = distance(bare, 'ltr');
      if (toRtl <= 1 && toRtl < toLtr) meant = 'rtl';
      else if (toLtr <= 1 && toLtr < toRtl) meant = 'ltr';
    }
    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: isAuto
          ? 'This element uses dir="auto"; RGAA accepts only ltr or rtl.'
          : `This element has dir="${raw}", which is neither ltr nor rtl.`,
        hint: meant
          ? `Did you mean dir="${meant}"? Set dir to ltr (left to right) or rtl (right to left), whichever the text reads in.`
          : 'Set dir to ltr (left to right) or rtl (right to left), whichever the text reads in.',
        i18n: {
          summaryKey: isAuto
            ? 'dirAttributeValid_summary_fail_auto'
            : 'dirAttributeValid_summary_fail_invalid',
          hintKey: meant ? 'dirAttributeValid_hint_fail_suggest' : 'dirAttributeValid_hint_fail',
          params: meant ? { value: raw, suggestion: meant } : { value: raw }
        },
        data: {
          details: {
            reasonCode: isAuto ? 'autoDir' : 'invalidDir',
            value: raw,
            ...(meant ? { suggestion: meant } : {})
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
      outcome: 'fail',
      severity: rule.defaultSeverity || 'minor',
      occurrences
    };
  }
  return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
}

module.exports = { id, meta, runInPage };
