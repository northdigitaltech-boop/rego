"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Sparkles,
  UserRound,
  TicketCheck,
  Bell,
  X,
  MessageSquare,
} from "lucide-react";

import { type NotificationRow } from "@/lib/notifications";
import { cn } from "@/lib/utils";
import { useScrollLock } from "@/lib/use-scroll-lock";

/** Latest message per booking, as already computed by the navbar. */
export interface BottomNavMessage {
  id: string;
  who: string;
  text: string;
  time: string;
}

interface MobileBottomNavigationProps {
  /** Signed-in state — notifications/messages need an account. */
  signedIn: boolean;
  /** Where an unauthenticated tap should send the user. */
  signInHref: string;
  /** Unread counts from the existing hooks/queries (never fabricated). */
  notificationCount: number;
  messageCount: number;
  /** Data already loaded by the navbar — passed down, never re-fetched. */
  notifications: NotificationRow[];
  messages: BottomNavMessage[];
  isMessageUnread: (bookingId: string) => boolean;
  timeAgo: (iso: string) => string;
  /** Existing handlers, reused as-is. */
  onOpenNotification: (n: NotificationRow) => void;
  onOpenMessage: (bookingId: string) => void;
  onOpenBookingStatus: () => void;
  /** The recommendations control (existing RecommendationsBell in sheet mode). */
  recommendationsSlot: React.ReactNode;
  /** Account tab: dashboard (signed in) or sign-in page. */
  accountHref: string;
  accountAvatar?: string | null;
  accountInitial?: string | null;
  accountName?: string | null;
}

/** Slightly lighter than default — reads crisp and premium at 28px. */
const ICON_STROKE = 1.75;

/** Cap the badge like native apps do. */
function badge(n: number): string {
  return n > 99 ? "99+" : String(n);
}

/**
 * Fixed, icon-only bottom navigation for phones/tablets (hidden from `xl` up,
 * matching the breakpoint where this project switches to the desktop navbar).
 * Mirrors the five quick actions that used to sit in the mobile menu:
 * Favorites · Recommendations · Booking Status · Notifications · Messages.
 */
