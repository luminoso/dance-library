import { useEffect, useRef, useState } from "react";
import type { Move } from "@shared/types";
import { clockTime, loopStep, moveLoopBounds, playingMove, type LoopBounds } from "./rail";
import type { YouTubePlayer } from "./youtube";

/** Follows and drives the player for the rail, the loop and the speeds. `moves` are in order of time. */
export function usePlayback({
  player,
  moves,
  videoLength,
  opensAt,
}: {
  player: YouTubePlayer | null;
  moves: Move[];
  videoLength: number;
  opensAt: number;
}) {
  const [time, setTime] = useState(opensAt);
  const [speed, setSpeed] = useState(1);
  const [isLooping, setIsLooping] = useState(false);
  const [loopBounds, setLoopBounds] = useState<LoopBounds | null>(null);
  // Latched when the loop starts, on a rail tap, or at the first reading past the first Move, and never
  // again from the clock, so the loop stays on its Move.
  const loop = useRef<LoopBounds | null>(null);
  /** Where the video starts once it plays: the address says so, then each tap on the rail. */
  const startsAt = useRef(opensAt);
  const tappedEarly = useRef(false);

  const latch = (bounds: LoopBounds | null) => {
    loop.current = bounds;
    setLoopBounds(bounds);
  };
  const boundsAt = (seconds: number) =>
    moveLoopBounds(moves, seconds, player?.getDuration() || videoLength);
  const readClock = (from: YouTubePlayer) =>
    clockTime(from.getCurrentTime(), from.getPlayerState(), startsAt.current);

  // What was asked for before the player was there.
  const askedSpeed = useRef(1);
  useEffect(() => {
    if (!player) return;
    if (askedSpeed.current !== 1) player.setPlaybackRate(askedSpeed.current);
    if (tappedEarly.current) {
      tappedEarly.current = false;
      player.seekTo(startsAt.current, true);
      player.playVideo();
    }
  }, [player]);

  // The player has no time event, so the rail reads the clock once a second, and four times a second
  // while looping so the seek back lands close to the end of the Move.
  useEffect(() => {
    if (!player) return;
    const read = () => {
      let now = clockTime(player.getCurrentTime(), player.getPlayerState(), startsAt.current);
      if (isLooping) {
        if (!loop.current) {
          loop.current = moveLoopBounds(moves, now, player.getDuration() || videoLength);
          setLoopBounds(loop.current);
        }
        if (loop.current) {
          const step = loopStep(loop.current, {
            time: now,
            state: player.getPlayerState(),
            rate: player.getPlaybackRate(),
          });
          now = step.time;
          if (step.restart) {
            player.seekTo(now, true);
            player.playVideo();
          }
        }
      }
      setTime(now);
    };
    const timer = setInterval(read, isLooping ? 250 : 1000);
    return () => clearInterval(timer);
  }, [player, isLooping, moves, videoLength]);

  return {
    playingId: playingMove(moves, time)?.id,
    speed,
    isLooping,
    loopBounds,
    setSpeed: (rate: number) => {
      askedSpeed.current = rate;
      player?.setPlaybackRate(rate);
      setSpeed(rate);
    },
    seek: (seconds: number) => {
      startsAt.current = seconds;
      if (isLooping) latch(boundsAt(seconds));
      setTime(seconds);
      if (player) {
        player.seekTo(seconds, true);
        player.playVideo();
      } else {
        tappedEarly.current = true;
      }
    },
    toggleLoop: () => {
      latch(isLooping || !player ? null : boundsAt(readClock(player)));
      setIsLooping(!isLooping);
    },
    stopLoop: () => {
      latch(null);
      setIsLooping(false);
    },
  };
}
