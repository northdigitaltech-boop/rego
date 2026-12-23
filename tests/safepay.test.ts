import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { dueNow, listingOf, priceRooms, quoteBooking, unitsBetween } from "@/lib/safepay/price";
import { verifySafepaySignature } from "@/lib/safepay/signature";

const sign = (body: string, secret: string) => createHmac("sha512", secret).update(body).digest("hex");

describe("webhook signature", () => {
  const body = '{"type":"payment.succeeded","data":{"amount":45000}}';
  it("accepts Safepay's signature, and the old secret while rotating", () => {
    expect(verifySafepaySignature(body, sign(body, "new"), ["new"])).toBe(true);
    expect(verifySafepaySignature(body, sign(body, "old"), ["new", "old"])).toBe(true);
    expect(verifySafepaySignature(body.replace(":", ": "), sign(body, "new"), ["new"])).toBe(true);
  });
  it("refuses everything else", () => {
    expect(verifySafepaySignature(body.replace("45000", "1"), sign(body, "new"), ["new"])).toBe(false);
    expect(verifySafepaySignature(body, sign(body, "wrong"), ["new"])).toBe(false);
    expect(verifySafepaySignature(body, null, ["new"])).toBe(false);
    expect(verifySafepaySignature(body, "", ["new"])).toBe(false);
    expect(verifySafepaySignature(body, sign(body, "new"), [])).toBe(false);
    expect(verifySafepaySignature("not json", sign("not json", "new"), ["new"])).toBe(false);
  });
});

const ROOMS = [
  { id: "std", name: "Standard", price: 10000 },
  { id: "suite", name: "Royal Suite", price: 50000 },
];
const stay = (x = {}) => ({ check_in: "2027-01-10", check_out: "2027-01-12", rooms: 1, room_name: "1× Royal Suite", ...x });

describe("pricing rooms", () => {
  it("adds up rooms and nights", () => {
    expect(priceRooms(stay({ rooms: 3, room_name: "2× Standard, 1× Royal Suite" }), [{ room_id: "suite", units: 1 }, { room_id: "std", units: 2 }], ROOMS)).toBe(140000);
  });
  it("will not price a suite as a standard room", () => {
    expect(priceRooms(stay(), [{ room_id: "std", units: 1 }], ROOMS)).toBeNull();
  });
  it("will not price without lines, dates, or with a room from elsewhere", () => {
    expect(priceRooms(stay(), [], ROOMS)).toBeNull();
    expect(priceRooms(stay({ check_out: null }), [{ room_id: "suite", units: 1 }], ROOMS)).toBeNull();
    expect(priceRooms(stay({ rooms: 2 }), [{ room_id: "suite", units: 1 }], ROOMS)).toBeNull();
    expect(priceRooms(stay(), [{ room_id: "other", units: 1 }], ROOMS)).toBeNull();
    expect(priceRooms(stay(), [{ room_id: "suite", units: 0.1 }], ROOMS)).toBeNull();
  });
});

/** A stand-in for the database: every select on a table gives its rows. */
const db = (t: Record<string, unknown[]>) =>
  ({
    from: (name: string) => {
      const q: Record<string, unknown> = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: (t[name] ?? [])[0] ?? null }),
        then: (ok: (v: unknown) => unknown) => ok({ data: t[name] ?? [] }),
      };
      return q;
    },
  }) as never;

const PKG = { id: "p", owner_email: "own@x.pk", price_per_person: 45000, accepted_payment_methods: ["online"] };
const TOUR = { id: "11111111-2222-3333-4444-555555555555", item_type: "package", item_id: "p", owner_email: "Own@x.pk", guests: 2, total_price: 90000, status: "accepted", payment_status: "unpaid", item_title: "Skardu" };

