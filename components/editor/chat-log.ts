"use client";

import { useCallback, useRef, useState } from "react";
import type { ChangeLine } from "@/lib/ai/chat-events";

/** The Agent panel's messages: the first build and chat edits write to the same log. */

export type ChatLine = ChangeLine;

export type ChatMessage =
  /** `context`: what was selected when they asked, shown as @Label. */
  | { kind: "user"; text: string; context?: string }
  | { kind: "ai"; text: string }
  /** The build's steps (brief, sections). Not undoable one by one. */
  | { kind: "card"; lines: ChatLine[] }
  /** A chat edit: one undoable change, however many site functions it called. */
  | { kind: "edit"; lines: ChatLine[]; undone: boolean }
  | { kind: "error"; text: string };

export type ChatItem = ChatMessage & { id: number };

export type Say = (message: ChatMessage) => number;

export function useChatLog() {
  const [items, setItems] = useState<ChatItem[]>([]);
  const nextId = useRef(0);

  /** Adds a message and returns its id. */
  const say = useCallback<Say>((message) => {
    const id = nextId.current++;
    setItems((list) => [...list, { ...message, id }]);
    return id;
  }, []);

  const markUndone = useCallback((id: number) => {
    setItems((list) => list.map((item) => (item.id === id && item.kind === "edit" ? { ...item, undone: true } : item)));
  }, []);

  return { items, say, markUndone };
}
