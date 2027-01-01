import type { Count, Facets, Video, VideoInput } from "../../shared/types.ts";
import { today } from "./dates.ts";
import { sortMoves } from "./rail.ts";

/** The value of the select option that asks for a new name. */
export const ADD_NEW_TAG_VALUE = "__ADD_NEW__";

export type DraftMove = {
  id: string;
  selectedMove: string;
  newMoveName: string;
  timestamp: string;
};

export type VideoDraft = {
  selectedDanceType: string;
  danceName: string;
  date: string;
  description: string;
  selectedClassLevel: string;
  newClassLevel: string;
  selectedEvent: string;
  newEvent: string;
  moves: DraftMove[];
};

/** Source for both the inputs' `pattern` attribute, which the browser anchors itself, and the checks below. */
export const TIMESTAMP_PATTERN = "(\\d+:)?\\d{1,2}:\\d{1,2}|\\d+";
const TIMESTAMP = new RegExp(`^(?:${TIMESTAMP_PATTERN})$`);

export const isTimestamp = (text: string): boolean => TIMESTAMP.test(text);

export const parseTimestamp = (timestamp: string): number => {
  const parts = timestamp.split(":").map(Number);
  if (parts.length > 3 || parts.some(Number.isNaN)) return 0;
  return parts.reduce((total, part) => total * 60 + part, 0);
};

/** The length YouTube reported, else the typed one when it is a valid timestamp, else 0. */
export const uploadLength = (reported: number, manual: string): number =>
  reported > 0 ? reported : isTimestamp(manual) ? parseTimestamp(manual) : 0;

export const formatTimestamp = (seconds: number): string => {
  const parts = [Math.floor(seconds / 60) % 60, Math.floor(seconds % 60)];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.map((part) => String(part).padStart(2, "0")).join(":");
};

const YOUTUBE_ID = /(?:youtu\.be\/|\/(?:v|u\/\w|embed|shorts|live)\/|[?&]v=)([\w-]{11})(?![\w-])/;

export const getYoutubeVideoId = (url: string): string | null => url.match(YOUTUBE_ID)?.[1] ?? null;

/** The name in use that a typed one means. Access to a class level compares the exact spelling. */
export const storedName = (typed: string, names: string[]): string => {
  const name = typed.trim();
  if (names.includes(name)) return name;
  return names.find((used) => used.trim().toLowerCase() === name.toLowerCase()) ?? name;
};

const resolveTag = (selected: string, newName: string, inUse: Count[] = []): string =>
  selected === ADD_NEW_TAG_VALUE
    ? storedName(
        newName,
        inUse.map(({ name }) => name),
      )
    : selected;

// Not crypto.randomUUID(), which a site without HTTPS does not have.
let lastNewMove = 0;

/** Names belong to a dance and times do not. `own` are the draft's first moves, when the dance is theirs. */
export const movesForDance = (moves: DraftMove[], own: DraftMove[]): DraftMove[] =>
  moves.map((move) => ({
    ...move,
    selectedMove: own.find(({ id }) => id === move.id)?.selectedMove ?? "",
    newMoveName: "",
  }));

export const newDraftMove = (timestamp = formatTimestamp(0)): DraftMove => ({
  id: `new-${++lastNewMove}`,
  selectedMove: "",
  newMoveName: "",
  timestamp,
});

export const emptyDraft = (): VideoDraft => ({
  selectedDanceType: "",
  danceName: "",
  date: today(),
  description: "",
  selectedClassLevel: "",
  newClassLevel: "",
  selectedEvent: "",
  newEvent: "",
  moves: [newDraftMove()],
});