describe("quoting a booking", () => {
  it("charges the provider's price", async () => {
    const r = await quoteBooking(db({ tour_packages: [PKG] }), "tour_bookings", TOUR);
    expect(r).toMatchObject({ ok: true, quote: { total: 90000, dueNow: 90000, providerEmail: "own@x.pk", reference: "SGB-11111111" } });
  });
  it("takes the advance the provider set, ignoring what the booking says", async () => {
    const r = await quoteBooking(db({ tour_packages: [{ ...PKG, require_advance_payment: true, advance_payment_percentage: 30 }] }), "tour_bookings", { ...TOUR, advance_amount: 1 });
    expect(r).toMatchObject({ ok: true, quote: { total: 90000, dueNow: 27000 } });
  });
  it.each([
    ["a lowered price", { total_price: 1 }, {}, "price_changed"],
    ["fewer people paid than priced", { guests: 3 }, {}, "price_changed"],
    ["no people", { guests: 0 }, {}, "cannot_price"],
    ["another provider's name", { owner_email: "me@x.pk" }, {}, "listing_missing"],
    ["a provider who does not take cards", {}, { accepted_payment_methods: ["bank_transfer"] }, "not_accepted"],
    ["a cancelled booking", { status: "cancelled" }, {}, "not_active"],
    ["a paid booking", { payment_status: "paid" }, {}, "already_paid"],
    ["a company guide", { item_type: "guide" }, {}, "not_supported"],
  ])("refuses %s", async (_n, b, l, why) => {
    expect(await quoteBooking(db({ tour_packages: [{ ...PKG, ...l }] }), "tour_bookings", { ...TOUR, ...b })).toEqual({ ok: false, why });
  });
  it("never charges more than today's price", async () => {
    expect(await quoteBooking(db({ tour_packages: [PKG] }), "tour_bookings", { ...TOUR, total_price: 120000 })).toMatchObject({ ok: true, quote: { total: 90000 } });
  });
  it("prices a guide by the service chosen, and refuses a service with no id", async () => {
    const g = { id: "g", owner_email: "own@x.pk", price_per_day: 3000, accepted_payment_methods: ["online"] };
    const b = { ...TOUR, item_type: undefined, guide_id: "g", service_id: "s", start_date: "2027-01-01", end_date: "2027-01-04", total_price: 24000 };
    expect(await quoteBooking(db({ tour_guides: [g], guide_services: [{ price: 8000 }] }), "guide_bookings", b)).toMatchObject({ ok: true, quote: { total: 24000 } });
    expect(await quoteBooking(db({ tour_guides: [g] }), "guide_bookings", { ...b, service_id: null, service_title: "Summit", total_price: 9000 })).toEqual({ ok: false, why: "cannot_price" });
  });
});

describe("small sums", () => {
  it("counts days like the booking pages", () => {
    expect(unitsBetween("2027-01-10", "2027-01-12")).toBe(2);
    expect(unitsBetween("2027-01-10", null)).toBe(1);
    expect(unitsBetween("2027-01-12", "2027-01-10")).toBe(1);
  });
  it("ignores a nonsense advance", () => {
    expect(dueNow(1000, { require_advance_payment: true, advance_payment_percentage: 100 })).toBe(1000);
    expect(dueNow(1000, { require_advance_payment: false, advance_payment_percentage: 30 })).toBe(1000);
  });
  it("finds the listing", () => {
    expect(listingOf("transport_bookings", { listing_type: "rental", item_id: "r" })).toEqual({ table: "rental_vehicles", id: "r" });
    expect(listingOf("bookings", { hotel_id: null })).toBeNull();
  });
});

describe("secrets", () => {
  it("keeps the server files out of the browser", () => {
    for (const f of ["config", "api", "settle", "request"]) expect(readFileSync(`src/lib/safepay/${f}.ts`, "utf8")).toContain('import "server-only"');
    for (const f of ["src/lib/online-payments.ts", "src/components/payments/payment-panel.tsx", "src/components/payments/pay-now-button.tsx", "src/components/payments/payment-return.tsx"]) {
      expect(readFileSync(f, "utf8")).not.toMatch(/lib\/safepay\/(config|api|settle|request)|SAFEPAY_|SERVICE_ROLE/);
    }
  });
});
