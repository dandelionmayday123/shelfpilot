import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isSemanticResponseDebugEnabled,
  logSemanticListingResponse,
  shouldLogSemanticListingResponseOnParseFailure,
} from "@/lib/listing-queue/semantic-debug";

describe("semantic-response-debug", () => {
  const originalDebug = process.env.DEBUG_SEMANTIC_RESPONSE;
  const originalDump = process.env.DUMP_LLM_RAW_ON_PARSE_FAIL;

  afterEach(() => {
    if (originalDebug === undefined) {
      delete process.env.DEBUG_SEMANTIC_RESPONSE;
    } else {
      process.env.DEBUG_SEMANTIC_RESPONSE = originalDebug;
    }
    if (originalDump === undefined) {
      delete process.env.DUMP_LLM_RAW_ON_PARSE_FAIL;
    } else {
      process.env.DUMP_LLM_RAW_ON_PARSE_FAIL = originalDump;
    }
    vi.restoreAllMocks();
  });

  it("is disabled unless DEBUG_SEMANTIC_RESPONSE=true", () => {
    delete process.env.DEBUG_SEMANTIC_RESPONSE;
    expect(isSemanticResponseDebugEnabled()).toBe(false);

    process.env.DEBUG_SEMANTIC_RESPONSE = "true";
    expect(isSemanticResponseDebugEnabled()).toBe(true);
  });

  it("enables parse-failure dump via DEBUG_SEMANTIC_RESPONSE or DUMP_LLM_RAW_ON_PARSE_FAIL", () => {
    delete process.env.DEBUG_SEMANTIC_RESPONSE;
    delete process.env.DUMP_LLM_RAW_ON_PARSE_FAIL;
    expect(shouldLogSemanticListingResponseOnParseFailure()).toBe(false);

    process.env.DUMP_LLM_RAW_ON_PARSE_FAIL = "true";
    expect(shouldLogSemanticListingResponseOnParseFailure()).toBe(true);

    delete process.env.DUMP_LLM_RAW_ON_PARSE_FAIL;
    process.env.DEBUG_SEMANTIC_RESPONSE = "true";
    expect(shouldLogSemanticListingResponseOnParseFailure()).toBe(true);
  });

  it("logs finishReason and preview when full dump is off", () => {
    delete process.env.DEBUG_SEMANTIC_RESPONSE;
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    logSemanticListingResponse({
      label: "semantic-listing",
      text: '{"titleListing":"hola"}',
      finishReason: "stop",
      fullDump: false,
    });

    expect(logSpy).toHaveBeenCalled();
    const output = logSpy.mock.calls.map((c) => String(c[0])).join("\n");
    expect(output).toContain("[LLM RESPONSE — semantic-listing]");
    expect(output).toContain("finishReason: stop");
    expect(output).toContain("textLength: 23");
    expect(output).toContain("preview");
    expect(output).not.toContain("--- raw text ---");
  });

  it("logs full raw text when DEBUG_SEMANTIC_RESPONSE is enabled", () => {
    process.env.DEBUG_SEMANTIC_RESPONSE = "true";
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    logSemanticListingResponse({
      label: "semantic-listing",
      text: '{"titleListing":"full dump"}',
      finishReason: "length",
    });

    const output = logSpy.mock.calls.map((c) => String(c[0])).join("\n");
    expect(output).toContain("--- raw text ---");
    expect(output).toContain('{"titleListing":"full dump"}');
    expect(output).toContain("finishReason: length");
  });
});
