/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * @check rgaa-skip-link-present
 * @atomic true
 * @summary A page with navigation before its main content must have a working link to it
 * @standard RGAA 4.1.2 (no WCAG Success Criterion)
 * @applicability
 *   Applies to a run over a whole document. RGAA 12.7.1 step 1 finds the
 *   main content zone through the visible <main> element; the rule takes
 *   the first one, or, failing one, a visible role="main". With neither,
 *   the rule asks a person to locate the zone, unless the page has no link
 *   and no navigation block, which is notApplicable. A run narrowed by
 *   contextSelector or engineOptions.fragment is notApplicable, and so is a
 *   document shown in a frame. While a modal dialog is open the rest of the
 *   page is inert, so only a skip link to the content whose target does not
 *   exist is judged (it fails); without one the rule is notApplicable.
 * @expectation
 *   A same-page link outside the main content zone leads to it: its
 *   fragment resolves to <main>, to an element before it with no navigation
 *   block, link or other focusable element between that element and the
 *   start of the zone, or to an element inside it with nothing focusable
 *   before it in the zone but navigation blocks (a breadcrumb at the top of
 *   <main> is part of the zone, and the link still reaches it). RGAA
 *   12.7.1 accepts a skip link just before the zone or a quick-access link
 *   to it; a main landmark or headings alone do not count. The rule fails:
 *   - when a navigation block (<nav> or role="navigation") comes before
 *     the main zone and no link leads to it; the 12.7 particular case, a
 *     one-page site, turns on the presence of navigation, so with navigation
 *     the link is needed;
 *   - on a skip link whose target does not exist, whether or not the page
 *     has navigation.
 *   A link whose target does not exist fails as a broken skip link only
 *   when its name or fragment says it leads to the content (« contenu »,
 *   content, main, principal…); a broken first link that names something
 *   else (cookie settings, a menu) is no skip link to the content.
 *   It asks instead of failing when no navigation block comes before the
 *   main zone and no link leads to it (a one-page site may not need one),
 *   and on a skip link whose target exists but is hidden, sits before
 *   the zone with links or other focusable elements, but no navigation
 *   block, between the two, or sits inside the zone after links or other
 *   focusable elements outside navigation, and on a link to the content
 *   whose target lies before a navigation block that precedes the zone (a
 *   wrapper around a section menu and <main>). A skip link to a target inside
 *   navigation, after the zone, or with navigation between it and the zone
 *   leads elsewhere (to a menu, a search form, the footer) and does not
 *   count.
 *   A working skip link inside aria-hidden="true" is asked about
 *   (skipLinkAriaHidden): it works with the keyboard, but screen reader
 *   users cannot find it.
 * @implementation-notes
 * - A skip link is recognised as skip-link recognises one: its accessible
 *   name follows a common skip-link wording in one of the shipped locales
 *   (English, French, German, Spanish, Japanese), or it is the page's first
 *   link and comes before the main zone. The wording list is a copy of
 *   skip-link's, since a rule's runInPage cannot import another's code; the
 *   two must change together.
 * - A link that leads to the main zone passes whatever its wording and
 *   position. Whether it is visible, or becomes visible on focus, is the
 *   business of 12.7.2 (skip-link) and is not checked.
 * - Links and navigation blocks are found with the engine's hidden-content
 *   policy: a display:none link cannot be focused and is not counted.
 * - Opt-in (tag `rgaa`): WCAG 2.4.1 accepts a main landmark or headings as
 *   a bypass mechanism (bypass-blocks-present), so the rule runs only under
 *   the rgaa-4.1.2 profile, the `rgaa` tag or its own id.
 */

const id = 'rgaa-skip-link-present';

