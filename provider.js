/*
 * Provider boundary. Intentionally fail closed.
 * Implement only against the selected provider's official documentation and contract.
 * Never return fabricated fixtures, odds, game sessions, payouts or settlements.
 */
class ProviderUnavailableError extends Error {
  constructor(service) { super(`${service} provider is not configured`); this.code = 'PROVIDER_UNAVAILABLE'; this.status = 503; }
}
class CasinoProvider {
  constructor(config = process.env) { this.config = config; }
  isConfigured() { return Boolean(this.config.CASINO_PROVIDER && this.config.CASINO_PROVIDER_API_BASE && this.config.CASINO_PROVIDER_API_KEY); }
  async listGames() { if (!this.isConfigured()) throw new ProviderUnavailableError('Casino'); throw new ProviderUnavailableError('Casino adapter implementation'); }
  async launchGame() { throw new ProviderUnavailableError('Casino launch'); }
}
class SportsbookProvider {
  constructor(config = process.env) { this.config = config; }
  isConfigured() { return Boolean(this.config.SPORTSBOOK_PROVIDER && this.config.SPORTSBOOK_PROVIDER_API_BASE && this.config.SPORTSBOOK_PROVIDER_API_KEY); }
  async listEvents() { if (!this.isConfigured()) throw new ProviderUnavailableError('Sportsbook'); throw new ProviderUnavailableError('Sportsbook adapter implementation'); }
  async placeBet() { throw new ProviderUnavailableError('Sportsbook bet placement'); }
}
module.exports = { CasinoProvider, SportsbookProvider, ProviderUnavailableError };
