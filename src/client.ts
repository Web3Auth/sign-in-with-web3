import { getChainFromMessage } from "./regex";
import { SIWBase } from "./strategies/base";
import { Header, Payload, Signature, SignInWithWeb3Response, VerifyOptions, VerifyParams } from "./types";

export interface Strategy {
  chain: string;
  parse: (msg: string) => SIWBase;
  create: (params: Partial<SIWBase>) => SIWBase;
}

export class SIWWeb3 {
  private static strategies = new Map<string, Strategy>();

  header!: Header;

  signature!: Signature;

  chain!: string;

  payload!: Payload;

  private instance!: SIWBase;

  constructor(param: Partial<SIWWeb3> | string) {
    if (typeof param === "string") {
      const chain = getChainFromMessage(param);
      const strategy = SIWWeb3.getStrategy(chain);
      this.instance = strategy.parse(param);
      SIWWeb3.assertInstanceChain(this.instance, chain);
      this.chain = chain.toLowerCase();
      this.payload = this.instance.payload;
      this.header = this.instance.header;
      this.signature = this.instance.signature;
      return;
    }

    if (!param.chain) {
      throw new Error("chain is required when constructing from an object.");
    }
    const chain = param.chain;
    const strategy = SIWWeb3.getStrategy(chain);
    this.instance = strategy.create({ header: param.header, payload: param.payload, signature: param.signature });
    SIWWeb3.assertInstanceChain(this.instance, chain);
    this.chain = chain.toLowerCase();
    this.payload = this.instance.payload;
    const header = this.instance.header ?? param.header;
    const signature = this.instance.signature ?? param.signature;
    if (header) this.header = header;
    if (signature) this.signature = signature;
  }

  static registerStrategy(strategy: Strategy): void {
    const chain = strategy.chain.toLowerCase();
    const existing = SIWWeb3.strategies.get(chain);
    // Reject replacing a registered chain with a DIFFERENT strategy; allow
    // idempotent re-registration of the same object (double-import / HMR).
    if (existing && existing !== strategy) {
      throw new Error(`Strategy already registered for chain: ${chain}`);
    }
    SIWWeb3.strategies.set(chain, strategy);
  }

  static getStrategy(chain: string): Strategy {
    const strategy = SIWWeb3.strategies.get(chain.toLowerCase());
    if (!strategy) {
      throw new Error(`No strategy registered for chain: ${chain}. Register one with SIWWeb3.registerStrategy().`);
    }
    return strategy;
  }

  // Guard: a resolved strategy must return an instance for the chain it claims.
  private static assertInstanceChain(instance: SIWBase, chain: string): void {
    if (instance.chainName.toLowerCase() !== chain.toLowerCase()) {
      throw new Error(`Strategy for chain "${chain}" returned an instance for "${instance.chainName}".`);
    }
  }

  toMessage(): string {
    return this.instance.toMessage();
  }

  prepareMessage(): string {
    return this.instance.prepareMessage();
  }

  async verify(payload: Payload, signature: Signature, options?: VerifyOptions): Promise<SignInWithWeb3Response<SIWBase>> {
    const verifyParams: VerifyParams = { payload, signature, ...options };
    return this.instance.verify(verifyParams);
  }
}