const meta = {
  title: 'Pages have a skip link to the main content',
  description:
    'Checks that a page with navigation before its main content has a working same-page link to that content.',
  i18n: {
    titleKey: 'skipLinkPresent_title',
    descriptionKey: 'skipLinkPresent_description'
  },
  helpUrl: null,
  tags: ['rgaa', 'keyboard', 'navigation', 'atomic', 'automatic'],
  wcagSc: [],
  normativeMappings: [],
  defaultSeverity: 'moderate',
  severities: [
    {
      severity: 'moderate',
      key: 'noBypass',
      when: 'No working link leads to the main content from before it: none at all, one whose target is missing, hidden or elsewhere, or one hidden from assistive technology; or the main content could not be located.',
      why: 'Keyboard and screen reader users must move through the repeated blocks before the main content to reach it: usable, but with extra effort.',
      i18n: {
        whenKey: 'skipLinkPresent_severity_noBypass_when',
        whyKey: 'skipLinkPresent_severity_noBypass_why'
      }
    }
  ],
  category: 'operable',
  type: 'automatic',
  defaultConfidence: 'high',
  coverage: {},
  reasonCodes: [
    'mainNotFound',
    'skipLinkTargetMissing',
    'skipLinkTargetNotMain',
    'skipLinkTargetHidden',
    'noSkipLink',
    'noNavigationBeforeMain',
    'skipLinkAriaHidden'
  ],
  review: {
    mainNotFound: {
      steps: [
        'Open the page and find its main content: the part that changes from one page of the site to the next.',
        'Look before it for a link such as "Skip to content" or "Aller au contenu", or a quick-access menu, and press Tab from the top of the page to reach it.',
        'Activate the link and check that reading and keyboard focus move to the start of the main content.'
      ],
      passWhen:
        'A link before the main content takes reading and focus to its start, or the site is a single page with no navigation to skip.',
      failWhen:
        'Nothing lets a keyboard user skip to the main content, which fails RGAA 12.7.1; mark the main content with <main> so the link can point to it.'
    },
    skipLinkTargetNotMain: {
      steps: [
        'Find the skip link the report names, and press Tab from the top of the page to reach it.',
        'Activate it with Enter.',
        'Press Tab once more and check where focus goes: the first link or control of the main content, or something before it.'
      ],
      passWhen:
        'Activating the link takes reading and keyboard focus to the start of the main content; what lies between the target and <main> is not part of the repeated blocks.',
      failWhen:
        'The link leads to a place before the main content, so keyboard users still go through other links or controls, which fails RGAA 12.7.1.'
    },
    skipLinkTargetHidden: {
      steps: [
        'Find the skip link the report names, and press Tab from the top of the page to reach it.',
        'Activate it with Enter, then press Tab once more.',
        'Check that focus moves into the main content, and that the element the link points to is shown at that moment.'
      ],
      passWhen:
        'The target is shown when the link is used (for instance a script reveals it) and focus moves to the start of the main content.',
      failWhen:
        'The link points to a hidden element, so activating it does not move to the main content, which fails RGAA 12.7.1.'
    },
    noNavigationBeforeMain: {
      steps: [
        'Open the page and look at what comes before its main content: a header, a menu, a search form.',
        'Press Tab from the top of the page and count the links and controls you go through before reaching the main content.',
        'Check whether the site has other pages with the same header or menu.'
      ],
      passWhen:
        'The site is a single page whose context (no navigation or additional content to skip) makes a quick-access link useless, which the particular case of RGAA 12.7 makes not applicable.',
      failWhen:
        'The site has other pages, or links and controls come before the main content, and no link lets users skip to or reach the main content, which fails RGAA 12.7.1.'
    },
    skipLinkAriaHidden: {
      steps: [
        'Find the skip link the report names: aria-hidden="true" is on it or on a parent.',
        'Press Tab from the top of the page to reach it, activate it, and check that focus moves to the main content.',
        'Listen to the same link with a screen reader, and check whether it is announced.'
      ],
      passWhen: 'The link reaches the main content, and a screen reader announces it.',
      failWhen:
        'The link is hidden from assistive technologies, so screen reader users have no link to skip to the main content, and the link is not functional in the sense of the RGAA glossary « Liens d’évitement ou d’accès rapide », which fails RGAA 12.7.1.'
    }
  }
};

// A document shown in a frame is no web page of its own (RGAA's « page web »).
// While a modal dialog is open (helpers.isModalDialogOpen, as core's
// whole-page rules use it), the rest of the page is inert, so the scan sees
// the dialog, not the page's own zones and links: runInPage then judges only
// skip links whose target does not exist, which no dialog changes.
function applicability(ctx) {
  if (ctx.helpers.isTopLevelDocument && !ctx.helpers.isTopLevelDocument()) return false;
  const { helpers } = ctx;
  return !(helpers.isWholeDocumentScope && !helpers.isWholeDocumentScope());
}

