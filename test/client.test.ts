import { ed25519 } from "@noble/curves/ed25519.js";
import { base58 } from "@scure/base";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vite-plus/test";

import { ErrorTypes, ethereumStrategy, Signature, SIWBase, SIWE, SIWWeb3, solanaStrategy } from "../src/index";
import { parseMessage } from "../src/regex";
import parsingPositiveEthereum from "./parsing_positive_ethereum.json";
import parsingPositiveSolana from "./parsing_positive_solana.json";
import validationNegativeEthereum from "./validation_negative_ethereum.json";
import validationNegativeSolana from "./validation_negative_solana.json";
import validationPositiveEthereum from "./validation_positive_ethereum.json";
import validationPositiveSolana from "./validation_positive_solana.json";

SIWWeb3.registerStrategy(ethereumStrategy);
SIWWeb3.registerStrategy(solanaStrategy);

describe(`Message Generation from payload`, () => {
  Object.entries(parsingPositiveEthereum).forEach(([test, value]) => {
    it(`Generates message successfully: ${test}`, () => {
      const { payload, chain, header } = value.fields;
      const msg = new SIWWeb3({ payload, chain, header });
      expect(msg.toMessage()).toBe(value.message);
    });
  });
  Object.entries(parsingPositiveSolana).forEach(([test, value]) => {
    it(`Generates message successfully: ${test}`, () => {
      const { payload, chain, header } = value.fields;
      const msg = new SIWWeb3({ payload, chain, header });
      expect(msg.toMessage()).toBe(value.message);
    });
  });
});

describe(`Message Generation from message`, () => {
  Object.entries(parsingPositiveEthereum).forEach(([test, value]) => {
    it(`Generates message successfully: ${test}`, () => {
      const msg = new SIWWeb3(value.message);
      expect(msg.toMessage()).toBe(value.message);
    });
  });
  Object.entries(parsingPositiveSolana).forEach(([test, value]) => {
    it(`Generates message successfully: ${test}`, () => {
      const msg = new SIWWeb3(value.message);
      expect(msg.toMessage()).toBe(value.message);
    });
  });
});

describe(`Phantom-compatible Solana chain IDs`, () => {
  it(`preserves legacy numeric chain IDs as numbers`, () => {
    const message = [
      "example.com wants you to sign in with your Solana account:",
      "4Cw1koUQtqybLFem7uqhzMBznMPGARbFS4cjaYbM9RnR",
      "",
      "Sign in with your Solana account.",
      "",
      "URI: https://example.com/",
      "Version: 1",
      "Chain ID: 101",
      "Nonce: a1b2c3d4e5f6g7h8",
      "Issued At: 2026-09-29T06:00:00.000Z",
    ].join("\n");

    const parsed = new SIWWeb3(message);

    expect(parsed.payload.chainId).toBe(101);
  });

  it(`parses a solana:devnet chain ID`, () => {
    const message = [
      "ew-demo.metamask.io wants you to sign in with your Solana account:",
      "4Cw1koUQtqybLFem7uqhzMBznMPGARbFS4cjaYbM9RnR",
      "",
      "Sign in with your Solana account.",
      "",
      "URI: https://ew-demo.metamask.io/",
      "Version: 1",
      "Chain ID: solana:devnet",
      "Nonce: a1b2c3d4e5f6g7h8",
      "Issued At: 2026-09-29T06:00:00.000Z",
    ].join("\n");

    const parsed = new SIWWeb3(message);

    expect(parsed.payload.chainId).toBe("solana:devnet");
    expect(parsed.toMessage()).toBe(message);
  });
});

describe(`Message Validation`, () => {
  Object.entries(validationPositiveEthereum).forEach(([test, value]) => {
    it(`Validates message successfully - ethereum : ${test}`, async () => {
      const { payload, signature, chain, header } = value;
      const msg = new SIWWeb3({ payload, chain, header });
      // Historical vectors use old issuedAt; disable max-age for signature checks.
      const verify = await msg.verify(payload, signature, { issuedAtMaxAgeMs: 0 });
      expect(verify.success).toBe(true);
    });
  });

  Object.entries(validationPositiveSolana).forEach(([test, value]) => {
    it(`Validates message successfully - solana: ${test}`, async () => {
      const { payload, signature, chain, header } = value;
      const msg = new SIWWeb3({ payload, chain, header });
      const verify = await msg.verify(payload, signature, { issuedAtMaxAgeMs: 0 });
      expect(verify.success).toBe(true);
    });
  });

  Object.entries(validationNegativeEthereum).forEach(([test, value]) => {
    it(`Fails to verify message: ${test}`, async () => {
      const result = await (async () => {
        const { payload, signature, chain, header } = value;
        const msg = new SIWWeb3({ payload, chain, header });
        return msg.verify(payload, signature, { issuedAtMaxAgeMs: 0 });
      })().catch((e: Error) => e);
      const errorType = result instanceof Error ? result.message : result.error?.type;
      expect(Object.values(ErrorTypes) as string[]).toContain(errorType);
    });
  });

  Object.entries(validationNegativeSolana).forEach(([test, value]) => {
    it(`Fails to verify message: ${test}`, async () => {
      const result = await (async () => {
        const { payload, signature, chain, header } = value;
        const msg = new SIWWeb3({ payload, chain, header });
        return msg.verify(payload, signature, { issuedAtMaxAgeMs: 0 });
      })().catch((e: Error) => e);
      const errorType = result instanceof Error ? result.message : result.error?.type;
      expect(Object.values(ErrorTypes) as string[]).toContain(errorType);
    });
  });
});

