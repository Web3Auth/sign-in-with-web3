---
"@web3auth/sign-in-with-web3": patch
---

Harden the strategy registry (EMBED-1258): registerStrategy now rejects replacing an already-registered chain with a different strategy, and SIWWeb3 verifies that a resolved strategy returns an instance for the chain it claims. Prevents a later-registered plugin from overriding built-in Ethereum/Solana verification.
