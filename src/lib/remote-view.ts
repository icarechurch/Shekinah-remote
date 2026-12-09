import type { RemoteCue, RemoteLiveCue } from "../types/remote.ts";

export function findLiveCueIndex(
  cues: readonly RemoteCue[],
  liveCue: RemoteLiveCue | null,
  selectedContentId: string | null,
): number {
  if (!liveCue || liveCue.content_id !== selectedContentId) return -1;
  return cues.findIndex((cue) => cue.id === liveCue.cue_id);
}

export function resolveSelectedCueId(
  cues: readonly RemoteCue[],
  preferredId: string | null,
  liveCue: RemoteLiveCue | null,
  selectedContentId: string | null,
): string {
  if (preferredId && cues.some((cue) => cue.id === preferredId)) return preferredId;
  if (
    liveCue &&
    liveCue.content_id === selectedContentId &&
    cues.some((cue) => cue.id === liveCue.cue_id)
  ) {
    return liveCue.cue_id;
  }
  return cues[0]?.id ?? "";
}