const toDateInput = (value?: string): string => {
  const parsed = value ? new Date(value) : null;
  return parsed && !isNaN(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : "";
};

export const draftFromVideo = (video: Video): VideoDraft => ({
  selectedDanceType: video.danceName,
  danceName: video.danceName,
  date: toDateInput(video.date),
  description: video.description || "",
  selectedClassLevel: video.classLevel || "",
  newClassLevel: "",
  selectedEvent: video.event || "",
  newEvent: "",
  moves: sortMoves(video.moves).map((move) => ({
    id: move.id,
    selectedMove: move.name,
    newMoveName: "",
    timestamp: formatTimestamp(move.timestamp),
  })),
});

export const videoFromDraft = (
  draft: VideoDraft,
  taxonomy?: Facets,
): Omit<VideoInput, "youtubeVideoId" | "videoLength"> => {
  const danceName = resolveTag(draft.selectedDanceType, draft.danceName, taxonomy?.dances);
  const danceMoves = taxonomy?.moves.filter((move) => move.dance === danceName);
  return {
    date: draft.date,
    danceName,
    description: draft.description.trim() || undefined,
    moves: draft.moves
      .map((move) => ({
        name: resolveTag(move.selectedMove, move.newMoveName, danceMoves),
        timestamp: parseTimestamp(move.timestamp),
      }))
      .filter((move) => move.name !== "")
      .sort((a, b) => a.timestamp - b.timestamp),
    classLevel:
      resolveTag(draft.selectedClassLevel, draft.newClassLevel, taxonomy?.classLevels) || undefined,
    event: resolveTag(draft.selectedEvent, draft.newEvent, taxonomy?.events) || undefined,
  };
};

/** Whether anything was typed or chosen. New moves get other ids each time, so those do not count. */
export const isDraftChanged = (draft: VideoDraft, initial: VideoDraft): boolean => {
  const text = (from: VideoDraft) =>
    JSON.stringify(from, (key, value: unknown) => (key === "id" ? undefined : value));
  return text(draft) !== text(initial);
};

/** Who will see the video, as the server decides it: with an event, a class level limits nobody. */
export const draftAudience = (draft: VideoDraft): "everyone" | "class" | "event" => {
  const { classLevel, event } = videoFromDraft(draft);
  if (event) return "event";
  return classLevel ? "class" : "everyone";
};

/** videoFromDraft drops a row without a name, so only a new one that nobody touched may lack it. */
export const moveProblem = (move: DraftMove): "moveName" | "moveTime" | null => {
  if (move.selectedMove === "") {
    // shortcut: a new row named at 00:00 that lost its name to another dance counts as untouched, mark touched rows when somebody misses one.
    const isUntouched =
      move.id.startsWith("new-") && ["", formatTimestamp(0)].includes(move.timestamp.trim());
    return isUntouched ? null : "moveName";
  }
  if (move.selectedMove === ADD_NEW_TAG_VALUE && !move.newMoveName.trim()) return "moveName";
  return isTimestamp(move.timestamp) ? null : "moveTime";
};

export type MissingField =
  | "youtubeLink"
  | "durationLoading"
  | "duration"
  | "dance"
  | "date"
  | "event"
  | "classLevel"
  | "moveName"
  | "moveTime";

const failing = (checks: [MissingField, boolean][]): MissingField[] =>
  checks.filter(([, missing]) => missing).map(([field]) => field);

/** What still blocks saving a draft, in form order. */
export const missingInDraft = (draft: VideoDraft): MissingField[] => {
  const video = videoFromDraft(draft);
  const moveProblems = draft.moves.map(moveProblem);
  return failing([
    ["dance", !video.danceName],
    ["date", !draft.date],
    ["event", draft.selectedEvent !== "" && !video.event],
    ["classLevel", draft.selectedClassLevel !== "" && !video.classLevel],
    // Without a dance there are no names to choose from.
    ["moveName", Boolean(video.danceName) && moveProblems.includes("moveName")],
    ["moveTime", moveProblems.includes("moveTime")],
  ]);
};

/** What still blocks an upload, in form order. */
export const missingForUpload = ({
  draft,
  youtubeVideoId,
  durationLoading,
  videoLength,
}: {
  draft: VideoDraft;
  youtubeVideoId: string | null;
  durationLoading: boolean;
  videoLength: number;
}): MissingField[] => [
  ...failing([
    ["youtubeLink", !youtubeVideoId],
    ["durationLoading", !!youtubeVideoId && durationLoading && videoLength === 0],
    ["duration", !!youtubeVideoId && !durationLoading && videoLength === 0],
  ]),
  ...missingInDraft(draft),
];
