import assert from 'node:assert/strict';
import test from 'node:test';
import { adaptCapacitorBilling } from '../src/native/nativeMonetizationContracts.ts';

const monthly = 'com.colorlune.plus.monthly';
const yearly = 'com.colorlune.plus.yearly';

function createNativeMock(purchaseResult) {
  const calls = [];
  const products = { products: [{ productId: monthly, displayPrice: '₺299,99', currencyCode: 'TRY' }] };
  const native = {
    getProducts: async (args) => { calls.push(['getProducts', args]); return products; },
    purchase: async (args) => { calls.push(['purchase', args]); return purchaseResult; },
    restorePurchases: async () => { calls.push(['restore']); return { status: 'none_found' }; },
    getCurrentEntitlement: async () => ({ isPremium: false, platform: 'ios' }),
    addListener: async () => ({ remove: async () => {} }),
    openSubscriptionManagement: async () => ({ opened: true }),
  };
  return { api: adaptCapacitorBilling(native, 'ios'), calls, products };
}

test('Capacitor relays the chosen subscription by name, and preserves the StoreKit response', async () => {
  const result = { status: 'purchased', entitlement: { isPremium: true, productId: yearly, platform: 'ios' } };
  const { api, calls, products } = createNativeMock(result);
  assert.equal(await api.getProducts([monthly, yearly]), products);
  assert.equal(await api.purchase(yearly), result);
  assert.deepEqual(calls, [['getProducts', { productIds: [monthly, yearly] }], ['purchase', { productId: yearly }]]);
});

test('cancel, pending and error remain unchanged; absent entitlement is never granted', async () => {
  for (const status of ['cancelled', 'pending', 'error']) {
    const { api, calls } = createNativeMock({ status });
    assert.deepEqual(await api.purchase(monthly), { status });
    assert.deepEqual(await api.restorePurchases(), { status: 'none_found' });
    assert.equal((await api.getCurrentEntitlement()).isPremium, false);
    assert.deepEqual(calls, [['purchase', { productId: monthly }], ['restore']]);
  }
});
