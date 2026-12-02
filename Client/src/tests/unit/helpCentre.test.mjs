import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  POPULAR_FAQ_SHORTCUTS,
  filterAndGroupFaqItems,
  getFaqAnswerPlainText,
} from '../../app/constants/faq.js';

test('central FAQ catalog covers all 6 Stitch categories and valid popular shortcut targets', () => {
  const categoryKeys = FAQ_CATEGORIES.filter((c) => c.key !== 'all').map((c) => c.key);
  assert.deepEqual(categoryKeys, [
    'getting-started',
    'study-planning',
    'ai-features',
    'tasks-exams',
    'subscriptions',
    'account-security',
  ]);

  const itemIds = new Set(FAQ_ITEMS.map((item) => item.id));
  assert.equal(itemIds.size, FAQ_ITEMS.length);

  for (const shortcut of POPULAR_FAQ_SHORTCUTS) {
    assert.ok(itemIds.has(shortcut.itemId), `Popular shortcut target ${shortcut.itemId} must exist`);
  }

  for (const categoryKey of categoryKeys) {
    const count = FAQ_ITEMS.filter((item) => item.category === categoryKey).length;
    assert.ok(count >= 1, `Category ${categoryKey} must have at least one FAQ item`);
  }
});

test('filterAndGroupFaqItems filters accurately by category and search query', () => {
  const allResult = filterAndGroupFaqItems();
  assert.equal(allResult.groups.length, 6);
  assert.equal(allResult.totalMatches, FAQ_ITEMS.length);

  const subOnly = filterAndGroupFaqItems({ activeCategory: 'subscriptions' });
  assert.equal(subOnly.groups.length, 1);
  assert.equal(subOnly.groups[0].key, 'subscriptions');
  assert.ok(subOnly.totalMatches >= 1);

  const searchPassword = filterAndGroupFaqItems({ searchQuery: 'password' });
  assert.ok(searchPassword.totalMatches >= 1);
  assert.ok(
    searchPassword.groups.some((g) => g.items.some((item) => item.id === 'q-security'))
  );

  const searchAi = filterAndGroupFaqItems({
    activeCategory: 'ai-features',
    searchQuery: 'draft',
  });
  assert.equal(searchAi.totalMatches, 1);
  assert.equal(searchAi.groups[0].items[0].id, 'q-ai-control');

  const noMatches = filterAndGroupFaqItems({ searchQuery: 'zzznonexistentterm999' });
  assert.equal(noMatches.totalMatches, 0);
  assert.equal(noMatches.groups.length, 0);
});

test('FAQ content does not contain bracket placeholders or invented payment promises', () => {
  for (const item of FAQ_ITEMS) {
    const text = `${item.question} ${getFaqAnswerPlainText(item)}`;
    assert.equal(/\[[^\]]+\]/.test(text), false, `Found placeholder bracket in ${item.id}`);
    assert.equal(
      /refund|money-back|30-day guarantee|\$\d+/i.test(text),
      false,
      `Found invented policy or hardcoded price in ${item.id}`
    );
  }
});
