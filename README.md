# escrow-otc

A trustless way for two parties to swap tokens off the open market. The seller locks tokens in a contract, the buyer pays the agreed price in the same transaction that releases them, and neither side can walk away with both.

## How a deal works

1. The maker calls `create`, naming the token and amount they sell, the token and amount they want, an optional specific counterparty and an expiry time. Their tokens move into the contract.
2. The taker calls `fill` before expiry. Payment goes to the maker and the locked tokens go to the taker, in one transaction. If either transfer fails, the whole call reverts.
3. The maker can `cancel` at any time while the deal is open and get the tokens back. Expiry only blocks fills, so an expired deal never traps funds.

Deals are all-or-nothing, which keeps the accounting simple. The contract guards against reentrancy and marks a deal closed before moving any tokens.

## Files

- `contracts/OTCEscrow.sol` is the contract.
- `src/escrow.js` is a JavaScript model of the same rules with token balances, used by the tests.

This is learning code and has not been audited. Fee-on-transfer and rebasing tokens are not handled, so don't use it with them.

## Tests

```
npm test
```

## License

MIT
