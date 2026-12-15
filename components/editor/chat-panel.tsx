"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_CHAT_MESSAGE } from "@/lib/ai/chat-events";
import { MAX_PROMPT_LENGTH } from "@/lib/pending-prompt";
import type { ChatItem } from "./chat-log";
import type { BuildStatus } from "./use-build";

type Props = {
  items: readonly ChatItem[];
  /** What's selected on the page, e.g. "Heading" or "Projects". */
  context: { label: string; kind: "element" | "section" } | null;
  onClearContext: () => void;
  demo: boolean;
  /** The first build. Absent on the demo page. */
  build?: {
    status: BuildStatus;
    /** What the composer starts with after a failed build, so it can be fixed and sent again. */
    lastPrompt: string;
    onStart: (prompt: string) => void;
  };
  agent: {
    busy: boolean;
    onAsk: (text: string) => void;
    onUndo: (itemId: number) => void;
    /** Bump to focus the composer ("Ask AI" on the toolbar). */
    focus: number;
  };
};

/** Suggestions under the composer, for what's selected. */
const CHIPS = {
  page: ["Make it darker and bolder", "Make it feel more playful", "Make the headline bigger", "Tighten the spacing"],
  section: ["Make it more compact", "Center everything", "Make the text shorter"],
  element: ["Make it bigger", "Make it shorter", "Make it stand out"],
};

/**
 * The Agent panel: the chat log (the build's brief and progress, chat edits
 * with their change cards) and the composer. Before a build, the composer
 * takes the description of the site; after it, requests for changes.
 */
export function ChatPanel({ items, context, onClearContext, demo, build, agent }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const status = build?.status ?? "idle";
  const building = status === "planning" || status === "building";
  const busy = building || agent.busy;
  const asking = !!build && (status === "idle" || status === "failed");

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [items.length, busy]);

  return (
    <>
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5">
        <b className="text-[14px]">Agent</b>
        <span className="text-[11.5px] text-studio-muted">edits your page data, never code</span>
      </div>

      {items.length ? (
        <div ref={listRef} aria-live="polite" className="flex flex-1 flex-col gap-2.5 overflow-auto px-4 pt-1 pb-4 *:shrink-0">
          {items.map((item) => (
            <Message key={item.id} item={item} onUndo={agent.onUndo} />
          ))}
          {busy && <Typing />}
        </div>
      ) : build ? (
        <div className="flex flex-1 flex-col justify-center gap-3 overflow-auto px-6 pb-6 text-center">
          <p className="m-0 font-serif text-[22px] leading-[1.2] text-studio-ink">
            What should we <em className="text-night-highlight">build?</em>
          </p>
          <p className="m-0 text-studio-muted">
            Describe your site in a sentence or two, or paste your resume. I’ll plan the page, then write it section by section while you
            watch.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-3 overflow-auto px-6 pb-6 text-center">
          <p className="m-0 font-serif text-[22px] leading-[1.2] text-studio-ink">
            What should we <em className="text-night-highlight">change?</em>
          </p>
          <p className="m-0 text-studio-muted">
            Ask for a change and I’ll make just that. Click something on the page first to change only that part.
          </p>
          <p className="m-0 text-[12px] text-studio-muted">
            Editing by hand is always free: double-click text to change it, and colors and fonts are under Look.
            {demo && " This is a demo page: your changes reset when you reload."}
          </p>
        </div>
      )}

      <div className="border-t border-studio-line p-3">
        {asking && build ? (
          <PromptComposer key={build.lastPrompt} initial={build.lastPrompt} onStart={build.onStart} />
        ) : (
          <AskComposer
            context={context}
            onClearContext={onClearContext}
            building={building}
            busy={agent.busy}
            onAsk={agent.onAsk}
            focus={agent.focus}
          />
        )}
      </div>
    </>
  );
}

function Message({ item, onUndo }: { item: ChatItem; onUndo: (itemId: number) => void }) {
  switch (item.kind) {
    case "user":
      return (
        <div className="max-w-[94%] self-end rounded-[14px_14px_4px_14px] bg-[#1B4A2B] px-3 py-2 leading-normal whitespace-pre-wrap text-[#F2FAF3]">
          {item.context && <em className="mr-1 rounded-[5px] bg-lime/[.18] px-1 text-lime not-italic">@{item.context}</em>}
          {item.text}
        </div>
      );
    case "edit":
      return <EditCard item={item} onUndo={onUndo} />;
    case "ai":
      return <div className="max-w-[94%] leading-normal text-[#D5E6D9]">{item.text}</div>;
    case "error":
      return (
        <div role="alert" className="max-w-[94%] leading-normal text-danger">
          {item.text}
        </div>
      );
    case "card":
      return (
        <ul className="m-0 list-none overflow-hidden rounded-xl border border-studio-line-2 bg-white/[.02] p-0">
          {item.lines.map((line, i) => (
            <li key={i} className="flex flex-col gap-px border-t border-studio-line px-[11px] py-[7px] text-[12.5px] text-[#D5E6D9] first:border-t-0">
              <code className="font-mono text-[11px] text-lime">{line.tool}</code>
              {line.text}
            </li>
          ))}
        </ul>
      );
  }
}

