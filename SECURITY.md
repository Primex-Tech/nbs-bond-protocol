# Security Policy

## Supported Versions

Security fixes are actively maintained for the latest development branch and the current Stellar testnet release:

| Version / Branch | Supported |
|---|---|
| `main` | :white_check_mark: |
| Older snapshots | :x: |

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Email **[security@nbs-bond-protocol.org](mailto:security@nbs-bond-protocol.org)** with:

- A clear description of the vulnerability and its potential impact
- Step-by-step reproduction instructions or a proof-of-concept
- Affected component(s) and commit/branch if known
- (Optional) A suggested remediation or patch

### Response & Disclosure Process

- **Acknowledgment:** We aim to acknowledge receipt within **48 hours**.
- **Triage & Assessment:** Maintainers will evaluate severity, scope, and affected components within **5 business days**.
- **Coordinated Disclosure:** We ask that you give us reasonable time to develop, test, and deploy a fix before any public disclosure. We will credit reporters in release advisories unless anonymity is requested.

## Scope

In-scope components for security reports:

- Soroban smart contracts (`contracts/`)
- NestJS API (`api/`)
- Angular frontend (`frontend/`)
- Oracle adapter scripts (`oracle/`)
- Deployment and migration scripts (`scripts/`)

## Out of Scope / Safe Harbor

- Findings that rely solely on test fixtures, mock data, or local development defaults (e.g., `KYC_DEV_FALLBACK_STATUS`)
- Denial-of-service or rate-limit exhaustion against public Stellar testnet infrastructure (Friendbot, public Soroban RPC)
- Social engineering or physical attacks against contributors

Good-faith security research conducted in accordance with this policy will not be subject to legal action by the project maintainers.
