import { describe, expect, it } from "vitest";
import { candidateAddresses, logAddress, parseAddress, tokenFrom } from "./inbound";

const domain = "in.conexus.example.com";
const token = "a1b2c3d4e5f6a7b8";

describe("tokenFrom", () => {
  it("finds the token on the inbound domain, in any recipient format", () => {
    expect(tokenFrom(["priya@acme.com", `Log <${token}@${domain}>`], domain)).toBe(token);
    expect(tokenFrom([`${token.toUpperCase()}@IN.CONEXUS.EXAMPLE.COM`], domain)).toBe(token);
    expect(tokenFrom([`${token}+work@${domain}`], domain)).toBe(token);
  });
  it("ignores other domains and malformed tokens", () => {
    expect(tokenFrom([`${token}@acme.com`], domain)).toBeNull();
    expect(tokenFrom([`hello@${domain}`], domain)).toBeNull();
  });
});

describe("candidateAddresses", () => {
  it("BCC: the people the user wrote to", () => {
    const got = candidateAddresses(
      { from: "Sam <sam@me.com>", to: ["Priya <Priya@Acme.com>"], cc: ["marcus@bell.io"], bcc: [logAddress(token, domain)] },
      { inboundDomain: domain, own: ["sam@me.com"] },
    );
    expect(got).toEqual(["priya@acme.com", "marcus@bell.io"]);
  });

  it("forward: the people in the quoted headers, never the user", () => {
    const text = [
      "FYI",
      "---------- Forwarded message ---------",
      "From: Sam Lee <sam@me.com>",
      "Date: Fri, Dec 4, 2026",
      "Subject: Coffee?",
      "To: Priya Shah <priya@acme.com>",
      "> Cc: lee@acme.com",
      "Hi Priya, contact me at sam@me.com",
    ].join("\n");
    const got = candidateAddresses({ from: "sam@me.com", to: [logAddress(token, domain)], text }, { inboundDomain: domain, own: ["sam@me.com"] });
    expect(got).toEqual(["priya@acme.com", "lee@acme.com"]);
  });

  it("skips the user's other addresses and caps the list", () => {
    const to = Array.from({ length: 30 }, (_, i) => `p${i}@x.com`);
    const got = candidateAddresses({ from: "work@me.com", to, cc: ["Sam@Me.com"] }, { inboundDomain: domain, own: ["sam@me.com"] });
    expect(got).toHaveLength(20);
    expect(got).not.toContain("sam@me.com");
  });
});

describe("parseAddress", () => {
  it("lower-cases and unwraps display names", () => {
    expect(parseAddress("Priya Shah <Priya@Acme.com>")).toBe("priya@acme.com");
    expect(parseAddress("no address")).toBeNull();
  });
});
