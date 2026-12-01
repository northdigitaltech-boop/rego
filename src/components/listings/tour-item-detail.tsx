"use client";

import * as React from "react";
import { BookingTerms } from "@/components/bookings/booking-terms";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  MapPin,
  ShieldCheck,
  Check,
  X,
  ChevronLeft,
  CalendarRange,
  Users,
  Clock,
  Briefcase,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PaymentPanel } from "@/components/payments/payment-panel";
import { paymentConfigFrom } from "@/lib/payments";
import { useAuth } from "@/components/auth/auth-context";
import {
  type TourPackageRow,
  type TransportRow,
  type TourGuideRow,
  type TourCompanyRow,
} from "@/lib/tour-companies";
import {
  createTourBooking,
  tourBookingRef,
  hasAcceptedTourBooking,
} from "@/lib/tour-bookings";
import { ProfileGallery } from "@/components/listings/profile-gallery";
import { ReviewsSection } from "@/components/listings/reviews-section";
import { sendBookingNotification } from "@/lib/messages";
import {
  sendEmail,
  bookingConfirmedEmailToOwner,
  bookingStatusEmail,
} from "@/lib/email";
import {
  bool,
  num,
  savePendingBooking,
  signupHref,
  str,
  useResumeBooking,
} from "@/lib/pending-booking";
import { cn, formatPrice, photo } from "@/lib/utils";
import { hasRating } from "@/components/ui/rating";


type Kind = "package" | "transport" | "guide";

interface TourItemDetailProps {
  kind: Kind;
  pkg?: TourPackageRow;
  transport?: TransportRow;
  guide?: TourGuideRow;
  company: TourCompanyRow | null;
}

function daysBetween(a: string, b: string) {
  if (!a || !b) return 0;
  const d = (new Date(b).getTime() - new Date(a).getTime()) / 86400000;
  return d > 0 ? Math.round(d) : 0;
}