describe(`Invalid message parsing`, () => {
  it(`Throws on message with no chain`, () => {
    expect(() => new SIWWeb3("totally invalid message")).toThrow("Message did not match the regular expression.");
  });

  it(`Throws on empty string`, () => {
    expect(() => new SIWWeb3("")).toThrow("Message did not match the regular expression.");
  });

  it(`Throws on message with empty chain name`, () => {
    expect(() => new SIWWeb3("sign in with your  account:")).toThrow("Message did not match the regular expression.");
  });

  it(`Throws on message with missing chain ID`, () => {
    const msgWithoutChainId = [
      "example.com wants you to sign in with your Ethereum account:",
      "0x1234567890abcdef1234567890abcdef12345678",
      "",
      "URI: https://example.com",
      "Version: 1",
      "Nonce: abcdefgh",
      "Issued At: 2024-01-01T00:00:00Z",
    ].join("\n");
    expect(() => new SIWWeb3(msgWithoutChainId)).toThrow("Message did not match the regular expression.");
  });

  it(`Throws on message with unregistered chain`, () => {
    expect(() => new SIWWeb3("example.com wants you to sign in with your Bitcoin account:\n0x1234")).toThrow(
      "No strategy registered for chain: Bitcoin."
    );
  });
});

describe(`Resource parsing`, () => {
  it(`Returns null for message without resources`, () => {
    const msg = [
      "service.org wants you to sign in with your Ethereum account:",
      "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
      "",
      "I accept the ServiceOrg Terms of Service: https://service.org/tos",
      "",
      "URI: https://service.org/login",
      "Version: 1",
      "Chain ID: 1",
      "Nonce: 32891757",
      "Issued At: 2021-09-30T16:25:24.000Z",
    ].join("\n");
    const parsed = parseMessage("Ethereum", "0x[a-zA-Z0-9]{40}", msg);
    // Type declares `resources: string[] | null` but returns undefined
    expect(parsed.resources).toBeNull();
  });
});

describe(`Round Trip Ethereum`, () => {
  const account = privateKeyToAccount(generatePrivateKey());

  Object.entries(parsingPositiveEthereum).forEach(([test, el]) => {
    it(`Generates a Successfully Verifying message: ${test}`, async () => {
      const { payload, chain, header } = el.fields;
      payload.address = account.address;
      payload.issuedAt = new Date().toISOString();
      const msg = new SIWWeb3({ payload, chain, header });
      const signature = new Signature();
      signature.s = await account.signMessage({ message: msg.toMessage() });
      signature.t = "eip191";
      const success = await msg.verify(payload, signature);
      expect(success.success).toBe(true);
    });
  });
});

describe(`Malformed Solana input`, () => {
  it(`Returns verification failure for malformed signature`, async () => {
    const firstSolana = Object.values(parsingPositiveSolana)[0];
    if (!firstSolana) {
      throw new Error("Missing Solana parsing fixture");
    }
    const { payload, chain, header } = firstSolana.fields;
    const msg = new SIWWeb3({ payload, chain, header });
    const signature = new Signature();
    signature.s = "!!!invalid-base58!!!";
    signature.t = "sip99";
    const result = await msg.verify(payload, signature, { issuedAtMaxAgeMs: 0 });
    expect(result.success).toBe(false);
  });

  it(`Returns verification failure for malformed address`, async () => {
    const firstSolana = Object.values(parsingPositiveSolana)[0];
    if (!firstSolana) {
      throw new Error("Missing Solana parsing fixture");
    }
    const { payload, chain, header } = firstSolana.fields;
    payload.address = "!!!invalid-base58!!!";
    const msg = new SIWWeb3({ payload, chain, header });
    const signature = new Signature();
    signature.s = "11111111111111111111111111111111";
    signature.t = "sip99";
    const result = await msg.verify(payload, signature, { issuedAtMaxAgeMs: 0 });
    expect(result.success).toBe(false);
  });
});

describe(`Round Trip Solana`, () => {
  const privateKey = crypto.getRandomValues(new Uint8Array(32));
  const publicKey = ed25519.getPublicKey(privateKey);
  Object.entries(parsingPositiveSolana).forEach(([test, value]) => {
    it(`Generates a Successfully Verifying message: ${test}`, async () => {
      const { payload, chain, header } = value.fields;
      payload.address = base58.encode(publicKey);
      payload.issuedAt = new Date().toISOString();
      const msg = new SIWWeb3({ payload, chain, header });
      const encodedMessage = new TextEncoder().encode(msg.prepareMessage());
      const signatureEncoded = base58.encode(ed25519.sign(encodedMessage, privateKey));
      const signature = new Signature();
      signature.s = signatureEncoded;
      signature.t = "sip99";
      const { success } = await msg.verify(payload, signature);
      expect(success).toBe(true);
    });
  });
});

