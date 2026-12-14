import { describe, expect, it } from "vitest";

import { clickEvent, gaEvent, pathEvent } from "@/lib/ga-events";

/* Analytics events must carry labels only — never what a visitor typed or
   a number they dialled — and must never throw. */

describe("pathEvent", () => {
  it("names a listing view by its uuid, also from a pretty URL", () => {
    const id = "57d8e84e-3aeb-4cc1-b939-859525b060f8";
    expect(pathEvent(`/listings/${id}`)).toEqual({ name: "view_item", params: { item_id: id } });
    expect(pathEvent(`/listings/special-booking-skardu-${id}`)).toEqual({ name: "view_item", params: { item_id: id } });
    expect(pathEvent("/listings/not-a-uuid")).toBeNull();
    expect(pathEvent("/listings")).toBeNull();
  });

  it("names destination and destination+service views", () => {
    expect(pathEvent("/destinations/skardu")).toEqual({ name: "destination_view", params: { destination: "skardu" } });
    expect(pathEvent("/destinations/skardu/hotels")).toEqual({
      name: "destination_view",
      params: { destination: "skardu", service: "hotels" },
    });
    expect(pathEvent("/destinations")).toBeNull();
    expect(pathEvent("/dashboard")).toBeNull();
  });
});

describe("clickEvent", () => {
  it("recognises call and WhatsApp links without reading the number", () => {
    expect(clickEvent({ href: "tel:+923173045038" })).toBe("phone_click");
    expect(clickEvent({ href: "https://wa.me/923173045038?text=Hi" })).toBe("whatsapp_click");
    expect(clickEvent({ href: "https://api.whatsapp.com/send?phone=1" })).toBe("whatsapp_click");
  });

  it("uses an explicit data-ga name, and ignores unsafe ones", () => {
    expect(clickEvent({ href: "/x", dataGa: "contact_provider" })).toBe("contact_provider");
    expect(clickEvent({ href: "/x", dataGa: "Bad Name!" })).toBeNull();
  });

  it("ignores ordinary links", () => {
    expect(clickEvent({ href: "/destinations/skardu" })).toBeNull();
    expect(clickEvent({ href: "https://example.org/wa.me/" })).toBeNull();
    expect(clickEvent({})).toBeNull();
  });
});

describe("gaEvent", () => {
  it("does nothing, and does not throw, outside a browser", () => {
    expect(() => gaEvent("booking_completed", { service: "hotels" })).not.toThrow();
  });
});
