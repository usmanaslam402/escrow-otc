// JavaScript model of the OTCEscrow contract, with token balances, for testing the rules.

export class Ledger {
  constructor() { this.bal = new Map(); }
  get(who, token) { return this.bal.get(`${who}:${token}`) ?? 0; }
  mint(who, token, n) { this.bal.set(`${who}:${token}`, this.get(who, token) + n); }
  move(from, to, token, n) {
    if (this.get(from, token) < n) throw new Error('insufficient balance');
    this.bal.set(`${from}:${token}`, this.get(from, token) - n);
    this.bal.set(`${to}:${token}`, this.get(to, token) + n);
  }
}

export class Escrow {
  constructor(ledger, clock = () => Date.now() / 1000) {
    this.ledger = ledger;
    this.clock = clock;
    this.deals = [];
    this.vault = '@escrow';
  }

  create({ maker, sellToken, sellAmount, buyToken, buyAmount, taker = null, expiry }) {
    if (!(sellAmount > 0 && buyAmount > 0)) throw new Error('amounts');
    if (sellToken === buyToken) throw new Error('same token');
    if (!(expiry > this.clock())) throw new Error('expiry');
    this.ledger.move(maker, this.vault, sellToken, sellAmount);
    this.deals.push({ maker, taker, sellToken, sellAmount, buyToken, buyAmount, expiry, open: true });
    return this.deals.length - 1;
  }

  fill(id, who) {
    const d = this.#open(id);
    if (this.clock() > d.expiry) throw new Error('expired');
    if (d.taker && d.taker !== who) throw new Error('not allowed');
    d.open = false;
    this.ledger.move(who, d.maker, d.buyToken, d.buyAmount);
    this.ledger.move(this.vault, who, d.sellToken, d.sellAmount);
  }

  cancel(id, who) {
    const d = this.#open(id);
    if (who !== d.maker) throw new Error('maker only');
    d.open = false;
    this.ledger.move(this.vault, d.maker, d.sellToken, d.sellAmount);
  }

  #open(id) {
    const d = this.deals[id];
    if (!d) throw new Error('unknown deal');
    if (!d.open) throw new Error('closed');
    return d;
  }
}
