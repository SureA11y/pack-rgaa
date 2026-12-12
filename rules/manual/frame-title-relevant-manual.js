/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-frame-title-relevant
 * @atomic true
 * @summary A person checks that each frame's title says what the frame contains
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to every <iframe> and <frame> in the scan scope whose title
 *   attribute is not empty or blank, and that is not hidden from assistive
 *   technologies by aria-hidden="true", on itself or on an ancestor (RGAA
 *   glossary "Titre de cadre", note 2, makes 2.2 not applicable to it).
 *   Frames hidden by the default hidden-content policy are not checked. A
 *   frame with no title, or an empty one, has no « titre de cadre »:
 *   rgaa-frame-title-attribute-present fails it under 2.1.1. A page with no
 *   applicable frame is notApplicable.
 * @expectation
 *   Each such frame is flagged, quoting its title and its address, for a
 *   person to check RGAA 2.2.1: the content of the title attribute is
 *   relevant, that is, it says what the frame contains. The glossary accepts
 *   a generic mention for a frame used only for technical purposes, such as
 *   title="contenus techniques Facebook".
 * @implementation-notes
 * - Manual (cantTell): the engine cannot judge relevance.
 * - One occurrence per frame. identical-iframes-same-purpose, a WCAG rule,
 *   compares frames by accessible name, which may come from aria-label, so
 *   it is not linked to 2.2.1.
 * - Opt-in (tag `rgaa`).
 */

const id = 'rgaa-frame-title-relevant';

const meta = {
  title: 'Frame titles are relevant',
  description:
    'Flags each <iframe> and <frame> with a title for a person to check that the title says what the frame contains.',
  i18n: {
    titleKey: 'frameTitleRelevant_title',
    descriptionKey: 'frameTitleRelevant_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'iframe', 'atomic', 'manual'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'titleNotRelevant',
      when: "The frame's title does not say what the frame contains.",
      why: 'Screen reader users reach the frame without knowing what it holds, and must enter it and read its content to find out.',
      i18n: {
        whenKey: 'frameTitleRelevant_severity_titleNotRelevant_when',
        whyKey: 'frameTitleRelevant_severity_titleNotRelevant_why'
      }
    }
  ],
  category: 'robust',
  type: 'manual',
  defaultConfidence: 'high',
  coverage: {},
  reasonCodes: ['frameTitleRelevance'],
  review: {
    frameTitleRelevance: {
      steps: [
        'Find the frame the report names, and read its title in the report.',
        'Look at what the frame shows on screen; if nothing shows, open the address the report gives.',
        'Decide whether the title says what the frame contains. A frame used only for technical purposes may have a generic title.'
      ],
      passWhen:
        'The title says what the frame contains, such as the name of the map or the video it shows.',
      failWhen: 'The title does not say what the frame contains, which fails RGAA 2.2.1.'
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('iframe[title], frame[title]')
    : helpers.queryAll('iframe[title], frame[title]');

  // aria-hidden="true" on the frame or on an ancestor, across shadow roots.
  function isAriaHidden(el) {
    for (
      let n = el;
      n;
      n = helpers.composedParent ? helpers.composedParent(n) : dom.parentNode(n)
    ) {
      if (!dom.get(n, 'getAttribute')) continue;
      const v = dom.getAttribute(n, 'aria-hidden');
      if (v != null && String(v).trim().toLowerCase() === 'true') return true;
    }
    return false;
  }

  const occurrences = [];

  for (const el of nodes) {
    if (!el || !dom.tagName(el)) continue;
    if (isAriaHidden(el)) continue;
    const full = String(dom.getAttribute(el, 'title') || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!full) continue;
    // Quoted cut to 80 characters, as the pack's other rules quote text.
    const title = full.length <= 80 ? full : full.slice(0, 77) + '...';

    const element = String(dom.tagName(el)).toLowerCase();
    const src = String(dom.getAttribute(el, 'src') || '').trim();
    // The host the frame comes from, when its src names one, to help judge
    // whether the title says what it shows.
    const hostMatch = /^(?:https?:)?\/\/([^/?#:]+)/i.exec(src);
    const host = hostMatch ? hostMatch[1].toLowerCase() : '';
    occurrences.push(
      helpers.reportOccurrence(el, {
        summary: host
          ? `This <${element}> from ${host} has the title "${title}".`
          : `This <${element}> has the title "${title}".`,
        hint: 'Check that the title says what the frame contains, for example the name of the map or video it shows. A frame used only for technical purposes may have a generic title.',
        i18n: {
          summaryKey: host
            ? 'frameTitleRelevant_summary_cantTell_host'
            : 'frameTitleRelevant_summary_cantTell',
          hintKey: 'frameTitleRelevant_hint_cantTell',
          params: host ? { element, title, host } : { element, title }
        },
        uncertainty: {
          code: 'judgement-required',
          needed: 'Whether the title says what the frame contains.',
          evidence: { reasonCode: 'frameTitleRelevance', title, src }
        },
        data: {
          details: { reasonCode: 'frameTitleRelevance', element, title, src },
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
