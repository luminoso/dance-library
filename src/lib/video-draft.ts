import type { Move, Video } from "../../shared/types.ts";
import { ADD_NEW_TAG_VALUE } from "./constants.ts";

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

/** The playing Move's span by the rail's rule: to the next later Move, else the video's end, else 30 seconds. */
export const moveLoopBounds = (
  sortedMoves: Move[],
  time: number,
  duration: number,
): { start: number; end: number } | null => {
  const start = sortedMoves.filter((move) => move.timestamp <= time).at(-1)?.timestamp;
  if (start === undefined) return null;
  const next = sortedMoves.find((move) => move.timestamp > start)?.timestamp;
  return { start, end: next ?? (duration > start ? duration : start + 30) };
};

export const getYoutubeVideoId = (url: string): string | null => {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const id = url.match(regExp)?.[2];
  return id?.length === 11 ? id : null;
};

const resolveTag = (selected: string, newName: string): string =>
  selected === ADD_NEW_TAG_VALUE ? newName.trim() : selected;

export const newDraftMove = (timestamp = formatTimestamp(0)): DraftMove => ({
  id: crypto.randomUUID(),
  selectedMove: "",
  newMoveName: "",
  timestamp,
});

export const emptyDraft = (): VideoDraft => ({
  selectedDanceType: "",
  danceName: "",
  date: new Date().toISOString().slice(0, 10),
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
  moves: [...video.moves]
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((move) => ({
      id: move.id,
      selectedMove: move.name,
      newMoveName: "",
      timestamp: formatTimestamp(move.timestamp),
    })),
});

export const videoFromDraft = (
  draft: VideoDraft,
): {
  danceName: string;
  description?: string;
  moves: Move[];
  classLevel?: string;
  event?: string;
} => ({
  danceName: resolveTag(draft.selectedDanceType, draft.danceName),
  description: draft.description.trim() || undefined,
  moves: draft.moves
    .map((move) => ({
      id: move.id,
      name: resolveTag(move.selectedMove, move.newMoveName),
      timestamp: parseTimestamp(move.timestamp),
    }))
    .filter((move) => move.name !== "")
    .sort((a, b) => a.timestamp - b.timestamp),
  classLevel: resolveTag(draft.selectedClassLevel, draft.newClassLevel) || undefined,
  event: resolveTag(draft.selectedEvent, draft.newEvent) || undefined,
});

/** null for a row with no move selected, because videoFromDraft drops it. */
export const moveProblem = (move: DraftMove): "moveName" | "moveTime" | null => {
  if (move.selectedMove === "") return null;
  if (move.selectedMove === ADD_NEW_TAG_VALUE && !move.newMoveName.trim()) return "moveName";
  return isTimestamp(move.timestamp) ? null : "moveTime";
};

export type MissingField =
  | "youtubeLink"
  | "durationLoading"
  | "duration"
  | "dance"
  | "date"
  | "classLevel"
  | "event"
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
    ["classLevel", draft.selectedClassLevel !== "" && !video.classLevel],
    ["event", draft.selectedEvent !== "" && !video.event],
    ["moveName", moveProblems.includes("moveName")],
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
