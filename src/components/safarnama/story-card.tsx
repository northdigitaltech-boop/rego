import Link from "next/link";
import { MapPin, CalendarDays, BookOpen, Eye, MessageCircle, BadgeCheck } from "lucide-react";

import { StoryActions } from "@/components/safarnama/story-actions";
import { travelTypeLabel, makePreview, type StoryRow } from "@/lib/safarnama";
import { tidyName, tidyPlace } from "@/lib/display-text";
import { photo } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/user-avatar";

function fmtDate(d: string | null): string {
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

/** "1 View" / "19 Views" — never "1 Views". */
function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`;
}

export function StoryCard({ story: s }: { story: StoryRow }) {
  /* No stock photo and no generated face when a writer added neither: photo()
     draws the "no photo yet" panel and the avatar falls back to initials. */
  const cover = s.cover_image || (s.gallery && s.gallery[0]) || "";
  const author = tidyName(s.author_name) || "Traveller";
  // Even a stored preview can contain Markdown, so clean both paths.
  const preview = makePreview(s.preview || s.story || "", 160);

  return (
    /* Lift on hover for pointers; a subtle press-in on tap for touch, where
       there is no hover state to give feedback. */
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-premium active:scale-[0.99] motion-reduce:transform-none">
      <Link prefetch={false} href={`/safarnama/${s.id}`} className="relative block h-44 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo(cover, 500)} alt={s.title} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-900/50 to-transparent" />
        {s.travel_type && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-forest-700">
            {travelTypeLabel(s.travel_type)}
          </span>
        )}
        {s.featured && (
          <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-forest-700">
            Featured
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        {/* Author */}
        <div className="flex items-center gap-2">
          {s.author_avatar ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={photo(s.author_avatar, 96)} alt="" loading="lazy" decoding="async" className="h-7 w-7 rounded-full object-cover" />
          ) : (
            <UserAvatar email={s.id} name={author} size={28} />
          )}
          <span className="flex items-center gap-1 text-xs font-semibold text-forest">
            {author}
            {s.verified && <BadgeCheck className="h-3.5 w-3.5 text-gold" />}
          </span>
        </div>

        <Link prefetch={false} href={`/safarnama/${s.id}`} className="mt-2">
          <h3 className="line-clamp-2 font-display text-base font-semibold leading-snug text-forest-800 group-hover:text-forest-600">
            {tidyName(s.title)}
          </h3>
        </Link>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {s.destination && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {tidyPlace(s.destination)}
            </span>
          )}
          {s.trip_date && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" /> {fmtDate(s.trip_date)}
            </span>
          )}
        </div>

        {/* Stories are written in Markdown — flatten it so the card shows a
            sentence rather than "# My 7-Day Adventure" and "**Destination:**". */}
        {preview && (
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
            {preview}
          </p>
        )}

        {/* Meta — labelled, because a bare "19 💬 1" means nothing on a
            first visit. Singular/plural so "1 Comments" never appears. */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5" /> {s.reading_time} min read
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" /> {s.views} {plural(s.views, "view")}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageCircle className="h-3.5 w-3.5" /> {s.comments}{" "}
            {plural(s.comments, "comment")}
          </span>
        </div>

        {/* Footer actions */}
        <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3">
          <StoryActions storyId={s.id} title={s.title} initialLikes={s.likes} compact />
          <Link prefetch={false} href={`/safarnama/${s.id}`} className="text-sm font-semibold text-forest-600 group-hover:text-forest-800">
            Read story
          </Link>
        </div>
      </div>
    </article>
  );
}
