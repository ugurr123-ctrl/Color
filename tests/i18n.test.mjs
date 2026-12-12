import test from 'node:test';
import assert from 'node:assert/strict';
import { interpolateTranslation } from '../src/i18n/interpolateTranslation.ts';
import { getDailyAchievementsTranslationOverlay } from '../src/i18n/dailyAchievementsTranslations.ts';

test('all 16 daily cards render real zero and total values without braces', () => {
  const dicts = ["en","tr","de","fr","es","pt-BR","it","ru","ar","ja","ko","zh-CN","hi","id","pl","nl"].map(getDailyAchievementsTranslationOverlay);
  assert.equal(dicts.length, 16);
  for (const dict of dicts) {
    assert.match(interpolateTranslation(dict['daily.card.tasksProgress'], { done: 0, total: 4 }), /0\/4/);
  }
});
test('legacy double braces, spaces, unknown placeholders, and literal replacement values', () => {
  assert.equal(interpolateTranslation('{{ done }}/{ total } — {label} — {{remaining}}', {
    done: 0, total: 5, label: '$& {{ remaining }}',
  }), '0/5 — $& {{ remaining }} — {{remaining}}');
  assert.equal(interpolateTranslation('{toString} {name}', { name: 'Ada' }), '{toString} Ada');
});
