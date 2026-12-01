# @web3auth/sign-in-with-web3

## 7.0.1

### Patch Changes

- b974f80: Stop catastrophic backtracking in SIWW message parsing and ISO-8601 validation. URI character classes no longer match newlines, and timestamp checks require a full match with a year of at most six digits.
- 4e9930d: Harden the strategy registry (EMBED-1258): registerStrategy now rejects replacing an already-registered chain with a different strategy, and SIWWeb3 verifies that a resolved strategy returns an instance for the chain it claims. Prevents a later-registered plugin from overriding built-in Ethereum/Solana verification.

## 7.0.0

### Major Changes

- 3a3683d: Switch releases to Changesets. Node 24.22 is now the minimum supported version. Published CJS and ESM entry points stay the same. Type declarations are `dist/lib.cjs/index.d.ts` and `dist/lib.esm/index.d.ts`.

### Patch Changes

- a8d63d8: Build the examples with Vite.
