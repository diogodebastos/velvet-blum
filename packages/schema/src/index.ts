import { z } from "zod";

export const handleRe = /^[a-z0-9_]{2,24}$/;

export const MagicLinkRequest = z.object({
  email: z.string().email(),
});

export const SignupComplete = z.object({
  token: z.string().min(8),
  handle: z.string().regex(handleRe),
  displayName: z.string().min(1).max(64),
});

export const PostCreate = z.object({
  kind: z.enum(["photo", "text", "video"]),
  body: z.string().max(4000).default(""),
  mediaKey: z.string().optional(),
  streamUid: z.string().optional(),
});

export const CommentCreate = z.object({
  body: z.string().min(1).max(2000),
  parentId: z.string().optional(),
});

export const ReactionCreate = z.object({
  kind: z.string().min(1).max(16),
});

export const ProfileUpdate = z.object({
  displayName: z.string().min(1).max(64).optional(),
  bio: z.string().max(280).optional(),
});

export type PostKind = z.infer<typeof PostCreate>["kind"];

export interface FeedItem {
  id: string;
  authorId: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarUrl: string | null;
  kind: PostKind;
  body: string;
  mediaUrl: string | null;
  streamUid: string | null;
  createdAt: number;
  editedAt: number | null;
  reactionCounts: Record<string, number>;
  commentCount: number;
  myReactions?: string[];
}

export interface FeedResponse {
  items: FeedItem[];
  cursor: string | null;
  lens: { handle: string; readOnly: boolean } | null;
}
