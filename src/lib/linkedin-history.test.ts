import { describe, expect, it } from "vitest";
import { historyKey, historySummary, inviteTime, parseLinkedInHistory } from "./linkedin-history";

const ME = "https://www.linkedin.com/in/sam-lee";
const PRIYA = "https://www.linkedin.com/in/priya-shah";
const MARCUS = "https://www.linkedin.com/in/marcus-bell";

const messages = `"CONVERSATION ID","CONVERSATION TITLE","FROM","SENDER PROFILE URL","TO","RECIPIENT PROFILE URLS","DATE","SUBJECT","CONTENT","FOLDER","ATTACHMENTS"
"c1","","Sam Lee","${ME}","Priya Shah","${PRIYA}","2026-11-20 10:00:00 UTC","","Hi Priya, secret text","INBOX",""
"c1","","Sam Lee","${ME}/","Priya Shah","${PRIYA}","2026-11-20 11:00:00 UTC","","Following up","INBOX",""
"c1","","Priya Shah","${PRIYA}","Sam Lee","${ME}","2026-11-21 09:00:00 UTC","","Sure!","INBOX",""
"c2","","Marcus Bell","${MARCUS}","Sam Lee","${ME}","2026-11-01 09:00:00 UTC","","Hello","ARCHIVE",""
"c3","Sponsored","Acme Recruiting","","Sam Lee","${ME}","2026-11-02 09:00:00 UTC","","Ad","INBOX",""`;

const invitations = `From,To,Sent At,Message,Direction,inviterProfileUrl,inviteeProfileUrl
Sam Lee,Priya Shah,"11/10/26, 8:38 PM","Hi Priya, a note",OUTGOING,${ME},${PRIYA}
Marcus Bell,Sam Lee,"9/4/26, 9:05 AM",,INCOMING,${MARCUS},${ME}`;

describe("parseLinkedInHistory", () => {
  const r = parseLinkedInHistory([
    { name: "messages.csv", text: messages },
    { name: "Invitations.csv", text: invitations },
  ]);

  it("groups messages per person, conversation and day, with direction", () => {
    const msgs = r.events.filter((e) => e.kind === "messages");
    expect(msgs).toEqual([
      { kind: "messages", url: PRIYA, day: "2026-11-20", at: "2026-11-20T11:00:00Z", sent: 2, received: 0, conversation: "c1" },
      { kind: "messages", url: PRIYA, day: "2026-11-21", at: "2026-11-21T09:00:00Z", sent: 0, received: 1, conversation: "c1" },
      { kind: "messages", url: MARCUS, day: "2026-11-01", at: "2026-11-01T09:00:00Z", sent: 0, received: 1, conversation: "c2" },
    ]);
    expect(r.skipped).toBe(1); // the sponsored message
  });

  it("reads invitations both ways", () => {
    expect(r.events.filter((e) => e.kind === "invite")).toEqual([
      { kind: "invite", url: PRIYA, day: "2026-11-10", at: "2026-11-10T20:38:00.000Z", direction: "sent" },
      { kind: "invite", url: MARCUS, day: "2026-09-04", at: "2026-09-04T09:05:00.000Z", direction: "received" },
    ]);
    expect(r.used).toEqual(["messages.csv", "Invitations.csv"]);
  });

  it("never keeps message text or invitation notes", () => {
    expect(JSON.stringify(r)).not.toMatch(/secret text|a note|Sure!/);
  });

  it("ignores files that aren't LinkedIn history", () => {
    expect(parseLinkedInHistory([{ name: "x.csv", text: "a,b\n1,2" }]).used).toEqual([]);
  });
});

it("inviteTime handles 12 AM/PM and bad dates", () => {
  expect(inviteTime("1/2/26, 12:05 AM")).toBe("2026-01-02T00:05:00.000Z");
  expect(inviteTime("1/2/26, 12:05 PM")).toBe("2026-01-02T12:05:00.000Z");
  expect(inviteTime("2/31/26, 1:00 PM")).toBeNull();
});

it("historyKey is stable and historySummary reads well", () => {
  const e = { kind: "messages" as const, url: PRIYA, day: "2026-11-20", at: "x", sent: 2, received: 1, conversation: "c1" };
  expect(historyKey(e)).toBe("li-msg:c1:priya-shah:2026-11-20");
  expect(historySummary(e)).toBe("LinkedIn messages (2 sent, 1 received)");
});