/** How many lines a change card shows before "and N more". */
const CARD_LINES = 6;

function EditCard({ item, onUndo }: { item: Extract<ChatItem, { kind: "edit" }>; onUndo: (itemId: number) => void }) {
  const count = item.lines.length;
  return (
    <div className={`overflow-hidden rounded-xl border border-studio-line-2 bg-white/[.02] transition-opacity ${item.undone ? "opacity-50" : ""}`}>
      <header className="flex items-center justify-between bg-white/[.04] px-[11px] py-[7px] text-[12.5px] font-medium">
        <span>{item.undone ? "Undone" : `${count} change${count === 1 ? "" : "s"}`}</span>
        {!item.undone && (
          <button type="button" onClick={() => onUndo(item.id)} className="text-[12.5px] text-lime underline">
            Undo
          </button>
        )}
      </header>
      <ul className="m-0 list-none p-0">
        {item.lines.slice(0, CARD_LINES).map((line, i) => (
          <li key={i} className="flex flex-col gap-px border-t border-studio-line px-[11px] py-[7px] text-[12.5px] text-[#D5E6D9]">
            <code className="font-mono text-[11px] text-lime">{line.tool}</code>
            {line.text}
          </li>
        ))}
        {count > CARD_LINES && (
          <li className="border-t border-studio-line px-[11px] py-[7px] text-[12.5px] text-studio-muted">and {count - CARD_LINES} more</li>
        )}
      </ul>
    </div>
  );
}

function Typing() {
  return (
    <span role="status" aria-label="Working" className="inline-flex gap-1 py-1">
      {[0, 200, 400].map((delay) => (
        <i
          key={delay}
          className="size-1.5 animate-[folio-typing_.6s_infinite_alternate] rounded-full bg-studio-muted"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

/** Before the build: the description of the site. Enter sends; Shift+Enter adds a line. */
function PromptComposer({ initial, onStart }: { initial: string; onStart: (prompt: string) => void }) {
  const [text, setText] = useState(initial);
  const prompt = text.trim();

  const submit = () => {
    if (prompt) onStart(prompt);
  };

  return (
    <form
      className="flex flex-col gap-1.5 rounded-[14px] border border-studio-line-2 bg-black/25 p-1.5 pl-3 focus-within:border-lime/60"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <textarea
        autoFocus
        rows={3}
        value={text}
        maxLength={MAX_PROMPT_LENGTH}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="A portfolio for a product designer in Berlin… or paste your resume"
        aria-label="Describe your site"
        className="max-h-48 min-w-0 resize-none border-0 bg-transparent pt-1 leading-normal outline-0 placeholder:text-[#6E8576]"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-studio-muted">Shift + Enter for a new line</span>
        <button type="submit" disabled={!prompt} className="rounded-full bg-lime px-3.5 py-[7px] font-semibold text-ink disabled:opacity-40">
          Build my site
        </button>
      </div>
    </form>
  );
}

/** After the build: ask for a change to the page, or to what's selected. */
function AskComposer({
  context,
  onClearContext,
  building,
  busy,
  onAsk,
  focus,
}: {
  context: Props["context"];
  onClearContext: () => void;
  building: boolean;
  busy: boolean;
  onAsk: (text: string) => void;
  focus: number;
}) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const disabled = building || busy;

  useEffect(() => {
    if (focus) inputRef.current?.focus();
  }, [focus]);

  const send = (value: string) => {
    if (disabled || !value.trim()) return;
    onAsk(value.trim());
    setText("");
  };

  const chips = CHIPS[context?.kind ?? "page"];

  return (
    <>
      <div className="mb-2 flex min-h-5 items-center gap-1.5 text-[12px] text-studio-muted">
        {building ? (
          "Building your page. You can edit it as soon as it’s done."
        ) : context ? (
          <>
            Talking about <b className="rounded-md bg-lime/[.12] px-[7px] py-px font-semibold text-lime">@{context.label}</b>
            <button type="button" onClick={onClearContext} className="text-studio-muted underline">
              Clear
            </button>
          </>
        ) : (
          "Click anything on the page to talk about just that."
        )}
      </div>
      {!building && (
        <div className="mb-[9px] flex flex-wrap gap-[5px]">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={busy}
              onClick={() => send(chip)}
              className="rounded-full border border-studio-line-2 px-2.5 py-1 text-[12px] text-[#C9DCCD] hover:border-lime hover:text-lime disabled:pointer-events-none disabled:opacity-40"
            >
              {chip}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex gap-1.5 rounded-[14px] border border-studio-line-2 bg-black/25 py-1.5 pr-1.5 pl-3 focus-within:border-lime/60"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          ref={inputRef}
          value={text}
          maxLength={MAX_CHAT_MESSAGE}
          onChange={(e) => setText(e.target.value)}
          disabled={building}
          autoComplete="off"
          placeholder={building ? "Building…" : busy ? "Working on it…" : context ? `Change @${context.label}…` : "Ask for a change…"}
          aria-label="Ask the agent for a change"
          className="min-w-0 flex-1 border-0 bg-transparent outline-0 placeholder:text-[#6E8576] disabled:cursor-not-allowed"
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          className="rounded-full bg-lime px-3.5 py-[7px] font-semibold text-ink disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </>
  );
}