function runInPage(ctx) {
  const dom = ctx.helpers.dom;
  const { document, helpers, rule } = ctx;

  const FOLLOWING = 4; // Node.DOCUMENT_POSITION_FOLLOWING
  const CONTAINED_BY = 16; // Node.DOCUMENT_POSITION_CONTAINED_BY

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/\s+/g, ' ')
      .trim();
  }

  function attr(el, name) {
    try {
      return dom.getAttribute(el, name);
    } catch {
      return null;
    }
  }

  function query(sel) {
    return helpers.queryAllSmart ? helpers.queryAllSmart(sel) : helpers.queryAll(sel);
  }

  function isEligible(el) {
    const r = helpers.isAccTreeEligible ? helpers.isAccTreeEligible(el, ctx) : true;
    return typeof r === 'boolean' ? r : !!(r && r.eligible);
  }

  function precedes(a, b) {
    try {
      return !!(dom.compareDocumentPosition(a, b) & FOLLOWING);
    } catch {
      return false;
    }
  }

  // Skip-link wording in the shipped locales, the same list core's skip-link
  // rule uses (helpers.hasSkipLinkWording, docs/RULE_HELPERS.md).
  const hasSkipWording = (name) => helpers.hasSkipLinkWording(name);
  // Words naming the main content, in the shipped locales, and the usual
  // fragments for it.
  const CONTENT_WORDS = /contenu|content|principal|main|inhalt|contenido|本文|コンテンツ|メイン/i;
  const CONTENT_FRAGMENT = /main|content|contenu|principal|inhalt|contenido/i;

  function linkName(el) {
    const al = norm(attr(el, 'aria-label'));
    if (al) return al;
    const alb = norm(attr(el, 'aria-labelledby'));
    if (alb) {
      const parts = [];
      for (const refId of alb.split(/\s+/)) {
        try {
          const ref = helpers.getElementByIdInTree(el, refId);
          if (ref) parts.push(norm(dom.textContent(ref)));
        } catch {}
      }
      const joined = norm(parts.join(' '));
      if (joined) return joined;
    }
    return norm(dom.textContent(el)) || norm(attr(el, 'title'));
  }

  // The fragment of a link to this same page, or null.
  function sameDocumentFragment(el) {
    const href = String(attr(el, 'href') || '').trim();
    let fragment = null;
    if (href.charAt(0) === '#') {
      fragment = href.slice(1);
    } else if (href.indexOf('#') !== -1) {
      try {
        const url = new URL(href, dom.baseURI(document));
        const here = new URL(document.URL);
        url.hash = '';
        here.hash = '';
        if (url.href === here.href) fragment = href.slice(href.indexOf('#') + 1);
      } catch {}
    }
    if (fragment == null) return null;
    try {
      fragment = decodeURIComponent(fragment);
    } catch {}
    fragment = fragment.trim();
    if (!fragment || fragment.toLowerCase() === 'top') return null;
    return fragment;
  }

  function resolveTarget(el, fragment) {
    const root = dom.get(el, 'getRootNode') ? dom.getRootNode(el) : document;
    let target = null;
    try {
      if (root && typeof dom.get(root, 'getElementById') === 'function')
        target = dom.getElementById(root, fragment);
      // eslint-disable-next-line safe-dom/tree-scoped-ids -- a fragment link's target is looked up in the document (HTML's indicated part of the document)
      if (!target) target = dom.getElementById(document, fragment);
    } catch {}
    if (!target) {
      try {
        target = dom.querySelector(
          document,
          'a[name="' + fragment.replace(/(["\\])/g, '\\$1') + '"]'
        );
      } catch {}
    }
    return target;
  }

  function isNavigation(el) {
    const tag = String(dom.localName(el) || dom.tagName(el) || '').toLowerCase();
    const role = helpers.aria.getExplicitRole(el);
    if (role) return role === 'navigation';
    return tag === 'nav';
  }

  function isFocusable(el) {
    const tag = String(dom.localName(el) || dom.tagName(el) || '').toLowerCase();
    const tabindex = attr(el, 'tabindex');
    if (tabindex != null && /^\s*-/.test(tabindex)) return false;
    if (tabindex != null && /^\s*\d/.test(tabindex)) return true;
    if (tag === 'a' || tag === 'area') return dom.hasAttribute(el, 'href');
    if (tag === 'input') return String(attr(el, 'type') || '').toLowerCase() !== 'hidden';
    if (['button', 'select', 'textarea', 'iframe', 'summary'].includes(tag)) return true;
    const ce = attr(el, 'contenteditable');
    return ce != null && ce.toLowerCase() !== 'false';
  }

  // What lies between `from` and `to`: a navigation block, and focusable
  // elements outside navigation blocks (a navigation block's own links are
  // counted as the block).
  function scan(from, to, stopAtTo, found) {
    const walker = dom.createTreeWalker(document, document, 1);
    walker.currentNode = from;
    let count = 0;
    let nav = null;
    for (let n = walker.nextNode(); n && n !== to; n = walker.nextNode()) {
      if (++count > 5000) {
        found.navigation = true;
        found.focusable = true;
        break;
      }
      if (stopAtTo && dom.contains(n, to)) continue;
      if (nav && dom.contains(nav, n)) continue;
      if (!isEligible(n)) continue;
      if (isNavigation(n)) {
        found.navigation = true;
        nav = n;
      } else if (isFocusable(n)) found.focusable = true;
    }
    return found;
  }

  // What keyboard navigation passes between `target` and the start of the
  // main content: null when `target` is after `main`. For a target inside
  // `main` (`inside`), what lies between the start of `main` and the target.
  function between(target, main) {
    const found = { navigation: false, focusable: false, inside: false };
    if (target === main) return found;
    try {
      found.inside = dom.contains(main, target);
    } catch {}
    if (found.inside) return scan(main, target, true, found);
    let pos = 0;
    try {
      pos = dom.compareDocumentPosition(target, main);
    } catch {}
    if (!(pos & FOLLOWING) && !(pos & CONTAINED_BY)) return null;
    return scan(target, main, true, found);
  }

  const mains = query('main').filter(isEligible);
  const main = mains.length
    ? mains[0]
    : query('[role~="main" i]').filter(
        (el) => helpers.aria.getExplicitRole(el) === 'main' && isEligible(el)
      )[0] || null;
  const navigations = query('nav, [role~="navigation" i]').filter(isNavigation);
  const links = query('a[href]');

  // Optimal string alignment distance: a transposition counts as one edit.
  function distance(a, b) {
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
  }

  // The id the link likely means: the <main> element's, when it has one;
  // else an id of the page close to the fragment (case aside, or within
  // two edits, one for a short id). Returns { id, isMain } or null.
  function meantTarget(href) {
    const mainId = main ? String(attr(main, 'id') || '') : '';
    if (mainId) return { id: mainId, isMain: true };
    const fragment = href.replace(/^[^#]*#/, '');
    if (!fragment) return null;
    let best = '';
    let bestDistance = Infinity;
    for (const n of query('[id]')) {
      const candidate = String(attr(n, 'id') || '');
      if (!candidate) continue;
      const d =
        candidate.toLowerCase() === fragment.toLowerCase() ? 0 : distance(candidate, fragment);
      const limit = fragment.length > 5 ? 2 : fragment.length > 2 ? 1 : 0;
      if (d < bestDistance && d <= limit) {
        best = candidate;
        bestDistance = d;
      }
    }
    return best ? { id: best, isMain: false } : null;
  }

  function targetMissing(el, href) {
    const meant = meantTarget(href);
    return helpers.reportOccurrence(el, {
      summary: `This skip link points to "${href}", which does not exist in the page.`,
      hint: meant
        ? `Did you mean "#${meant.id}"? ${meant.isMain ? 'It is the id of the <main> element.' : 'An element of the page has that id.'} Point the skip link at it, exactly as written, case included.`
        : 'Point the skip link at the id of the <main> element, or add that id.',
      i18n: {
        summaryKey: 'skipLinkPresent_summary_fail_targetMissing',
        hintKey: meant
          ? 'skipLinkPresent_hint_fail_targetMissing_suggest'
          : 'skipLinkPresent_hint_fail_targetMissing',
        params: meant ? { href, suggestion: meant.id, isMain: meant.isMain } : { href }
      },
      data: {
        details: {
          reasonCode: 'skipLinkTargetMissing',
          href,
          ...(meant ? { suggestion: meant.id } : {})
        }
      }
    });
  }

  // A cookie banner or menu open as a modal dialog makes the page inert, but
  // a skip link to the content whose target is nowhere in the page is broken
  // whatever is open: lcl.fr, behind its cookie dialog.
  if (helpers.isModalDialogOpen && helpers.isModalDialogOpen()) {
    const broken = [];
    for (const el of links) {
      if (main && dom.contains(main, el)) continue;
      const fragment = sameDocumentFragment(el);
      if (fragment == null || resolveTarget(el, fragment)) continue;
      const name = linkName(el);
      const first = !!main && el === links[0] && precedes(el, main);
      if (!first && !hasSkipWording(name)) continue;
      if (!CONTENT_WORDS.test(name) && !CONTENT_FRAGMENT.test(fragment)) continue;
      broken.push(targetMissing(el, String(attr(el, 'href') || '').trim()));
    }
    if (!broken.length) {
      return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
    }
    return {
      ruleId: rule.ruleId,
      ...helpers.resolveTieredOutcome(broken, [], rule.defaultSeverity || 'moderate')
    };
  }

  if (!main) {
    // Without <main> the zone cannot be located; a person finds it. A page
    // with no link and no navigation has nothing to skip.
    if (!links.length && !navigations.length) {
      return { ruleId: rule.ruleId, outcome: 'notApplicable', severity: 'minor', occurrences: [] };
    }
    const target = dom.body(document) || dom.documentElement(document);
    return {
      ruleId: rule.ruleId,
      ...helpers.resolveTieredOutcome(
        [],
        [
          helpers.reportOccurrence(target, {
            summary:
              'The page has no <main> element, so the main content zone and a link to it could not be found.',
            hint: 'Mark the main content with a <main> element, and add a link before it, such as "Skip to content", whose href is the id of that element.',
            i18n: {
              summaryKey: 'skipLinkPresent_summary_cantTell_noMain',
              hintKey: 'skipLinkPresent_hint_cantTell_noMain',
              params: {}
            },
            uncertainty: {
              code: 'judgement-required',
              needed:
                'Where the main content zone is, and whether a link lets a person skip to it.',
              evidence: { reasonCode: 'mainNotFound' }
            },
            data: {
              details: { reasonCode: 'mainNotFound' },
              visibilityFilter: { targetSet: 'dom', accEligible: null, reasons: [] }
            }
          })
        ],
        rule.defaultSeverity || 'moderate'
      )
    };
  }

  function insideAriaHidden(el) {
    for (let a = el; a && dom.nodeType(a) === 1; a = dom.parentElement(a)) {
      if (
        String(attr(a, 'aria-hidden') || '')
          .trim()
          .toLowerCase() === 'true'
      )
        return true;
    }
    return false;
  }

  const navBefore = navigations.filter(
    (n) => !dom.contains(main, n) && !dom.contains(n, main) && precedes(n, main)
  );

  const positional = links.length && precedes(links[0], main) ? links[0] : null;

  const fails = [];
  const questions = [];
  let reached = false;

  for (const el of links) {
    // A link inside the main content does not lead to it.
    if (dom.contains(main, el)) continue;
    const fragment = sameDocumentFragment(el);
    if (fragment == null) continue;
    const target = resolveTarget(el, fragment);
    const usable = !!target && isEligible(target);
    const path = target ? between(target, main) : null;
    // Inside the zone, a navigation block before the target (a breadcrumb)
    // is still main content: the link reaches the zone.
    if (usable && path && (path.inside || !path.navigation) && !path.focusable) {
      // Hidden from assistive technologies, it still works with the
      // keyboard: whether that is enough is for a person.
      if (insideAriaHidden(el)) {
        const href = String(attr(el, 'href') || '').trim();
        questions.push(
          helpers.reportOccurrence(el, {
            summary: `This skip link points to "${href}" but is hidden from assistive technologies by aria-hidden="true".`,
            hint: 'Remove aria-hidden from the skip link and its ancestors, so that every user can find it.',
            i18n: {
              summaryKey: 'skipLinkPresent_summary_cantTell_ariaHidden',
              hintKey: 'skipLinkPresent_hint_cantTell_ariaHidden',
              params: { href }
            },
            uncertainty: {
              code: 'judgement-required',
              needed:
                'Whether a skip link hidden from assistive technologies lets a person skip to the main content.',
              evidence: { reasonCode: 'skipLinkAriaHidden', href }
            },
            data: { details: { reasonCode: 'skipLinkAriaHidden', href } }
          })
        );
        break;
      }
      reached = true;
      break;
    }
    const name = linkName(el);
    if (el !== positional && !hasSkipWording(name)) continue;
    const href = String(attr(el, 'href') || '').trim();
    // The link says it leads to the content, by its name or its fragment.
    const aboutContent = CONTENT_WORDS.test(name) || CONTENT_FRAGMENT.test(fragment);

    if (!target) {
      // A broken first link that names something else (cookie settings, a
      // menu) is no skip link to the content: 12.7.1 is about that zone.
      if (!aboutContent) continue;
      fails.push(targetMissing(el, href));
      continue;
    }

    // A target inside navigation, after the main content, or with
    // navigation between it and the main content is another quick-access
    // link, not one to the main content.
    const inNavigation = (() => {
      for (let p = target; p && dom.nodeType(p) === 1; p = dom.parentElement(p)) {
        if (isNavigation(p)) return true;
      }
      return false;
    })();
    // A link to the content whose target lies before a section menu at the
    // top of the zone may still reach it: a person judges.
    if (
      !usable ||
      (path && (path.inside || !path.navigation) && !inNavigation) ||
      (path && aboutContent && !inNavigation)
    ) {
      const reasonCode = usable ? 'skipLinkTargetNotMain' : 'skipLinkTargetHidden';
      questions.push(
        helpers.reportOccurrence(el, {
          summary: usable
            ? `This skip link points to "${href}", which is not the start of the main content: links or other focusable elements lie between them.`
            : `This skip link points to "${href}", which is hidden.`,
          hint: 'Check that activating the link moves reading and keyboard focus to the start of the main content. Pointing it at the <main> element does this.',
          i18n: {
            summaryKey: usable
              ? 'skipLinkPresent_summary_cantTell_targetNotMain'
              : 'skipLinkPresent_summary_cantTell_targetHidden',
            hintKey: 'skipLinkPresent_hint_cantTell_target',
            params: { href }
          },
          uncertainty: {
            code: 'judgement-required',
            needed: 'Whether this link lets a person skip to the main content.',
            evidence: { reasonCode, href }
          },
          data: { details: { reasonCode, href } }
        })
      );
    }
  }

  if (reached) {
    return { ruleId: rule.ruleId, outcome: 'pass', severity: 'minor', occurrences: [] };
  }

  if (!fails.length && !questions.length) {
    const eligInfo = helpers.getEligibilityInfo
      ? helpers.getEligibilityInfo(main, ctx, { targetSet: 'acc' })
      : null;
    const visibilityFilter = eligInfo || { targetSet: 'acc', accEligible: null, reasons: [] };
    if (navBefore.length) {
      fails.push(
        helpers.reportOccurrence(main, {
          summary:
            'Navigation comes before the main content, and no link on the page leads to the main content.',
          hint: 'Add a link at the start of the page, such as "Skip to content", whose href is the id of the <main> element.',
          i18n: {
            summaryKey: 'skipLinkPresent_summary_fail_noLink',
            hintKey: 'skipLinkPresent_hint_fail_noLink',
            params: {}
          },
          data: {
            details: { reasonCode: 'noSkipLink', navigationCount: navBefore.length },
            visibilityFilter
          }
        })
      );
    } else {
      questions.push(
        helpers.reportOccurrence(main, {
          summary:
            'No link on the page leads to the main content, and no navigation block comes before it.',
          hint: 'A skip link to the main content is needed unless the site is a single page that has no use for one. Check the content before <main>, and add a link to it if that content repeats or can be skipped.',
          i18n: {
            summaryKey: 'skipLinkPresent_summary_cantTell_noNavigation',
            hintKey: 'skipLinkPresent_hint_cantTell_noNavigation',
            params: {}
          },
          uncertainty: {
            code: 'judgement-required',
            needed: 'Whether the page belongs to a one-page site that has no use for a skip link.',
            evidence: { reasonCode: 'noNavigationBeforeMain' }
          },
          data: { details: { reasonCode: 'noNavigationBeforeMain' }, visibilityFilter }
        })
      );
    }
  }

  return {
    ruleId: rule.ruleId,
    ...helpers.resolveTieredOutcome(fails, questions, rule.defaultSeverity || 'moderate')
  };
}

module.exports = { id, meta, runInPage, applicability };
