// Emoji reactions (shared values with packages/server/src/protocol.ts REACTIONS).
export const QUICK_REACTIONS = ['👍', '😂', '😮', '😢', '😡', '🎉', '🔥', '🤔', '❤️', '👏'] as const;

export interface FloatingReaction {
  id: number;
  from: string;
  seat?: string | null;
  emoji: string;
}
