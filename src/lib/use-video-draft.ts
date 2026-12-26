import { useState } from "react";
import {
  ADD_NEW_TAG_VALUE,
  newDraftMove,
  unnamedMoves,
  type DraftMove,
  type VideoDraft,
} from "./video-draft";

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
    changeDance: (dance: string) =>
      setDraft((current) => {
        const kept = unnamedMoves(current.moves);
        return {
          ...current,
          selectedDanceType: dance,
          danceName: dance === ADD_NEW_TAG_VALUE ? "" : dance,
          moves: kept.length > 0 ? kept : [newDraftMove()],
        };
      }),
  };
}
