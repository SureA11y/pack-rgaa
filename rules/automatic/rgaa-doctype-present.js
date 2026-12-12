/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-doctype-present
 * @atomic true
 * @summary The document must declare a doctype before <html>
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to a run over a whole document. A run narrowed by
 *   contextSelector, or by engineOptions.fragment, is notApplicable: a
 *   subtree has no doctype of its own.
 * @expectation
 *   The document has a doctype (RGAA 8.1.1). A doctype written after
 *   <html> is dropped by the HTML parser, so without the page's source it
 *   reads as missing here. With the `page.source` probe (the start of the
 *   response body, see rgaa-doctype-position), a doctype the source shows after
 *   <html> is present and passes: its place is 8.1.3's question, which
 *   rgaa-doctype-position fails.
 * @implementation-notes
 * - Whether a declared doctype is valid (RGAA 8.1.2) is rgaa-doctype-valid's
 *   question, so any declared doctype passes here.
 * - Opt-in (tag `rgaa`): WCAG does not require a doctype, so the rule runs
 *   only under the rgaa-4.1.2 profile, the `rgaa` tag or its own id.
 */

const id = 'rgaa-doctype-present';

const meta = {
  title: 'Page declares a doctype',
  description: 'Checks that the document has a doctype, written before the <html> element.',
  i18n: {
    titleKey: 'doctypePresent_title',
    descriptionKey: 'doctypePresent_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'structure', 'atomic', 'automatic'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'moderate',
  category: 'robust',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {},
  reasonCodes: ['missingDoctype'],
  severities: [
    {
      severity: 'moderate',
      key: 'quirksMode',
      when: 'The page declares no doctype.',
      why: 'Browsers then display the page in quirks mode, where layout and text sizes can differ from what the author tested, which may break zooming or reflow for people who rely on them.',
      i18n: {
        whenKey: 'doctypePresent_severity_quirksMode_when',
        whyKey: 'doctypePresent_severity_quirksMode_why'
      }
    }
  ]
};

// A document shown in a frame is no web page of its own (RGAA's « page web »).
function applicability(ctx) {
  if (ctx.helpers.isTopLevelDocument && !ctx.helpers.isTopLevelDocument()) return false;
  return ctx.helpers.isWholeDocumentScope ? ctx.helpers.isWholeDocumentScope() : true;
}

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  if (dom.doctype(document)) {
    return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
  }

  // The source as the server sent it, when the caller gives its start: a
  // doctype the parser dropped for coming after <html> is still present.
  const probes =
    ctx.inputs && ctx.inputs.probes && typeof ctx.inputs.probes === 'object'
      ? ctx.inputs.probes
      : null;
  const source =
    probes && probes['page.source'] && typeof probes['page.source'] === 'object'
      ? probes['page.source']
      : null;
  function pageUrl(u) {
    try {
      const url = new URL(String(u), dom.baseURI(document));
      url.hash = '';
      return url.href;
    } catch {
      return String(u || '');
    }
  }
  if (
    source &&
    typeof source.start === 'string' &&
    (!source.url || pageUrl(source.url) === pageUrl(document.URL))
  ) {
    const text = source.start
      .replace(/^\uFEFF/, '')
      .replace(/<!--[\s\S]*?(-->|$)/g, (m) => ' '.repeat(m.length));
    if (/<!doctype[\s>]/i.test(text)) {
      return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
    }
  }

  // A doctype is not an element, so the finding is reported on <html>.
  const occurrence = helpers.reportOccurrence(dom.documentElement(document), {
    selector: 'html',
    html: '<!DOCTYPE>(missing)',
    summary: 'The page has no doctype.',
    hint: 'Start the page with <!DOCTYPE html>, before the <html> element.',
    i18n: {
      summaryKey: 'doctypePresent_summary_fail_missing',
      hintKey: 'doctypePresent_hint_fail',
      params: {}
    },
    data: {
      details: { reasonCode: 'missingDoctype', doctype: '' },
      visibilityFilter: { targetSet: 'dom', accEligible: null, reasons: [] }
    }
  });

  return {
    ruleId: rule.ruleId,
    outcome: 'fail',
    severity: rule.defaultSeverity || 'moderate',
    occurrences: [occurrence]
  };
}

module.exports = { id, meta, runInPage, applicability };
