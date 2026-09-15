import type { DanceMove, DanceVideo } from '../types';
import { ADD_NEW_TAG_VALUE } from './constants';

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
  dateAdded: string;
  description: string;
  category: 'class' | 'event' | null;
  selectedClassLevel: string;
  newClassLevel: string;
  selectedEvent: string;
  newEvent: string;
  moves: DraftMove[];
};

export const parseTimestamp = (timestamp: string): number => {
  const parts = timestamp.split(':').map(Number);
  if (parts.length > 3 || parts.some(Number.isNaN)) return 0;
  return parts.reduce((total, part) => total * 60 + part, 0);
};

export const formatTimestamp = (seconds: number): string => {
  const parts = [Math.floor(seconds / 60) % 60, Math.floor(seconds % 60)];
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.map(part => String(part).padStart(2, '0')).join(':');
};

export const getYoutubeVideoId = (url: string): string | null => {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
};

const resolveTag = (selected: string, newName: string): string =>
  selected === ADD_NEW_TAG_VALUE ? newName.trim() : selected;

export const newDraftMove = (): DraftMove => ({
  id: crypto.randomUUID(),
  selectedMove: '',
  newMoveName: '',
  timestamp: formatTimestamp(0),
});

export const emptyDraft = (): VideoDraft => ({
  selectedDanceType: '',
  danceName: '',
  date: new Date().toISOString().split('T')[0],
  dateAdded: '',
  description: '',
  category: null,
  selectedClassLevel: '',
  newClassLevel: '',
  selectedEvent: '',
  newEvent: '',
  moves: [newDraftMove()],
});

const toDateInput = (value?: string): string => {
  const parsed = value ? new Date(value) : null;
  return parsed && !isNaN(parsed.getTime()) ? parsed.toISOString().split('T')[0] : '';
};

export const draftFromVideo = (video: DanceVideo): VideoDraft => ({
  selectedDanceType: video.danceName,
  danceName: video.danceName,
  date: toDateInput(video.date),
  dateAdded: toDateInput(video.dateAdded),
  description: video.description || '',
  category: video.classLevel ? 'class' : video.event ? 'event' : null,
  selectedClassLevel: video.classLevel || '',
  newClassLevel: '',
  selectedEvent: video.event || '',
  newEvent: '',
  moves: [...video.moves]
    .sort((a, b) => a.timestamp - b.timestamp)
    .map(move => ({
      id: move.id,
      selectedMove: move.name,
      newMoveName: '',
      timestamp: formatTimestamp(move.timestamp),
    })),
});

export const videoFromDraft = (draft: VideoDraft): {
  danceName: string;
  description?: string;
  moves: DanceMove[];
  classLevel?: string;
  event?: string;
} => ({
  danceName: resolveTag(draft.selectedDanceType, draft.danceName),
  description: draft.description.trim() || undefined,
  moves: draft.moves
    .map(move => ({
      id: move.id,
      name: resolveTag(move.selectedMove, move.newMoveName),
      timestamp: parseTimestamp(move.timestamp),
    }))
    .filter(move => move.name !== '')
    .sort((a, b) => a.timestamp - b.timestamp),
  classLevel: draft.category === 'class' ? resolveTag(draft.selectedClassLevel, draft.newClassLevel) || undefined : undefined,
  event: draft.category === 'event' ? resolveTag(draft.selectedEvent, draft.newEvent) || undefined : undefined,
});
