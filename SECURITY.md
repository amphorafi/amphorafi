# Security

Amphora contracts hold user funds. Please report anything that could put them at risk privately.

## Reporting

Open a private advisory at [github.com/amphorafi/amphorafi/security/advisories/new](https://github.com/amphorafi/amphorafi/security/advisories/new). Include the contract, the steps to reproduce and the impact you expect. Please do not open a public issue for a vulnerability.

## Scope

Everything under `contracts/src`, plus the transaction building in `lib/` that the app asks wallets to sign.

## Status

The contracts have not had an outside audit yet. Do not put real funds in before one.
