import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AD_FREE_DURATION_MS, GALLERY_AD_COOLDOWN_MS, creditReward, initialAdPassState,
  isAdFreePassActive, mayShowGalleryAd, parseAdPassState, recordGalleryCompletion, recordGalleryImpression,
} from '../src/monetization/adFreePass.ts';
import {
  computePremiumBaseArtworkIds, getCatalogFreePremiumStats, isArtworkPremium,
  isRelaxationSoundPremium, isArtisticTexturePremium, COLORLUNE_PLUS_ENABLED,
} from '../src/monetization/subscriptionConfig.ts';

const t = Date.UTC(2026, 11, 13, 22, 59);
const gallery = { actualCompletion: true, isPremium: false, online: true, providerAvailable: true };

test('two distinct completed ads, even across restart, start exactly 24 hours after the second', () => {
  const a = creditReward(initialAdPassState(), 'first', t);
  assert.equal(a.pendingRewards, 1);
  assert.equal(isAdFreePassActive(a, t), false);
  const restored = parseAdPassState(JSON.stringify(a));
  assert.deepEqual(restored, a);
  assert.equal(creditReward(restored, 'first', t + 5), restored);
  const b = creditReward(restored, 'second', t + 90_000);
  assert.equal(b.adFreeUntil, t + 90_000 + AD_FREE_DURATION_MS);
  assert.equal(b.pendingRewards, 0);
  assert.equal(isAdFreePassActive(b, b.adFreeUntil - 1), true);
  assert.equal(isAdFreePassActive(b, b.adFreeUntil), false);
  assert.equal(creditReward(b, 'third', t + 91_000), b);
  assert.equal(creditReward(b, 'next-day', b.adFreeUntil).pendingRewards, 1);
});

test('missing, malformed and duplicated reward receipts do not create a pass', () => {
  const s = initialAdPassState();
  assert.equal(creditReward(s, '', t), s);
  assert.equal(creditReward(s, 'abc', NaN), s);
  assert.deepEqual(parseAdPassState('corrupt'), s);
  assert.deepEqual(parseAdPassState('{"pendingRewards":2,"adFreeUntil":-20}'), s);
  assert.equal(parseAdPassState('{"adFreeUntil":1e18}').adFreeUntil, 0);
});

test('ads only follow a completion after the first; Plus, passes, offline and cooldown suppress ads', () => {
  const s = initialAdPassState();
  assert.equal(mayShowGalleryAd(s, gallery, t), false);
  const first = recordGalleryCompletion(s);
  assert.equal(mayShowGalleryAd(first, gallery, t), false);
  const completed = recordGalleryCompletion(first);
  assert.equal(mayShowGalleryAd(recordGalleryImpression(completed, t), gallery, t + GALLERY_AD_COOLDOWN_MS), false);
  assert.equal(parseAdPassState('{"hasCompletedArtwork":true}').completedSinceGalleryAd, 1);
  assert.equal(mayShowGalleryAd(completed, gallery, t), true);
  for (const flag of [
    {actualCompletion: false}, {isPremium: true}, {online: false}, {providerAvailable: false},
  ]) assert.equal(mayShowGalleryAd(completed, {...gallery, ...flag}, t), false);
  assert.equal(mayShowGalleryAd({...completed, adFreeUntil: t + 1}, gallery, t), false);
  assert.equal(mayShowGalleryAd({...completed, lastGalleryAdAt: t - GALLERY_AD_COOLDOWN_MS + 1}, gallery, t), false);
  assert.equal(mayShowGalleryAd({...completed, lastGalleryAdAt: t - GALLERY_AD_COOLDOWN_MS}, gallery, t), true);
});

test('more free art in each mode without relocking previously free pieces or starters', () => {
  const modes = ['classic', 'pixel', 'art', 'living'];
  const collection = modes.flatMap((mode) => Array.from({length:20}, (_, i) => ({id: mode+i,mode})));
  const before = computePremiumBaseArtworkIds(collection, {targetPremiumRatio: 0.3});
  const after = computePremiumBaseArtworkIds(collection, {targetPremiumRatio: 0.15});
  assert.equal(after.size, 12);
  assert.ok([...after].every(id => before.has(id)));
  assert.equal(getCatalogFreePremiumStats(collection, {targetPremiumRatio: 0.15}).freePercent, 85);
  assert.equal(isArtworkPremium({id:'pixel-sleepy-cat',mode:'pixel'}, collection), false);
  assert.equal(isArtworkPremium({id:'art1',mode:'art',isDailyFeatured:true}, collection), false);
});

test('Plus QA keeps a free and a Plus catalog in every mode', async () => {
  const { getPrimaryCatalog } = await import('../src/data/artworks.ts');
  const visible = getPrimaryCatalog().filter(a => !a.hiddenFromCatalog && !a.isExclusiveReward && !a.isWorldObject);
  for (const mode of ['classic', 'pixel', 'art', 'living']) {
    const group = visible.filter(a => a.mode === mode);
    assert.ok(group.length > 0);
    assert.ok(group.some(a => !isArtworkPremium(a, visible)));
    assert.ok(group.some(a => isArtworkPremium(a, visible, {targetPremiumRatio: 0.15})));
  }
});

test('Plus QA configures selected sounds and textures', () => {
  assert.equal(COLORLUNE_PLUS_ENABLED, true);
  assert.equal(isRelaxationSoundPremium('piano'), true);
  assert.equal(isArtisticTexturePremium('linen'), true);
});
