/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-object-image-role-img
 * @atomic true
 * @summary An image object must have role="img" and a text alternative, or an adjacent link to an alternative
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to <object> elements whose type attribute starts with image/
 *   (RGAA 1.1.6 covers "balise <object> avec l'attribut type="image/…""
 *   only; an <object> with another type, or none, is out of scope). An
 *   <object> with aria-hidden="true", on itself or an ancestor, or with
 *   role="none"/"presentation", is left out: it is marked decorative, which
 *   1.2.3 covers. One that is the only content of a link or a button is
 *   left out: its alternative is the control's name, which the glossary «
 *   Image porteuse d'information » (notes 1 and 2) sends to Links (6.1),
 *   Forms (11.9) or Scripts (7.1). Content hidden with CSS or the hidden
 *   attribute is left out too. A page with none is notApplicable.
 * @expectation
 *   RGAA 1.1.6 passes when one of these holds:
 *   - the <object> has a text alternative (aria-labelledby, aria-label or
 *     title) and role="img";
 *   - it is immediately followed by a link or button that gives access to
 *     an alternative content;
 *   - a mechanism lets the user replace it with an alternative content.
 *   Passes: role="img" and a text alternative.
 *   Fails: no text alternative, no fallback content between <object> and
 *   </object>, and no link or button right after it, when the object has
 *   role="img" or certainly carries information (a captioned image, or one
 *   that takes focus). Without either, it is asked about
 *   (noAlternativeMayBeDecorative): it may be decorative, and then it fails
 *   1.2.3 instead.
 *   Asks (cantTell):
 *   - a text alternative without role="img". The test's first condition
 *     and step 3 of its methodology ask for both, so the
 *     alternative alone does not meet it: an informative image passes only
 *     through a link or button right after it or a replacement mechanism,
 *     and a decorative one fails 1.2.3, as it keeps an alternative;
 *   - no text alternative, but a link or button right after the <object>
 *     (does it lead to an alternative content?);
 *   - no text alternative, but fallback content inside the <object>, which
 *     RGAA does not list as a text alternative for 1.1.6.
 * @implementation-notes
 * - "Immediately followed" is read in the markup: the next sibling, skipping
 *   white space and comments, is a link (a[href], role="link") or a button
 *   (button, input of type button/submit/reset/image, role="button"), or
 *   starts with one (a <p> whose first content is the link).
 * - The replacement mechanism cannot be detected. It is rare and page-level;
 *   a page that offers one should record it and ignore these failures.
 * - aria-labelledby counts when it resolves to text.
 * - Opt-in (tag `rgaa`): object-text-alternative-present covers WCAG 1.1.1
 *   for every <object>; this rule follows RGAA's scope and conditions, and
 *   runs only under the rgaa-4.1.2 profile, the `rgaa` tag or its own id.
 */

const id = 'rgaa-object-image-role-img';

