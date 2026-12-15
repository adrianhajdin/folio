"use client";

import { useRef, useState, type ReactNode } from "react";
import { normalizeImageLink } from "@/lib/images/client";
import { IMAGE_ACCEPT } from "@/lib/images/rules";
import { normalizeLink, type TextAlign } from "@/lib/site/edits";
import type { ElementInfo, Target } from "./canvas-dom";
import { AlignIcon, DownIcon, EditIcon, HideIcon, ImageIcon, LinkIcon, UpIcon } from "./icons";

/** What a toolbar button asks the editor to do with the selected target. */
export type ToolbarAction =
  | { type: "bold"; on: boolean }
  | { type: "italic"; on: boolean }
  | { type: "align"; align: TextAlign }
  | { type: "link"; href: string }
  | { type: "hide" }
  | { type: "remove-image" }
  /** Put this file in the selected image or photo spot. */
  | { type: "upload-image"; file: File }
  /** Have the server copy the image at this link into our storage, then show it. */
  | { type: "image-link"; url: string }
  | { type: "select-section" }
  | { type: "move"; by: -1 | 1 }
  | { type: "duplicate" }
  | { type: "delete" }
  | { type: "hide-section" }
  /** Talk to the agent about the selection: focuses the chat. */
  | { type: "ask-ai" };

export type SectionPlace = { name: string; index: number; count: number };

type Props = {
  target: Target;
  /** For text and images. */
  info: ElementInfo | null;
  section: SectionPlace;
  /** An image is being uploaded into the selection. */
  uploading: boolean;
  onAction: (action: ToolbarAction) => void;
  onEdit: () => void;
};

const btn =
  "inline-grid h-7 min-w-7 place-items-center rounded-[7px] px-2 text-[12.5px] text-[#CFE0D3] hover:bg-white/[.08] hover:text-white disabled:pointer-events-none disabled:opacity-30";
const on = "bg-lime/[.16] text-lime hover:bg-lime/[.16] hover:text-lime";

function Btn({ label, active, children, ...rest }: { label: string; active?: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} className={`${btn} ${active ? on : ""}`} {...rest}>
      {children}
    </button>
  );
}

const Sep = () => <span aria-hidden="true" className="mx-1 h-5 w-px bg-studio-line-2" />;
const Name = ({ children }: { children: ReactNode }) => (
  <span className="pr-2 pl-1.5 text-[12px] font-semibold text-lime">{children}</span>
);

/** "Ask AI" is on every toolbar: it keeps the selection and moves to the chat. */
const AskAi = ({ onAction }: { onAction: (action: ToolbarAction) => void }) => (
  <button type="button" title="Ask the agent to change just this" className={`${btn} text-lime`} onClick={() => onAction({ type: "ask-ai" })}>
    ✦ Ask AI
  </button>
);

type UrlFormProps = {
  name: string;
  label: string;
  placeholder: string;
  initial: string;
  submit: string;
  /** A clean value to save, or a message saying what's wrong. */
  check: (value: string) => { ok: true; value: string } | { ok: false; message: string };
  onSave: (value: string) => void;
  onCancel: () => void;
};

/** A one-line address box in the toolbar, for a link or an image link. Enter saves, Escape cancels. */
function UrlForm({ name, label, placeholder, initial, submit, check, onSave, onCancel }: UrlFormProps) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        const result = check(value);
        if (result.ok) onSave(result.value);
        else setError(result.message);
      }}
    >
      <Name>{name}</Name>
      <input
        autoFocus
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onCancel();
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={!!error}
        aria-describedby={error ? "toolbar-url-error" : undefined}
        className={`h-7 w-60 rounded-[7px] border bg-black/30 px-2 text-[12.5px] text-studio-ink outline-0 placeholder:text-[#6E8576] ${
          error ? "border-danger" : "border-studio-line-2 focus:border-lime/60"
        }`}
      />
      <button type="submit" className={`${btn} ${on}`}>
        {submit}
      </button>
      <button type="button" className={btn} onClick={onCancel}>
        Cancel
      </button>
      {error && (
        <span id="toolbar-url-error" role="alert" className="max-w-56 pl-1 text-[12px] whitespace-normal text-danger">
          {error}
        </span>
      )}
    </form>
  );
}

const checkLink = (value: string) => {
  const result = normalizeLink(value);
  return result.ok ? { ok: true as const, value: result.href } : result;
};

const checkImageLink = (value: string) => {
  const result = normalizeImageLink(value);
  return result.ok ? { ok: true as const, value: result.url } : result;
};

