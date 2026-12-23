"use client";

import * as React from "react";

/* One broken section must not take the admin panel down with it. Without this,
   a single row with a missing column in, say, Activities replaced the whole
   screen with "Application error" — menu included. Give it `key={tab}` so
   opening another section starts clean. */
export class SectionBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[admin] section failed to render:", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="rounded-2xl border border-border bg-white p-6 sm:p-8">
        <p className="font-display text-lg font-semibold text-forest-900">This section could not be shown</p>
        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
          The rest of the panel still works. If trying again does not help, send this line to your developer:
        </p>
        <code className="mt-3 block overflow-x-auto rounded-lg bg-muted px-3 py-2 text-xs text-forest-900">
          {this.state.error.message}
        </code>
        <button
          type="button"
          onClick={() => this.setState({ error: null })}
          className="mt-4 h-10 rounded-lg bg-forest-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-forest-700"
        >
          Try again
        </button>
      </div>
    );
  }
}
