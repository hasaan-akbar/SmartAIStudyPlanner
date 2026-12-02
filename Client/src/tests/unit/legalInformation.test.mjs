import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LEGAL_DOCUMENTS,
  LEGAL_DOC_KEYS,
  filterLegalSections,
  resolveLegalDocumentFromLocation,
} from '../../app/constants/legal.js';

test('LEGAL_DOCUMENTS defines Privacy Policy and Terms of Service structures without claiming legal approval', () => {
  const privacy = LEGAL_DOCUMENTS[LEGAL_DOC_KEYS.PRIVACY];
  const terms = LEGAL_DOCUMENTS[LEGAL_DOC_KEYS.TERMS];

  assert.equal(privacy.isApproved, false);
  assert.equal(terms.isApproved, false);
  assert.equal(privacy.sections.length, 6);
  assert.equal(privacy.sections[1].subsections.length, 2);
  assert.equal(terms.sections.length, 6);

  // Confirm raw bracket placeholders like [Month DD, YYYY] are not rendered
  for (const doc of [privacy, terms]) {
    assert.equal(/\[[^\]]+\]/.test(doc.lastUpdatedLabel), false);
    assert.equal(/\[[^\]]+\]/.test(doc.pendingNotice), false);
    for (const sec of doc.sections) {
      assert.equal(/\[[^\]]+\]/.test(sec.requiredContentSummary), false);
    }
  }
});

test('resolveLegalDocumentFromLocation switches cleanly across hashes, subsection anchors, and query params', () => {
  assert.equal(resolveLegalDocumentFromLocation({ hash: '#privacy' }), LEGAL_DOC_KEYS.PRIVACY);
  assert.equal(resolveLegalDocumentFromLocation({ hash: '#priv-2-1' }), LEGAL_DOC_KEYS.PRIVACY);
  assert.equal(resolveLegalDocumentFromLocation({ hash: '#terms' }), LEGAL_DOC_KEYS.TERMS);
  assert.equal(resolveLegalDocumentFromLocation({ hash: '#terms-4' }), LEGAL_DOC_KEYS.TERMS);
  assert.equal(resolveLegalDocumentFromLocation({ search: '?doc=terms' }), LEGAL_DOC_KEYS.TERMS);
  assert.equal(
    resolveLegalDocumentFromLocation({ defaultDoc: LEGAL_DOC_KEYS.TERMS }),
    LEGAL_DOC_KEYS.TERMS
  );
  assert.equal(resolveLegalDocumentFromLocation({}), LEGAL_DOC_KEYS.PRIVACY);
});

test('filterLegalSections matches top-level sections and nested subsections accurately', () => {
  const privacySections = LEGAL_DOCUMENTS[LEGAL_DOC_KEYS.PRIVACY].sections;

  assert.equal(filterLegalSections(privacySections, '').length, 6);

  // Matches nested subsection 2.1 ("Syllabus Topics")
  const syllabusMatches = filterLegalSections(privacySections, 'syllabus');
  assert.equal(syllabusMatches.length, 1);
  assert.equal(syllabusMatches[0].id, 'priv-2');

  // Matches AI Provider Data Processing
  const aiMatches = filterLegalSections(privacySections, 'ai planning provider');
  assert.equal(aiMatches.length, 1);
  assert.equal(aiMatches[0].id, 'priv-3');

  // Empty search results
  assert.equal(filterLegalSections(privacySections, 'zzznonexistentclause999').length, 0);
});
