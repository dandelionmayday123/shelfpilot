import { describe, expect, it } from "vitest";
import { validatePoolKeywords } from "@/lib/listing-queue/pool-utils";

describe("validatePoolKeywords", () => {
  const pool = ["Nike Belt", "gucci belt", "spiderman belt", "boys belt"];

  it("returns pool-canonical keywords in input order", () => {
    const result = validatePoolKeywords(
      ["nike belt", "gucci belt", "spiderman belt"],
      pool
    );

    expect(result.keywords).toEqual(["Nike Belt", "gucci belt", "spiderman belt"]);
    expect(result.dropped).toEqual([]);
  });

  it("case-insensitively dedupes and keeps first pool-canonical match", () => {
    const result = validatePoolKeywords(["Nike Belt", "nike belt"], pool);

    expect(result.keywords).toEqual(["Nike Belt"]);
    expect(result.dropped).toEqual([]);
  });

  it("drops non-pool keywords with non_pool_keyword reason", () => {
    const result = validatePoolKeywords(
      ["adjustable belt", "boys belt", "phantom ip belt"],
      pool
    );

    expect(result.keywords).toEqual(["boys belt"]);
    expect(result.dropped).toEqual([
      { term: "adjustable belt", reason: "non_pool_keyword" },
      { term: "phantom ip belt", reason: "non_pool_keyword" },
    ]);
  });

  it("skips empty strings", () => {
    const result = validatePoolKeywords(["", "  ", "boys belt"], pool);

    expect(result.keywords).toEqual(["boys belt"]);
    expect(result.dropped).toEqual([]);
  });
});
