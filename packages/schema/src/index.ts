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

const b64 = z.string().min(1).max(8192).regex(/^[A-Za-z0-9+/=_-]+$/);

export const KeyBundleUpload = z.object({
  publicKey: b64,
  wrappedPrivKey: b64,
  kdfSalt: b64,
  kdfParams: z.string().min(1).max(512),
});

export const MessageSend = z.object({
  ciphertext: b64,
  ciphertextSelf: b64.optional(),
});

export const MessagesRead = z.object({
  upTo: z.number().int().nonnegative(),
});

export const GroupCreate = z.object({
  memberHandles: z.array(z.string().regex(handleRe)).min(1).max(49),
  title: z.string().min(1).max(80).optional(),
});

export const MemberAdd = z.object({
  handle: z.string().regex(handleRe),
});

export const GroupRename = z.object({
  title: z.string().min(1).max(80),
});

// Per-recipient envelopes keyed by recipient userId.
export const MessageSendV2 = z.object({
  envelopes: z.record(z.string().min(1), b64),
});

export interface PublicKey {
  userId: string;
  handle: string;
  publicKey: string;
}

export interface DMMessage {
  id: string;
  conversationId: string;
  senderId: string;
  ciphertext: string;
  ciphertextSelf: string | null;
  createdAt: number;
  readAt: number | null;
}

export interface DMConversation {
  id: string;
  peer: {
    id: string;
    handle: string;
    displayName: string;
    avatarUrl: string | null;
    publicKey: string | null;
  };
  lastMessage: DMMessage | null;
  unreadCount: number;
}

export interface ConversationMember {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  publicKey: string | null;
  left: boolean;
  joinedAt: number;
}

export interface ConvMessage {
  id: string;
  conversationId: string;
  senderId: string;
  createdAt: number;
  // The single envelope addressed to the requesting user, or null if none exists
  // (e.g., user joined after the message was sent).
  ciphertext: string | null;
}

export interface Conversation {
  id: string;
  kind: "direct" | "group";
  title: string | null;
  members: ConversationMember[];
  lastMessage: ConvMessage | null;
  unreadCount: number;
  lastMessageAt: number | null;
}