export function TourItemDetail({
  kind,
  pkg,
  transport,
  guide,
  company,
}: TourItemDetailProps) {
  const router = useRouter();
  const { user } = useAuth();

  // Normalized common fields
  const id =
    pkg?.id ?? transport?.id ?? guide?.id ?? "";
  const title = pkg?.title ?? transport?.name ?? guide?.name ?? "";
  const categoryLabel =
    kind === "package"
      ? pkg?.package_type
        ? `${pkg.package_type} Tour`
        : "Tour Package"
      : kind === "transport"
        ? transport?.vehicle_type ?? "Transport"
        : guide?.specialization
          ? `${guide.specialization} Guide`
          : "Tour Guide";
  const location =
    pkg?.destination ?? transport?.location ?? guide?.location ?? "Gilgit Baltistan";
  const rating = Number(
    pkg?.rating ?? transport?.rating ?? guide?.rating ?? 0
  );
  const reviews = pkg?.reviews ?? transport?.reviews ?? guide?.reviews ?? 0;
  const unitPrice =
    pkg?.price_per_person ?? transport?.price_per_day ?? guide?.price_per_day ?? 0;
  const unitLabel = kind === "package" ? "person" : "day";
  const ownerEmail =
    pkg?.owner_email ?? transport?.owner_email ?? guide?.owner_email ?? null;
  const companyId =
    pkg?.company_id ?? transport?.company_id ?? guide?.company_id ?? null;

  // Booking state
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [guests, setGuests] = React.useState(kind === "package" ? 2 : 1);
  const [custName, setCustName] = React.useState("");
  const [custPhone, setCustPhone] = React.useState("");
  const [custCity, setCustCity] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [booking, setBooking] = React.useState(false);
  const [booked, setBooked] = React.useState(false);
  const [bookedRef, setBookedRef] = React.useState("");
  const [bookedId, setBookedId] = React.useState("");
  const [bookError, setBookError] = React.useState("");

  React.useEffect(() => {
    if (user) setCustName((n) => n || user.name);
  }, [user]);

  const [canReview, setCanReview] = React.useState(false);
  React.useEffect(() => {
    if (user) hasAcceptedTourBooking(user.email, id).then(setCanReview);
    else setCanReview(false);
  }, [user, id]);

  const days = daysBetween(startDate, endDate) || 1;
  const total =
    kind === "package" ? unitPrice * guests : unitPrice * days;

  const handleBook = async () => {
    /* A tour booking needs a start date — checked before the sign-in step. */
    if (!startDate) {
      setBookError("Please choose your start date.");
      return;
    }
    if (!user) {
      /* Hold everything they typed, then send them to create an account. It
         replays itself when they come back — see useResumeBooking below. */
      savePendingBooking("tour", id, {
        startDate,
        endDate,
        guests,
        custName,
        custPhone,
        custCity,
        notes
      });
      router.push(signupHref(`/listings/${id}#book`));
      return;
    }
    setBookError("");
    setBooking(true);
    const { data, error } = await createTourBooking({
      company_id: companyId,
      item_type: kind,
      item_id: id,
      item_title: title,
      customer_email: user.email,
      customer_name: custName.trim() || user.name,
      customer_phone: custPhone.trim() || null,
      customer_city: custCity.trim() || null,
      notes: notes.trim() || null,
      owner_email: ownerEmail,
      start_date: startDate || null,
      end_date: endDate || null,
      guests,
      total_price: total,
    });
    setBooking(false);
    if (error) {
      setBookError(error.message);
      return;
    }
    const ref = data?.id ? tourBookingRef(data.id) : "";
    setBookedRef(ref);
    setBookedId(data?.id ?? "");
    setBooked(true);
    const fullName = custName.trim() || user.name;
    if (data?.id) {
      await sendBookingNotification({
        booking_id: data.id,
        customer_email: user.email,
        customer_name: fullName,
        customer_avatar: user.avatar,
        ref,
        summary: title,
      });
    }
    sendEmail(
      user.email,
      "Your Rego booking is confirmed",
      bookingStatusEmail({ name: fullName, hotel: title, ref, accepted: true })
    );
    if (ownerEmail) {
      sendEmail(
        ownerEmail,
        "New confirmed booking — Rego",
        bookingConfirmedEmailToOwner({
          hotel: title,
          ref,
          customer: fullName,
          customerPhone: custPhone.trim() || null,
          checkIn: startDate || null,
          checkOut: endDate || null,
        })
      );
    }
  };

  /* Replays the held form once they are back and signed in. Reading the
     snapshot also deletes it, so a refresh cannot book the same thing twice. */
  const resuming = useResumeBooking({
    kind: "tour",
    listingId: id,
    ready: Boolean(user),
    restore: (f) => {
      setStartDate(str(f.startDate));
      setEndDate(str(f.endDate));
      setGuests(num(f.guests, kind === "package" ? 2 : 1));
      setCustName(str(f.custName));
      setCustPhone(str(f.custPhone));
      setCustCity(str(f.custCity));
      setNotes(str(f.notes));
    },
    submit: () => void handleBook(),
  });

  /* Raw, unsized urls — ProfileGallery applies photo() itself. */
  const rawImages = [
    pkg?.image ?? transport?.image ?? guide?.image ?? "",
    ...(pkg?.images ?? transport?.images ?? (guide?.image ? [guide.image] : [])),
  ].filter(Boolean) as string[];


  return (
    <div className="bg-background">
      <div className="container-px pt-6">
        <Link
          href={`/categories/${kind === "package" ? "tours" : kind === "transport" ? "transport" : "guides"}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-forest-600 transition-colors hover:text-gold"
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </Link>
      </div>

      {/* ----------------------------------------------------------------
          Gallery — the same component hotels, homestays, hostels,
          restaurants and expeditions already use.

          The hand-rolled grid this replaces had two faults. Its
          thumbnails were a fixed h-40 inside rows sized by the tall main
          image, so the rows were taller than the tiles and left the gaps
          you could see between them. And the images were plain <img>
          tags — nothing opened, so a traveller could never look at a
          vehicle properly.

          ProfileGallery fixes both by being the one that was already
          right: a fixed-height grid with no gaps, and a full-screen
          lightbox with next/previous and a "view all" overlay. Passing
          RAW urls, because it calls photo() itself.
          ---------------------------------------------------------------- */}
      <div className="container-px mt-4">
        <ProfileGallery images={rawImages} title={title} />
      </div>

      {/* Title */}
      <div className="container-px mt-6">
        <span className="rounded-md bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-600">
          {categoryLabel}
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold text-forest sm:text-4xl">{title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {hasRating(rating, reviews) && (
          <span className="flex items-center gap-1 font-semibold text-forest">
            <Star className="h-4 w-4 fill-gold text-gold" />
            {rating.toFixed(1)}
            <span className="font-normal text-muted-foreground">({reviews} {reviews === 1 ? "review" : "reviews"})</span>
          </span>
          )}
          {company?.verified && (
            <span className="flex items-center gap-1 rounded-full bg-forest-50 px-2.5 py-0.5 text-xs font-semibold text-forest-600">
              <ShieldCheck className="h-3.5 w-3.5" /> Verified
            </span>
          )}
          <span className="flex items-center gap-1 text-muted-foreground">
            <MapPin className="h-4 w-4" /> {location}
          </span>
          {company && (
            <Link
              href={`/listings/${company.id}`}
              className="flex items-center gap-1 text-forest-600 hover:text-gold"
            >
              <Briefcase className="h-4 w-4" /> {company.name}
            </Link>
          )}
        </div>
      </div>

      <div className="container-px mt-8 grid gap-10 pb-16 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-8">
          {kind === "package" && pkg && <PackageBody pkg={pkg} />}
          {kind === "transport" && transport && <TransportBody t={transport} />}
          {kind === "guide" && guide && <GuideBody g={guide} />}
          <ReviewsSection
            itemId={id}
            canReview={canReview}
            ownerEmail={ownerEmail}
            providerName={title}
          />
        </div>

        {/* Booking sidebar */}
        <aside>
          <div className="sticky top-32 rounded-3xl border border-border/70 bg-card p-6 shadow-premium-lg">
            <p className="font-display text-2xl font-bold text-forest">
              {formatPrice(unitPrice)}
              <span className="text-sm font-normal text-muted-foreground"> / {unitLabel}</span>
            </p>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block rounded-lg border border-border px-3 py-2">
                  <span className="block text-xs font-semibold text-forest">
                    {kind === "package" ? "Start date" : "From"}
                  </span>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full bg-transparent text-sm text-forest focus:outline-none" />
                </label>
                <label className="block rounded-lg border border-border px-3 py-2">
                  <span className="block text-xs font-semibold text-forest">
                    {kind === "package" ? "End date" : "To"}
                  </span>
                  <input type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} className="w-full bg-transparent text-sm text-forest focus:outline-none" />
                </label>
              </div>
              <label className="block rounded-lg border border-border px-3 py-2">
                <span className="block text-xs font-semibold text-forest">
                  {kind === "package" ? "Persons" : "Guests"}
                </span>
                <input type="number" min={1} max={99} inputMode="numeric" value={guests || ""} onChange={(e) => { const v = parseInt(e.target.value, 10); setGuests(Number.isNaN(v) ? 0 : Math.min(99, Math.max(0, v))); }} onBlur={() => setGuests((g) => (g < 1 ? 1 : g))} placeholder={kind === "package" ? "Enter persons" : "Enter guests"} className="w-full bg-transparent text-sm text-forest focus:outline-none" />
              </label>
              <label className="block rounded-lg border border-border px-3 py-2">
                <span className="block text-xs font-semibold text-forest">Your name</span>
                <input value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Full name" className="w-full bg-transparent text-sm text-forest placeholder:text-muted-foreground focus:outline-none" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block rounded-lg border border-border px-3 py-2">
                  <span className="block text-xs font-semibold text-forest">Phone</span>
                  <input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="+92 3xx…" className="w-full bg-transparent text-sm text-forest placeholder:text-muted-foreground focus:outline-none" />
                </label>
                <label className="block rounded-lg border border-border px-3 py-2">
                  <span className="block text-xs font-semibold text-forest">City</span>
                  <input value={custCity} onChange={(e) => setCustCity(e.target.value)} placeholder="Lahore" className="w-full bg-transparent text-sm text-forest placeholder:text-muted-foreground focus:outline-none" />
                </label>
              </div>
              <label className="block rounded-lg border border-border px-3 py-2">
                <span className="block text-xs font-semibold text-forest">Special requests</span>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything to note…" className="w-full resize-none bg-transparent text-sm text-forest placeholder:text-muted-foreground focus:outline-none" />
              </label>
            </div>

            <div className="mt-4 flex justify-between border-t border-border pt-4 font-display text-base font-bold text-forest">
              <span>Total</span>
              <span>{formatPrice(total)}</span>
            </div>

            <BookingTerms />
            <Button variant="gold" size="lg" className="mt-4 w-full rounded-lg" onClick={handleBook} disabled={booking || resuming}>
              {resuming ? "Completing your booking…" : booking ? "Sending…" : booked ? "Booking confirmed ✓" : "Book now"}
            </Button>
            {bookError && <p className="mt-2 text-center text-sm text-red-600">{bookError}</p>}

            {booked && bookedId && (
              <div className="mt-4">
                <PaymentPanel
                  table="tour_bookings"
                  bookingId={bookedId}
                  reference={bookedRef}
                  providerName={company?.name || title}
                  summary={[title].filter(Boolean) as string[]}
                  total={total}
                  config={paymentConfigFrom(pkg as unknown as Record<string, unknown>)}
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ---- kind-specific bodies ---- */

function PackageBody({ pkg }: { pkg: TourPackageRow }) {
  /* Only what the operator ticked is shown, as ✓. These four flags default
     to false, so a false one means "not filled in" as often as "excluded" —
     drawing it as a struck-out ✕ told travellers the flagship 10-day tour
     had no accommodation, transport, guide or meals. Exclusions come only
     from the operator's own "Not included" list below. */
  const chips = [
    { label: "Accommodation", on: pkg.accommodation_included },
    { label: "Transport", on: pkg.transport_included },
    { label: "Guide", on: pkg.guide_included },
    { label: "Meals", on: pkg.meals_included },
  ].filter((c) => c.on);

  const upcoming = (pkg.available_dates ?? [])
    .filter((d) => d && d >= new Date().toISOString().slice(0, 10))
    .sort()
    .map(formatDatePk);

  return (
    <>
      <section>
        <h2 className="font-display text-xl font-bold text-forest">Overview</h2>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          {pkg.duration && <Info icon={Clock} text={pkg.duration} />}
          {(pkg.min_persons || pkg.max_persons) && (
            <Info icon={Users} text={`Group: ${pkg.min_persons ?? 1}–${pkg.max_persons ?? "any"} persons`} />
          )}
          {pkg.difficulty_level && <Info icon={Star} text={pkg.difficulty_level} />}
          {pkg.start_location && <Info icon={MapPin} text={`Pickup: ${pkg.start_location}`} />}
          {pkg.end_location && <Info icon={MapPin} text={`Drop-off: ${pkg.end_location}`} />}
        </div>
        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {chips.map((c) => (
              <span key={c.label} className="flex items-center gap-1 rounded-full bg-forest-50 px-3 py-1 text-xs font-medium text-forest-600">
                <Check className="h-3.5 w-3.5" /> {c.label} included
              </span>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-display text-xl font-bold text-forest">Itinerary</h2>
        {pkg.itinerary?.trim() ? (
          <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{pkg.itinerary}</p>
        ) : (
          /* Honest empty state instead of a blank page — and the operator is
             now required to fill this in before saving a package. */
          <p className="mt-3 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            The operator hasn&apos;t published the day-by-day plan yet. Send them a
            message or ask our helpline before booking.
          </p>
        )}
      </section>

      {upcoming.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-bold text-forest">Departure dates</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {upcoming.map((d) => (
              <span key={d} className="rounded-full border border-border bg-card px-3 py-1 text-sm font-medium text-forest">
                {d}
              </span>
            ))}
          </div>
        </section>
      )}

      {(pkg.included?.length || pkg.excluded?.length) ? (
        <section className="grid gap-4 sm:grid-cols-2">
          {pkg.included && pkg.included.length > 0 && (
            <ListCard title="What's included" items={pkg.included} good />
          )}
          {pkg.excluded && pkg.excluded.length > 0 && (
            <ListCard title="Not included" items={pkg.excluded} />
          )}
        </section>
      ) : null}

      {(pkg.cancellation_policy?.trim() || pkg.terms?.trim()) && (
        <section>
          <h2 className="font-display text-xl font-bold text-forest">Policies</h2>
          {pkg.cancellation_policy?.trim() && (
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              <strong className="text-forest">Cancellation:</strong> {pkg.cancellation_policy}
            </p>
          )}
          {pkg.terms?.trim() && (
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              <strong className="text-forest">Terms:</strong> {pkg.terms}
            </p>
          )}
        </section>
      )}
    </>
  );
}

/** 2026-12-05 → 05/12/2026 (Pakistan day-first order). */
function formatDatePk(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function TransportBody({ t }: { t: TransportRow }) {
  const specs: [string, string][] = [
    ["Type", t.vehicle_type ?? "—"],
    ["Model year", t.model_year ?? "—"],
    ["Seats", t.seats != null ? String(t.seats) : "—"],
    ["AC", t.ac ? "Yes" : "No"],
    ["Fuel", t.fuel_type ?? "—"],
    ["Driver", t.driver_included ? t.driver_name || "Included" : "Not included"],
    ["Price / trip", t.price_per_trip != null ? formatPrice(t.price_per_trip) : "—"],
    ["Availability", t.availability_status ?? "—"],
  ];
  return (
    <section>
      <h2 className="font-display text-xl font-bold text-forest">Vehicle details</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {specs.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border bg-card p-3">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{k}</p>
            <p className="font-semibold text-forest">{v}</p>
          </div>
        ))}
      </div>
      {t.areas && t.areas.length > 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          <span className="font-semibold text-forest">Available areas:</span> {t.areas.join(", ")}
        </p>
      )}
    </section>
  );
}

function GuideBody({ g }: { g: TourGuideRow }) {
  return (
    <section>
      <h2 className="font-display text-xl font-bold text-forest">About the guide</h2>
      {g.bio && <p className="mt-3 leading-relaxed text-muted-foreground">{g.bio}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Spec k="Specialization" v={g.specialization ? `${g.specialization} Guide` : "—"} />
        <Spec k="Experience" v={g.experience_years != null ? `${g.experience_years} yrs` : "—"} />
        <Spec k="Languages" v={(g.languages ?? []).join(", ") || "—"} />
      </div>
      {g.areas && g.areas.length > 0 && (
        <p className="mt-4 text-sm text-muted-foreground"><span className="font-semibold text-forest">Areas:</span> {g.areas.join(", ")}</p>
      )}
      {g.certifications && g.certifications.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {g.certifications.map((c) => (
            <span key={c} className="rounded-full bg-forest-50 px-2.5 py-1 text-xs font-medium text-forest-600">{c}</span>
          ))}
        </div>
      )}
    </section>
  );
}

function Info({ icon: Icon, text }: { icon: typeof Clock; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-forest">
      <Icon className="h-4 w-4 text-forest-600" /> {text}
    </span>
  );
}
function Spec({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{k}</p>
      <p className="font-semibold text-forest">{v}</p>
    </div>
  );
}
function ListCard({ title, items, good }: { title: string; items: string[]; good?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-premium">
      <h3 className="font-display text-base font-bold text-forest">{title}</h3>
      <ul className="mt-2 space-y-1.5 text-sm">
        {items.map((i) => (
          <li key={i} className="flex items-start gap-2 text-muted-foreground">
            <span className={cn("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full", good ? "bg-forest-50 text-forest-600" : "bg-red-50 text-red-500")}>
              {good ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
            </span>
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}
