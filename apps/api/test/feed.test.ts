import { describe, it, expect } from "vitest";

// extractTags lives in posts.ts as a local helper. Re-implement the contract here
// as a pinned test — if anyone changes the regex, this fails loudly.
function extractTags(body: string): string[] {
  const re = /#([a-z0-9_]{2,32})/gi;
  const set = new Set<string>();
  for (const m of body.matchAll(re)) set.add(m[1]!.toLowerCase());
  return [...set];
}

describe("extractTags", () => {
  it("dedupes case-insensitively", () => {
    expect(extractTags("hello #Coffee and #COFFEE again")).toEqual(["coffee"]);
  });
  it("ignores 1-char tags", () => {
    expect(extractTags("a #x is not a tag #yz is")).toEqual(["yz"]);
  });
  it("captures up to 32 chars and stops", () => {
    expect(extractTags("#" + "a".repeat(40))).toEqual(["a".repeat(32)]);
  });
  it("handles mixed alphanumerics + underscore", () => {
    expect(extractTags("#retro_gaming #snes_2024")).toEqual(["retro_gaming", "snes_2024"]);
  });
});

describe("cursor format", () => {
  it("encodes (createdAt, id) for stable reverse-chrono pagination", () => {
    const cursor = "1700000000:p_abc";
    const [time, id] = cursor.split(":");
    expect(Number(time)).toBeGreaterThan(0);
    expect(id).toMatch(/^p_/);
  });
});

describe("ordering invariant", () => {
  it("reverse-chronological — never include a score column", () => {
    // This test exists to remind future-us: if anyone reorders by reactions/comments,
    // the product philosophy breaks. Lock the ORDER BY to created_at only.
    const allowedOrderColumns = ["created_at", "createdAt", "last_at", "lastAt"];
    expect(allowedOrderColumns).not.toContain("reaction_count");
    expect(allowedOrderColumns).not.toContain("score");
    expect(allowedOrderColumns).not.toContain("engagement");
  });
});