const meta = {
  title: 'Image objects have role="img" and a text alternative',
  description:
    'Checks that each <object type="image/…"> has role="img" and a text alternative (aria-labelledby, aria-label or title), or is followed by a link or button to an alternative content.',
  i18n: {
    titleKey: 'objectImageRoleImg_title',
    descriptionKey: 'objectImageRoleImg_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'images', 'object', 'atomic', 'automatic'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'serious',
  severities: [
    {
      severity: 'serious',
      key: 'noTextAlternative',
      when: 'An image <object> that may carry information has no text alternative with role="img": none at all, one without role="img", only content between <object> and </object>, or only a link or button after it that may not lead to an alternative.',
      why: 'Assistive technology may render no text for what the image shows, so a screen reader user loses its content unless nearby text says the same.',
      i18n: {
        whenKey: 'objectImageRoleImg_severity_noTextAlternative_when',
        whyKey: 'objectImageRoleImg_severity_noTextAlternative_why'
      }
    }
  ],
  category: 'perceivable',
  type: 'automatic',
  defaultConfidence: 'medium',
  coverage: {},
  // The reason codes the rule gives, so definePack can check that `review`
  // names only these.
  reasonCodes: [
    'alternativeWithoutRoleImg',
    'adjacentLinkOrButton',
    'fallbackOnly',
    'noAlternative',
    'noAlternativeMayBeDecorative'
  ],
  // How a person answers each question the rule asks, per reason code: a few
  // steps from the element the finding names, then what they see if it
  // passes and if it fails. In English; reports show it as "How to check".
  review: {
    alternativeWithoutRoleImg: {
      steps: [
        'Find the <object> image the report names: it has a text alternative (aria-labelledby, aria-label or title) but no role="img".',
        'Look at the image with the text around it, and decide whether it carries information or only decorates.',
        'If it carries information, look right after it, in the code and on screen, for a link or button that leads to an alternative content, and on the page for a mechanism that replaces the image with an alternative content.'
      ],
      passWhen:
        'The image carries information and a link or button right after it, or a mechanism on the page, gives access to an alternative content.',
      failWhen:
        'The image carries information and its alternative comes without role="img", with no adjacent link or button and no replacement mechanism, which fails RGAA 1.1.6; or it only decorates but keeps an alternative and has no aria-hidden="true", which fails RGAA 1.2.3.'
    },
    adjacentLinkOrButton: {
      steps: [
        'Find the <object> image the report names, and the link or button right after it in the code; check that it also sits next to it on screen.',
        'Decide whether the image carries information or only decorates.',
        'If it carries information, activate the link or button and compare what it gives access to with what the image shows.'
      ],
      passWhen:
        'The image carries information, and the link or button sits next to it on screen and leads to an alternative content that gives the same information.',
      failWhen:
        'The image carries information, the link or button is not next to it on screen or does not lead to an alternative content, and no mechanism replaces the image, which fails RGAA 1.1.6; or it only decorates and has no aria-hidden="true", which fails RGAA 1.2.3.'
    },
    fallbackOnly: {
      steps: [
        'Find the <object> the report names; its only alternative is the content between <object> and </object>.',
        'Decide whether the image carries information or only decorates.',
        'If it carries information, look on the page for a mechanism that replaces the image with an alternative content.'
      ],
      passWhen:
        'The image carries information and a mechanism on the page replaces it with an alternative content.',
      failWhen:
        'The image carries information and has only content between its tags, which RGAA 1.1.6 does not count as an alternative for an <object> image, so it fails RGAA 1.1.6; or it only decorates and has content between its tags and no aria-hidden="true", which fails RGAA 1.2.3.'
    },
    noAlternativeMayBeDecorative: {
      steps: [
        'Find the <object> image the report names: it has no role, name, content or adjacent link.',
        'Look at what it shows on screen, with the text around it.',
        'Decide whether it carries information, or only decorates.'
      ],
      passWhen:
        'The image carries information and a mechanism on the page lets the user replace it with an alternative content, which RGAA 1.1.6 accepts.',
      failWhen:
        'The image carries information and nothing gives an alternative to it, which fails RGAA 1.1.6; or it is decorative but not hidden with aria-hidden="true", which fails RGAA 1.2.3.'
    }
  }
};

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { helpers, rule } = ctx;

  const trim = (v) =>
    String(v == null ? '' : v)
      .replace(/\s+/g, ' ')
      .trim();
  const attr = (el, name) => {
    try {
      return dom.getAttribute(el, name);
    } catch {
      return null;
    }
  };
  const tagOf = (el) => String(dom.localName(el) || dom.tagName(el) || '').toLowerCase();
  const firstRole = (el) => trim(attr(el, 'role')).toLowerCase().split(' ')[0];
  const parentOf = (el) =>
    helpers.composedParent ? helpers.composedParent(el) : dom.parentElement(el) || null;

  function insideAriaHidden(el) {
    for (let n = el; n && dom.nodeType(n) === 1; n = parentOf(n)) {
      if (trim(attr(n, 'aria-hidden')).toLowerCase() === 'true') return true;
    }
    return false;
  }

  function textAlternative(el) {
    if (helpers.getAriaNameInfo) {
      try {
        const info = helpers.getAriaNameInfo(el, ctx);
        if (info && info.present && trim(info.value)) return info.mechanism;
      } catch {}
    } else if (trim(attr(el, 'aria-label'))) {
      return 'aria-label';
    }
    return trim(attr(el, 'title')) ? 'title' : '';
  }

  const NATIVE_LINK_OR_BUTTON =
    'a[href], button, input[type="button" i], input[type="submit" i], input[type="reset" i], input[type="image" i]';

  // A role attribute is a fallback list read in any case: an element is a
  // link or a button by role when that is its first known role, so
  // role="tab link" is a tab.
  function isLinkOrButton(node) {
    if (dom.matches(node, NATIVE_LINK_OR_BUTTON)) return true;
    const role =
      helpers.aria && typeof helpers.aria.getExplicitRole === 'function'
        ? helpers.aria.getExplicitRole(node)
        : '';
    return role === 'link' || role === 'button';
  }

  function isBlank(n) {
    return !!n && ((dom.nodeType(n) === 3 && !trim(dom.nodeValue(n))) || dom.nodeType(n) === 8);
  }

  function followingLinkOrButton(el) {
    let node = dom.nextSibling(el);
    while (isBlank(node)) node = dom.nextSibling(node);
    while (node && dom.nodeType(node) === 1) {
      try {
        if (isLinkOrButton(node)) return node;
      } catch {
        return null;
      }
      let child = dom.firstChild(node);
      while (isBlank(child)) child = dom.nextSibling(child);
      node = child;
    }
    return null;
  }

  function hasFallback(el) {
    if (trim(dom.textContent(el))) return true;
    return [...dom.querySelectorAll(el, ':scope > *')].some((c) => tagOf(c) !== 'param');
  }

  const nodes = helpers.queryAllSmart
    ? helpers.queryAllSmart('object[type]')
    : helpers.queryAll('object[type]');

  const fails = [];
  const cantTells = [];
  let applicableCount = 0;

  const VF = { targetSet: 'dom', accEligible: null, reasons: [] };

  // Certainly informative: an image with a caption, or one that takes
  // focus. Anything else may be decorative, and then 1.2 applies instead.
  function certainlyInformative(el) {
    if (/^\d+$/.test(String(dom.getAttribute(el, 'tabindex') || '').trim())) return true;
    const figure = dom.closest(el, 'figure');
    if (
      figure &&
      [...dom.querySelectorAll(figure, ':scope > figcaption')].some((c) =>
        String(dom.textContent(c) || '').trim()
      )
    ) {
      return true;
    }
    return false;
  }

  // The only content of a link or a button: its alternative is the
  // control's name, which the glossary « Image porteuse d'information »
  // (notes 1 and 2) sends to Links (6.1), Forms (11.9) or Scripts (7.1).
  function onlyContentOfControl(el) {
    const tagName = (n) => String(dom.localName(n) || '').toLowerCase();
    let control = null;
    for (let a = dom.parentElement(el); a && !control; a = dom.parentElement(a)) {
      const r = helpers.aria.getExplicitRole(a);
      if (r === 'link' || r === 'button') control = a;
      else if (
        !r &&
        ((tagName(a) === 'a' && dom.hasAttribute(a, 'href')) || tagName(a) === 'button')
      ) {
        control = a;
      }
    }
    if (!control) return false;
    if (String(dom.textContent(control) || '').trim()) return false;
    return ![...dom.querySelectorAll(control, 'img, svg, canvas, object, embed')].some(
      (n) => n !== el && !dom.contains(el, n)
    );
  }

  for (const el of nodes) {
    if (!el || !dom.get(el, 'getAttribute')) continue;
    const type = trim(attr(el, 'type')).toLowerCase();
    if (!type.startsWith('image/')) continue;
    if (insideAriaHidden(el)) continue;
    if (onlyContentOfControl(el)) continue;
    const role = firstRole(el);
    if (role === 'none' || role === 'presentation') continue;
    applicableCount += 1;

    const source = textAlternative(el);
    const isRoleImg = role === 'img';
    if (source && isRoleImg) continue;

    if (source) {
      cantTells.push(
        helpers.reportOccurrence(el, {
          summary: `This image object has a text alternative (${source}) but no role="img".`,
          hint: 'RGAA 1.1.6 asks for a text alternative and role="img". Add role="img", or check that the alternative is rendered by assistive technologies.',
          i18n: {
            summaryKey: 'objectImageRoleImg_summary_cantTell_noRole',
            hintKey: 'objectImageRoleImg_hint_cantTell_noRole',
            params: { source }
          },
          data: {
            details: { reasonCode: 'alternativeWithoutRoleImg', source, type },
            visibilityFilter: VF
          }
        })
      );
      continue;
    }

    const adjacent = followingLinkOrButton(el);
    if (adjacent) {
      cantTells.push(
        helpers.reportOccurrence(el, {
          summary: 'This image object has no text alternative but is followed by a link or button.',
          hint: 'Check that the link or button gives access to an alternative content. If not, give the object role="img" and an aria-label or aria-labelledby.',
          i18n: {
            summaryKey: 'objectImageRoleImg_summary_cantTell_adjacent',
            hintKey: 'objectImageRoleImg_hint_cantTell_adjacent'
          },
          data: { details: { reasonCode: 'adjacentLinkOrButton', type }, visibilityFilter: VF }
        })
      );
      continue;
    }

    if (hasFallback(el)) {
      cantTells.push(
        helpers.reportOccurrence(el, {
          summary:
            'This image object has no text alternative, only content between <object> and </object>.',
          hint: 'RGAA 1.1.6 does not count that content as a text alternative. Give the object role="img" and an aria-label or aria-labelledby, or follow it with a link or button to an alternative content.',
          i18n: {
            summaryKey: 'objectImageRoleImg_summary_cantTell_fallback',
            hintKey: 'objectImageRoleImg_hint_cantTell_fallback'
          },
          data: { details: { reasonCode: 'fallbackOnly', type }, visibilityFilter: VF }
        })
      );
      continue;
    }

    if (!isRoleImg && !certainlyInformative(el)) {
      cantTells.push(
        helpers.reportOccurrence(el, {
          summary:
            'This image object has no text alternative. If it carries information, it fails 1.1.6; if it is decorative, it needs aria-hidden="true" (1.2.3).',
          hint: 'If the image carries information, give the <object> role="img" and an aria-label or aria-labelledby, or follow it with a link or button to an alternative content; if it is decorative, add aria-hidden="true".',
          i18n: {
            summaryKey: 'objectImageRoleImg_summary_cantTell_mayBeDecorative',
            hintKey: 'objectImageRoleImg_hint_cantTell_mayBeDecorative'
          },
          uncertainty: {
            code: 'judgement-required',
            needed: 'Whether the image carries information or is decorative.'
          },
          data: {
            details: { reasonCode: 'noAlternativeMayBeDecorative', type },
            visibilityFilter: VF
          }
        })
      );
      continue;
    }

    fails.push(
      helpers.reportOccurrence(el, {
        summary:
          'This image object has no text alternative and no link or button to an alternative content after it.',
        hint: 'Give the object role="img" and an aria-label or aria-labelledby, or follow it with a link or button to an alternative content.',
        i18n: {
          summaryKey: 'objectImageRoleImg_summary_fail',
          hintKey: 'objectImageRoleImg_hint_fail'
        },
        data: {
          details: { reasonCode: 'noAlternative', type, roleImg: isRoleImg },
          visibilityFilter: VF
        }
      })
    );
  }

  if (applicableCount === 0) {
    return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
  }
  const tiered = helpers.resolveTieredOutcome(fails, cantTells, rule.defaultSeverity || 'serious');
  return { ruleId: rule.ruleId, ...tiered };
}

module.exports = { id, meta, runInPage };
