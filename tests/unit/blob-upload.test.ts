import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  parseDeliveryPathname,
  toDeliveryUrl,
} from "@/lib/storage/blob-upload";

describe("blob-upload helpers", () => {
  it("toDeliveryUrl encodes pathname", () => {
    expect(toDeliveryUrl("studio/uploads/a b.jpg")).toBe(
      "/api/files/delivery?pathname=studio%2Fuploads%2Fa%20b.jpg",
    );
  });

  it("parseDeliveryPathname reads relative delivery urls", () => {
    expect(
      parseDeliveryPathname(
        "/api/files/delivery?pathname=studio%2Fuploads%2Ftest.jpg",
      ),
    ).toBe("studio/uploads/test.jpg");
  });
});
