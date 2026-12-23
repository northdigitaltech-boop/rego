import { describe, expect, it } from "vitest";

import { cardLabel, tidyName, tidyPlace } from "@/lib/display-text";

describe("tidyName", () => {
  it("turns capitals into a readable name", () => {
    expect(tidyName("SOHAIL AHMED")).toBe("Sohail Ahmed");
    expect(tidyName("8 DAYS BY ROAD GROUP TRIP TO HUNZA SKARDU")).toBe("8 Days by Road Group Trip to Hunza Skardu");
    expect(tidyName("shabbir")).toBe("Shabbir");
  });

  it("leaves a deliberate spelling alone", () => {
    expect(tidyName("ByalaSkardu")).toBe("ByalaSkardu");
    expect(tidyName("Luckey palace Hotel skardu")).toBe("Luckey palace Hotel skardu");
  });

  it("keeps abbreviations and names with digits", () => {
    expect(tidyName("K2 BASE CAMP TREK")).toBe("K2 Base Camp Trek");
    expect(tidyName("PTDC MOTEL GB")).toBe("PTDC Motel GB");
    expect(tidyName("4X4 JEEP")).toBe("4X4 Jeep");
    expect(tidyName("K2")).toBe("K2");
  });

  it("handles nothing, and scripts without capitals", () => {
    expect(tidyName(null)).toBe("");
    expect(tidyName("  ")).toBe("");
    expect(tidyName("سکردو ہوٹل")).toBe("سکردو ہوٹل");
  });
});

describe("tidyPlace", () => {
  it("replaces emoji separators with a dot", () => {
    expect(tidyPlace("🏔️ Naran Valley 🏞️ Lulusar lake ⛰️ Babusar Top")).toBe("Naran Valley · Lulusar lake · Babusar Top");
  });
  it("treats bullets pasted from Word the same way", () => {
    expect(tidyPlace("\uf0d8 Naran Valley \uf0d8 Lulusar lake")).toBe("Naran Valley · Lulusar lake");
  });
  it("tidies capitals and keeps ordinary punctuation and digits", () => {
    expect(tidyPlace("HUNZA VALLEY")).toBe("Hunza Valley");
    expect(tidyPlace("Skardu, Gilgit-Baltistan")).toBe("Skardu, Gilgit-Baltistan");
    expect(tidyPlace("Sector G-9/4, Islamabad")).toBe("Sector G-9/4, Islamabad");
  });
  it("is empty for emoji only", () => {
    expect(tidyPlace("🏔️")).toBe("");
  });
});

describe("cardLabel", () => {
  it("drops a label that repeats the section", () => {
    expect(cardLabel("Tour Package")).toBeNull();
    expect(cardLabel("Transport service")).toBeNull();
    expect(cardLabel("Group Tour")).toBe("Group Tour");
  });
});
