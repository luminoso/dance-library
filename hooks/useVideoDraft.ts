import { useState } from 'react';
import { ADD_NEW_TAG_VALUE } from '../services/constants';
import { newDraftMove, type DraftMove, type VideoDraft } from '../services/videoDraft';

export interface VideoDraftControls {
  draft: VideoDraft;
  reset: (draft: VideoDraft) => void;
  updateDraft: (patch: Partial<VideoDraft>) => void;
  updateMove: (index: number, patch: Partial<DraftMove>) => void;
  addMove: (timestamp?: string) => void;
  removeMove: (index: number) => void;
  changeDance: (danceValue: string) => void;
  isAddingNewDance: boolean;
  isAddingNewClassLevel: boolean;
  isAddingNewEvent: boolean;
}

export const useVideoDraft = (initial: VideoDraft): VideoDraftControls => {
  const [draft, setDraft] = useState(initial);

  const updateDraft = (patch: Partial<VideoDraft>) => setDraft(current => ({ ...current, ...patch }));

  return {
    draft,
    reset: setDraft,
    updateDraft,
    updateMove: (index, patch) => setDraft(current => ({
      ...current,
      moves: current.moves.map((move, i) => (i === index ? { ...move, ...patch } : move)),
    })),
    addMove: timestamp => setDraft(current => ({ ...current, moves: [...current.moves, newDraftMove(timestamp)] })),
    removeMove: index => setDraft(current => ({ ...current, moves: current.moves.filter((_, i) => i !== index) })),
    // Moves belong to a dance, so the list starts over whenever the dance changes.
    changeDance: danceValue => updateDraft({
      selectedDanceType: danceValue,
      danceName: danceValue === ADD_NEW_TAG_VALUE ? '' : danceValue,
      moves: [newDraftMove()],
    }),
    isAddingNewDance: draft.selectedDanceType === ADD_NEW_TAG_VALUE,
    isAddingNewClassLevel: draft.selectedClassLevel === ADD_NEW_TAG_VALUE,
    isAddingNewEvent: draft.selectedEvent === ADD_NEW_TAG_VALUE,
  };
};
