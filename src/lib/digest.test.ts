import { describe, expect, it } from "vitest";
import { buildDigest, digestDay, digestSubject, escapeHtml, type DigestAsk, type DigestProfile } from "./digest";

// 2026-12-08 12:00 UTC is 7am in New York.
const sevenAmNewYork = new Date("2026-12-08T12:00:00Z");
const profile: DigestProfile = { time_zone: "America/New_York", digest_enabled: true, digest_hour: 7, digest_sent_on: null };

describe("digestDay", () => {
  it("sends at the chosen local hour, on the user's local day", () => {
    expect(digestDay(profile, sevenAmNewYork)).toBe("2026-12-08");
  });

  it("still sends a little late if a run was missed, but never before the hour", () => {
    expect(digestDay(profile, new Date("2026-12-08T14:30:00Z"))).toBe("2026-12-08"); // 9:30am
    expect(digestDay(profile, new Date("2026-12-08T15:00:00Z"))).toBeNull(); // 10am: too late
    expect(digestDay(profile, new Date("2026-12-08T11:59:00Z"))).toBeNull(); // 6:59am
  });

  it("sends once a day, and not when turned off or without a time zone", () => {
    expect(digestDay({ ...profile, digest_sent_on: "2026-12-08" }, sevenAmNewYork)).toBeNull();
    expect(digestDay({ ...profile, digest_sent_on: "2026-12-07" }, sevenAmNewYork)).toBe("2026-12-08");
    expect(digestDay({ ...profile, digest_enabled: false }, sevenAmNewYork)).toBeNull();
    expect(digestDay({ ...profile, time_zone: null }, sevenAmNewYork)).toBeNull();
    expect(digestDay({ ...profile, time_zone: "Not/AZone" }, sevenAmNewYork)).toBeNull();
  });
});

const today = "2026-12-08";
const ask = (over: Partial<DigestAsk> = {}): DigestAsk => ({
  id: "a1",
  title: "Referral for Designer at Stripe",
  kind: "referral",
  status: "asked",
  follow_ups: 0,
  next_action_on: "2026-12-06",
  contact: { id: "c1", full_name: "Priya Shah", company: "RIT" },
  ...over,
});
const base = { firstName: "Sam", today, hour: 7, asks: [], reconnect: [], dailyGoal: 5, siteUrl: "https://connect.example/" };

describe("buildDigest", () => {
  it("sends nothing on a quiet day", () => {
    expect(buildDigest(base)).toBeNull();
  });

  it("lists what's due with links into the app, in text and HTML", () => {
    const email = buildDigest({
      ...base,
      asks: [ask()],
      reconnect: [{ id: "c2", full_name: "Marcus Bell", company: null, next_touch_on: today }],
    })!;
    expect(email.text).toContain("Good morning, Sam.");
    expect(email.text).toContain("- Priya Shah · RIT: Follow up: Referral for Designer at Stripe (Overdue by 2 days)");
    expect(email.text).toContain("https://connect.example/contacts/c1?tab=asks");
    expect(email.text).toContain("- Marcus Bell: Check in (Due today)");
    expect(email.text).toContain("https://connect.example/settings#email");
    expect(email.text).toContain("Done it? https://connect.example/today/done?ask=a1");
    expect(email.html).toContain("https://connect.example/today/done?contact=c2");
    expect(email.html).toContain('href="https://connect.example/today"');
    expect(email.html).toContain("Tuesday, December 8");
  });

  it("greets for the hour it's sent", () => {
    expect(buildDigest({ ...base, hour: 18, asks: [ask()] })!.text).toMatch(/^Good evening, Sam\./);
  });

  it("shows five rows per list and counts the rest", () => {
    const asks = Array.from({ length: 7 }, (_, i) => ask({ id: `a${i}`, contact: { id: `c${i}`, full_name: `Person ${i}`, company: null } }));
    const email = buildDigest({ ...base, asks })!;
    expect(email.text).toContain("Asks due (7)");
    expect(email.text).toContain("and 2 more");
    expect(email.text).not.toContain("Person 5");
  });

  it("escapes names and titles in the HTML", () => {
    const email = buildDigest({ ...base, asks: [ask({ title: '<img src=x onerror="alert(1)">' })] })!;
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});

describe("digestSubject", () => {
  it("leads with the most pressing thing", () => {
    expect(digestSubject({ asks: [ask({ status: "planned" })], reconnect: [] })).toBe("Send your ask to Priya Shah today");
    expect(
      digestSubject({ asks: [ask()], reconnect: [{ id: "c2", full_name: "Marcus Bell", company: null, next_touch_on: today }] }),
    ).toBe("Follow up with Priya Shah, and 1 more thing due today");
    expect(digestSubject({ asks: [], reconnect: [{ id: "c2", full_name: "Marcus Bell", company: null, next_touch_on: today }] })).toBe(
      "Check in with Marcus Bell today",
    );
  });
});

describe("escapeHtml", () => {
  it("escapes the five special characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
