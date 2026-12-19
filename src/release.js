import generated from "./release.generated.json";

export const MILL_VERSION = generated.version;
export const RELEASES_URL =
  "https://github.com/jaykumargori/aartha-mill-releases/releases";
export const releaseNotes = generated.releases.map((release) => ({
  version: release.version,
  date: new Date(release.date + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
  notes: release.notes.map((note) => `${note.kind} · ${note.text}`),
}));
