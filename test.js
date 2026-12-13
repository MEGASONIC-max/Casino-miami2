const test = require('node:test');
const assert = require('node:assert/strict');
const { CasinoProvider, SportsbookProvider, ProviderUnavailableError } = require('./provider');

test('casino adapter fails closed when credentials are absent', async () => {
  const provider = new CasinoProvider({});
  assert.equal(provider.isConfigured(), false);
  await assert.rejects(provider.listGames(), e => e instanceof ProviderUnavailableError && e.status === 503);
});
test('sportsbook adapter fails closed when credentials are absent', async () => {
  const provider = new SportsbookProvider({});
  assert.equal(provider.isConfigured(), false);
  await assert.rejects(provider.listEvents(), e => e.code === 'PROVIDER_UNAVAILABLE');
});
test('provider never generates mock launch sessions', async () => {
  const provider = new CasinoProvider({CASINO_PROVIDER:'configured',CASINO_PROVIDER_API_BASE:'https://provider.invalid',CASINO_PROVIDER_API_KEY:'configured'});
  await assert.rejects(provider.launchGame(), e => e.code === 'PROVIDER_UNAVAILABLE');
});