describe(`issuedAt max-age`, () => {
  it(`rejects stale issuedAt even with far-future expirationTime`, async () => {
    const account = privateKeyToAccount(generatePrivateKey());
    const payload = {
      domain: "example.com",
      address: account.address,
      uri: "https://example.com",
      version: "1",
      chainId: 1,
      nonce: "abcdefgh",
      issuedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      expirationTime: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    };
    const msg = new SIWWeb3({ payload, chain: "Ethereum" });
    const signature = new Signature();
    signature.s = await account.signMessage({ message: msg.toMessage() });
    signature.t = "eip191";
    const result = await msg.verify(payload, signature);
    expect(result.success).toBe(false);
    expect(result.error?.type).toBe(ErrorTypes.ISSUED_AT_EXPIRED);
  });

  it(`accepts fresh issuedAt with far-future expirationTime`, async () => {
    const account = privateKeyToAccount(generatePrivateKey());
    const payload = {
      domain: "example.com",
      address: account.address,
      uri: "https://example.com",
      version: "1",
      chainId: 1,
      nonce: "abcdefgh",
      issuedAt: new Date().toISOString(),
      expirationTime: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    };
    const msg = new SIWWeb3({ payload, chain: "Ethereum" });
    const signature = new Signature();
    signature.s = await account.signMessage({ message: msg.toMessage() });
    signature.t = "eip191";
    const result = await msg.verify(payload, signature);
    expect(result.success).toBe(true);
  });

  it(`measures issuedAt max-age from notBefore when scheduled after issuedAt`, async () => {
    const account = privateKeyToAccount(generatePrivateKey());
    const issuedAt = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const notBefore = new Date(Date.now() - 30 * 1000).toISOString();
    const payload = {
      domain: "example.com",
      address: account.address,
      uri: "https://example.com",
      version: "1",
      chainId: 1,
      nonce: "abcdefgh",
      issuedAt,
      notBefore,
      expirationTime: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    };
    const msg = new SIWWeb3({ payload, chain: "Ethereum" });
    const signature = new Signature();
    signature.s = await account.signMessage({ message: msg.toMessage() });
    signature.t = "eip191";
    const result = await msg.verify(payload, signature);
    expect(result.success).toBe(true);
  });
});

describe("ReDoS resistance", () => {
  it("rejects a crafted Resources list without catastrophic backtracking", () => {
    const message =
      [
        "a.com wants you to sign in with your Ethereum account:",
        "0x0000000000000000000000000000000000000000",
        // No statement needs the second blank line, or parsing fails before Resources.
        "",
        "",
        "URI: https://a.com",
        "Version: 1",
        "Chain ID: 1",
        "Nonce: aaaaaaaa",
        "Issued At: 2026-01-01T00:00:00Z",
        "Resources:",
        ...Array(40).fill("- https://a.com"),
      ].join("\n") + "\n#\nx";
    const start = Date.now();
    expect(() => new SIWWeb3(message)).toThrow();
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it("rejects an oversized issuedAt without quadratic backtracking", () => {
    const payload = {
      domain: "a.com",
      address: "0x0000000000000000000000000000000000000000",
      uri: "https://a.com",
      version: "1",
      chainId: 1,
      nonce: "aaaaaaaa",
      issuedAt: "1".repeat(100000),
    };
    const msg = new SIWWeb3({ payload, chain: "Ethereum" });
    const start = Date.now();
    expect(() => msg.toMessage()).toThrow(ErrorTypes.INVALID_TIME_FORMAT);
    expect(Date.now() - start).toBeLessThan(1000);
  });
});

describe(`Strategy registry integrity`, () => {
  it(`rejects replacing a registered chain with a different strategy`, () => {
    const chain = `test-${Math.random().toString(36).slice(2)}`;
    const first = { chain, parse: (m: string) => new SIWE(m), create: (p: Partial<SIWBase>) => new SIWE(p) };
    const second = { chain, parse: (m: string) => new SIWE(m), create: (p: Partial<SIWBase>) => new SIWE(p) };

    SIWWeb3.registerStrategy(first);
    expect(() => SIWWeb3.registerStrategy(first)).not.toThrow(); // same object is idempotent
    expect(() => SIWWeb3.registerStrategy(second)).toThrow(/already registered/);
  });

  it(`rejects a strategy whose instance chain disagrees with the requested chain`, () => {
    const chain = `fake-${Math.random().toString(36).slice(2)}`; // instance.chainName is "Ethereum"
    SIWWeb3.registerStrategy({ chain, parse: (m: string) => new SIWE(m), create: (p: Partial<SIWBase>) => new SIWE(p) });

    const payload = {
      domain: "example.com",
      address: "0x0000000000000000000000000000000000000000",
      uri: "https://example.com",
      version: "1",
      chainId: 1,
      nonce: "abcdefgh",
      issuedAt: new Date().toISOString(),
    };
    expect(() => new SIWWeb3({ payload, chain })).toThrow(/returned an instance for/);
  });
});
