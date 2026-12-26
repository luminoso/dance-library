import { useState } from "react";
import { ADD_NEW_TAG_VALUE, newDraftMove, type DraftMove, type VideoDraft } from "./video-draft";

export type VideoDraftControls = ReturnType<typeof useVideoDraft>;

export function useVideoDraft(from: () => VideoDraft) {
  const [initial] = useState(from);
  const [draft, setDraft] = useState(initial);
  const updateDraft = (patch: Partial<VideoDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  return {
    draft,
    initial,
    updateDraft,
    updateMove: (index: number, patch: Partial<DraftMove>) =>
      setDraft((current) => ({
        ...current,
        moves: current.moves.map((move, i) => (i === index ? { ...move, ...patch } : move)),
      })),
    addMove: (timestamp?: string) =>
      setDraft((current) => ({ ...current, moves: [...current.moves, newDraftMove(timestamp)] })),
    removeMove: (index: number) =>
      setDraft((current) => ({ ...current, moves: current.moves.filter((_, i) => i !== index) })),
    // Moves belong to a dance, so the list starts over whenever the dance changes. Times marked before the
    // first choice have no names yet, and stay.
    changeDance: (dance: string) =>
      setDraft((current) => ({
        ...current,
        selectedDanceType: dance,
        danceName: dance === ADD_NEW_TAG_VALUE ? "" : dance,
        moves: current.selectedDanceType ? [newDraftMove()] : current.moves,
      })),
  };
}
