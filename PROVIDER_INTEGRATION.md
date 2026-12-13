# Provider and operator integration blockers

No external provider has been selected or authorized in the project inputs. No provider response, game launch, market, odds, transaction or winner is fabricated.

## Required decisions
1. Target operating jurisdiction and legal entity.
2. Gambling/operator licence and permitted product scope.
3. Official casino provider, signed contract, API documentation, credentials and callbacks.
4. Official sportsbook provider, signed contract, API documentation, credentials, markets and settlement process.
5. Stars classification and economic model, including purchase/redemption/conversion and consumer disclosures.
6. Payment provider, allowed methods, webhook signature rules, chargeback/refund and withdrawal rules.
7. Email service and sender domain.
8. Hosting/domain, TLS, secrets management, backup and monitoring plan.
9. Age assurance, KYC/AML, geolocation, self-exclusion and responsible-gambling requirements/services.
10. Support and escalation contact details.

## Fail-closed behavior
- Casino and sportsbook endpoints return HTTP 503 until real adapters are implemented.
- Bet placement returns HTTP 503.
- No wallet, deposit, withdrawal or balance endpoints exist.
- Promotion, jackpot and competition UI explicitly indicates inactive/unconfigured status.
- Do not change these gates until integration and compliance tests are completed.