/** The floating toolbar from the prototype. It adapts to what's selected: text, an image, or a section. */
export function Toolbar({ target, info, section, uploading, onAction, onEdit }: Props) {
  const [form, setForm] = useState<"link" | "image-link" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (form === "link" && info) {
    return (
      <UrlForm
        name="Link"
        label="Link address"
        placeholder="https://, an email or #section"
        initial={info.href ?? ""}
        submit="Save"
        check={checkLink}
        onSave={(href) => onAction({ type: "link", href })}
        onCancel={() => setForm(null)}
      />
    );
  }

  if (form === "image-link" && !uploading) {
    return (
      <UrlForm
        name="Image link"
        label="Link to an image"
        placeholder="https://… link to a JPG, PNG or WebP"
        initial=""
        submit="Use image"
        check={checkImageLink}
        onSave={(url) => {
          setForm(null);
          onAction({ type: "image-link", url });
        }}
        onCancel={() => setForm(null)}
      />
    );
  }

  if (target.kind === "text" && info) {
    return (
      <>
        <Name>{info.label}</Name>
        <Btn label="Bold" active={info.bold} onClick={() => onAction({ type: "bold", on: !info.bold })}>
          <b>B</b>
        </Btn>
        <Btn label="Italic" active={info.italic} onClick={() => onAction({ type: "italic", on: !info.italic })}>
          <i className="font-serif">I</i>
        </Btn>
        {info.canAlign && (
          <>
            <Sep />
            <span className="flex items-center gap-px">
              {(["left", "center", "right"] as const).map((a) => (
                <Btn key={a} label={`Align ${a}`} active={info.align === a} onClick={() => onAction({ type: "align", align: a })}>
                  <AlignIcon align={a} className="size-[15px]" />
                </Btn>
              ))}
            </span>
          </>
        )}
        <Sep />
        <button type="button" className={btn} title="Edit text (or double-click it)" onClick={onEdit}>
          <span className="flex items-center gap-1">
            <EditIcon className="size-[15px]" /> Edit
          </span>
        </button>
        {info.href !== null && (
          <button type="button" className={btn} title="Edit link" onClick={() => setForm("link")}>
            <span className="flex items-center gap-1">
              <LinkIcon className="size-[15px]" /> Link
            </span>
          </button>
        )}
        <Btn label="Hide" onClick={() => onAction({ type: "hide" })}>
          <HideIcon className="size-[15px]" />
        </Btn>
        <Sep />
        <AskAi onAction={onAction} />
        <Sep />
        <button type="button" className={btn} title="Select the whole section" onClick={() => onAction({ type: "select-section" })}>
          Section
        </button>
      </>
    );
  }

  if (target.kind === "image") {
    const filled = info?.image?.filled ?? true;
    return (
      <>
        <Name>{info?.label ?? "Image"}</Name>
        {uploading ? (
          <span role="status" className="flex h-7 items-center gap-2 px-2 text-[12.5px] text-[#CFE0D3]">
            <span aria-hidden="true" className="size-3 animate-spin rounded-full border-[1.5px] border-lime/30 border-t-lime" />
            Uploading…
          </span>
        ) : (
          <>
            <button
              type="button"
              className={btn}
              title="Upload an image from your device. You can also drop one onto it."
              onClick={() => fileRef.current?.click()}
            >
              <span className="flex items-center gap-1">
                <ImageIcon className="size-[15px]" /> {filled ? "Replace" : "Upload"}
              </span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={IMAGE_ACCEPT}
              hidden
              tabIndex={-1}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = ""; // picking the same file again still counts
                if (file) onAction({ type: "upload-image", file });
              }}
            />
            <button type="button" className={btn} title="Use an image from a link" onClick={() => setForm("image-link")}>
              <span className="flex items-center gap-1">
                <LinkIcon className="size-[15px]" /> Link
              </span>
            </button>
            {filled && (
              <button type="button" className={btn} onClick={() => onAction({ type: "remove-image" })}>
                Remove
              </button>
            )}
          </>
        )}
        <Sep />
        <AskAi onAction={onAction} />
        <Sep />
        <button type="button" className={btn} title="Select the whole section" onClick={() => onAction({ type: "select-section" })}>
          Section
        </button>
      </>
    );
  }

  return (
    <>
      <Name>{section.name}</Name>
      <Btn label="Move up" disabled={section.index <= 0} onClick={() => onAction({ type: "move", by: -1 })}>
        <UpIcon className="size-[15px]" />
      </Btn>
      <Btn label="Move down" disabled={section.index >= section.count - 1} onClick={() => onAction({ type: "move", by: 1 })}>
        <DownIcon className="size-[15px]" />
      </Btn>
      <Sep />
      <button type="button" className={btn} onClick={() => onAction({ type: "duplicate" })}>
        ⧉ Duplicate
      </button>
      <button type="button" className={btn} onClick={() => onAction({ type: "delete" })}>
        ✕ Delete
      </button>
      <Btn label="Hide section" onClick={() => onAction({ type: "hide-section" })}>
        <HideIcon className="size-[15px]" />
      </Btn>
      <Sep />
      <AskAi onAction={onAction} />
    </>
  );
}