export function MobileBottomNavigation({
  signedIn,
  signInHref,
  notificationCount,
  messageCount,
  notifications,
  messages,
  isMessageUnread,
  timeAgo,
  onOpenNotification,
  onOpenMessage,
  onOpenBookingStatus,
  recommendationsSlot,
  accountHref,
  accountAvatar,
  accountInitial,
  accountName,
}: MobileBottomNavigationProps) {
  const pathname = usePathname();
  const [sheet, setSheet] = React.useState<null | "notifications" | "messages">(null);
  const hidden = useHideOnScrollDown(sheet !== null);

  const accountActive =
    pathname === accountHref || pathname.startsWith("/dashboard") || pathname.startsWith("/portal");

  return (
    <>
      <nav
        aria-label="Quick actions"
        className={cn(
          /* pointer-events-auto: this bar is rendered inside the <header>, which
             is click-through (pointer-events-none) so the gap around the
             floating navbar does not block the page. Without re-enabling it
             here, every tap on this bar fell through to the page below. */
          "pointer-events-auto fixed inset-x-3 z-[100] mx-auto max-w-md xl:hidden",
          /* A floating, fully rounded bar — the same forest green as the top
             navbar, lifted off the edge with a soft shadow. */
          "rounded-full border border-white/10 bg-forest-800/95 backdrop-blur-xl supports-[backdrop-filter]:bg-forest-800/90",
          "shadow-[0_10px_30px_-10px_rgba(0,42,33,0.6)]",
          // Slides away on scroll down, returns on scroll up.
          "transition-transform duration-300 ease-out will-change-transform",
          hidden ? "translate-y-[calc(100%+env(safe-area-inset-bottom)+1.5rem)]" : "translate-y-0"
        )}
        /* Sits 12px above the bottom edge, plus the phone's home-indicator
           area where there is one. */
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 0.75rem)" }}
      >
        <ul className="flex h-14 items-stretch justify-between px-2">
          {/* 2 — Recommendations (existing bell, sheet mode) */}
          <Item>
            <span className={cn(itemClass, idleClass)}>{recommendationsSlot}</span>
          </Item>

          {/* 3 — Booking Status */}
          <Item>
            <button
              type="button"
              onClick={onOpenBookingStatus}
              aria-label="Booking Status"
              className={cn(itemClass, idleClass)}
            >
              <TicketCheck className="h-7 w-7" strokeWidth={ICON_STROKE} />
            </button>
          </Item>

          {/* 4 — Notifications */}
          <Item>
            <NavButton
              label="Notifications and messages"
              count={notificationCount + messageCount}
              active={sheet === "notifications"}
              signedIn={signedIn}
              signInHref={signInHref}
              /* Tap again to close, like a native tab. */
              onClick={() => setSheet((s) => (s === "notifications" ? null : "notifications"))}
            >
              <Bell className="h-7 w-7" strokeWidth={ICON_STROKE} />
            </NavButton>
          </Item>

          {/* Account — avatar, opens the dashboard (or sign-in). Messages
              now live in the notifications sheet above. */}
          <Item>
            <Link
              href={accountHref}
              aria-label={accountName ? `My account (${accountName})` : "Sign in or create account"}
              aria-current={accountActive ? "page" : undefined}
              className={cn(itemClass, accountActive ? activeClass : idleClass)}
            >
              {accountActive && <ActiveBar />}
              <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-gradient-gold font-display text-sm font-bold text-forest-900 ring-2 ring-white/20">
                {accountAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={accountAvatar} alt="" className="h-full w-full object-cover" />
                ) : accountInitial ? (
                  accountInitial
                ) : (
                  <UserRound className="h-5 w-5" strokeWidth={ICON_STROKE} />
                )}
              </span>
            </Link>
          </Item>
        </ul>
      </nav>

      {sheet && (
        <Sheet
          title={sheet === "notifications" ? "Notifications & messages" : "Messages"}
          onClose={() => setSheet(null)}
        >
          {!signedIn ? (
            <SignedOut
              href={signInHref}
              what={sheet === "notifications" ? "notifications" : "messages"}
              onGo={() => setSheet(null)}
            />
          ) : sheet === "notifications" ? (
            notifications.length === 0 && messages.length === 0 ? (
              <Empty>No notifications or messages yet.</Empty>
            ) : (
              <>
                {messages.length > 0 && <SheetHeading>Messages</SheetHeading>}
                {messages.map((m) => {
                const unread = isMessageUnread(m.id);
                return (
                  <button
                    key={m.id}
                    onClick={() => {
                      onOpenMessage(m.id);
                      setSheet(null);
                    }}
                    className={cn(rowClass, unread && "bg-forest-50/40")}
                  >
                    <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest-50 text-forest-600">
                      <MessageSquare className="h-4 w-4" />
                      {unread && (
                        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={cn("truncate text-sm font-semibold text-forest", unread && "font-bold")}>
                          {m.who}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {timeAgo(m.time)}
                        </span>
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                        {m.text}
                      </span>
                    </span>
                  </button>
                );
                })}
                {notifications.length > 0 && messages.length > 0 && (
                  <SheetHeading>Notifications</SheetHeading>
                )}
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      onOpenNotification(n);
                      setSheet(null);
                    }}
                    className={cn(rowClass, !n.is_read && "bg-gold/5")}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold/15 text-gold">
                      <Bell className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={cn("truncate text-sm font-semibold text-forest", !n.is_read && "font-bold")}>
                          {n.title}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {timeAgo(n.created_at)}
                        </span>
                      </span>
                      {n.message && (
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                          {n.message}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </>
            )
          ) : messages.length === 0 ? (
            <Empty>No messages yet.</Empty>
          ) : (
            messages.map((m) => {
              const unread = isMessageUnread(m.id);
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    onOpenMessage(m.id);
                    setSheet(null);
                  }}
                  className={cn(rowClass, unread && "bg-forest-50/40")}
                >
                  <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest-50 text-forest-600">
                    <MessageSquare className="h-4 w-4" />
                    {unread && (
                      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-sm font-semibold text-forest", unread && "font-bold")}>
                        {m.who}
                      </span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {timeAgo(m.time)}
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                      {m.text}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </Sheet>
      )}
    </>
  );
}

/* ---------------- building blocks ---------------- */

const itemClass =
  "relative flex h-full w-full min-h-[48px] min-w-[48px] items-center justify-center rounded-full transition-[transform,color] duration-base ease-spring active:scale-90 active:duration-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-forest-800";
/* Snow-white icons on the forest-green bar; the active one goes fully opaque
   and is marked with the gold indicator bar. */
const idleClass = "text-white/80 hover:text-white";
const activeClass = "text-white";

function Item({ children }: { children: React.ReactNode }) {
  return <li className="flex flex-1 items-stretch px-1">{children}</li>;
}

/** Small indicator under the active icon. */
function ActiveBar() {
  return (
    <span
      aria-hidden
      /* Grows out from the centre when a tab becomes active, so the eye is
         led to what changed (staging), then settles (slow out). */
      /* A short gold bar under the icon: a top-edge line would be clipped by
         the bar's rounded ends. */
      /* Centred with auto margins, not a translate: the tab-bar-in animation
         owns `transform` and would cancel one. */
      className="tab-bar-in absolute inset-x-0 bottom-1.5 mx-auto h-[3px] w-5 rounded-full bg-gold"
    />
  );
}

/**
 * Hides the bar while scrolling down and brings it back on scroll up —
 * the standard native-app behaviour. Stays visible when a sheet is open,
 * near the top of the page, or when the user prefers reduced motion.
 */
function useHideOnScrollDown(locked: boolean): boolean {
  const [hidden, setHidden] = React.useState(false);
  const lastY = React.useRef(0);

  React.useEffect(() => {
    if (locked) {
      setHidden(false);
      return;
    }
    lastY.current = window.scrollY;
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY.current;
        // Ignore tiny jitter and iOS rubber-banding.
        if (Math.abs(delta) > 6) {
          // Always show near the very top of the page.
          setHidden(y > 80 && delta > 0);
          lastY.current = y;
        }
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [locked]);

  return hidden;
}

function NavButton({
  label,
  count,
  active,
  signedIn,
  signInHref,
  onClick,
  children,
}: {
  label: string;
  count: number;
  active: boolean;
  signedIn: boolean;
  signInHref: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  // Always opens the panel — signed-out users get a sign-in prompt *inside*
  // the sheet rather than being navigated away from the page they're on.
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-expanded={active}
      className={cn(itemClass, active ? activeClass : idleClass)}
    >
      {active && <ActiveBar />}
      <span className="relative">
        {children}
        {signedIn && count > 0 && (
          <span className="absolute -right-2 -top-1.5 grid h-4 min-w-[16px] place-items-center rounded-full border border-forest-800 bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
            {badge(count)}
          </span>
        )}
      </span>
    </button>
  );
}

function SheetHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="border-b border-border bg-muted/40 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
      {children}
    </p>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{children}</p>;
}

/** Shown inside the sheet when there's no session — never a redirect. */
function SignedOut({
  href,
  what,
  onGo,
}: {
  href: string;
  what: "notifications" | "messages";
  onGo: () => void;
}) {
  return (
    <div className="px-6 py-10 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-forest-50 text-forest-600">
        {what === "notifications" ? <Bell className="h-6 w-6" /> : <MessageSquare className="h-6 w-6" />}
      </span>
      <p className="mt-3 font-display text-base font-bold text-forest">
        Sign in to see your {what}
      </p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
        {what === "notifications"
          ? "Booking updates, road alerts and recommendations appear here once you're signed in."
          : "Messages with your hosts, guides and providers appear here once you're signed in."}
      </p>
      <Link
        href={href}
        onClick={onGo}
        className="mt-5 inline-flex items-center justify-center rounded-lg bg-gradient-forest px-5 py-2.5 text-sm font-semibold text-white"
      >
        Sign in
      </Link>
    </div>
  );
}

const rowClass =
  "flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-0 hover:bg-muted/50";

/** Bottom sheet rendered at <body> so nothing can clip it. */
function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // Pins the page (iOS included) and restores the scroll position on close.
  useScrollLock(true);

  if (!mounted) return null;

  return createPortal(
    <div
      className="backdrop-in fixed inset-0 z-[130] flex items-end bg-black/50 xl:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        /* Rises from the tab bar it was opened from, with a spring settle —
           the sheet reads as coming from the button, not appearing. */
        className="sheet-in max-h-[75vh] w-full overflow-hidden rounded-t-3xl bg-white shadow-premium-lg"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="font-display text-sm font-bold text-forest">{title}</p>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
}
