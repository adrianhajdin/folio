"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { track } from "@/lib/analytics/client";
import type { Template } from "@/lib/analytics/events";
import { MAX_PROMPT_LENGTH, savePendingPrompt } from "@/lib/pending-prompt";
import { ArrowUpIcon, GitHubIcon } from "./icons";

/**
 * The template chips. A chip picks the template the build uses as its visual
 * reference. It never touches what the visitor wrote: only an empty box gets
 * the chip's example text, as a starting point.
 */
const EXAMPLES: { label: string; template: Template; text: string }[] = [
  {
    label: "Portfolio",
    template: "portfolio",
    text: "Portfolio for a frontend engineer, 5 years, React and design systems. I want something clean and fast.",
  },
  {
    label: "Landing page",
    template: "landing_page",
    text: "Landing page for Brew Log, an app that saves your home coffee recipes. Launching next month on the App Store. Big type and bold color.",
  },
  {
    label: "Link page",
    template: "link_page",
    text: "Link page for a ceramics artist in Porto: my shop, my Instagram and the markets I'm at this month.",
  },
];

const GITHUB_PREFIX = "GitHub: github.com/";

/** A URL with a scheme, a www. host, or a bare domain like github.com/maya. */
const LINK_PATTERN =
  /\bhttps?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|io|dev|me|app|co|org|net|site|xyz|ai|design|studio)(?:\/\S*)?/i;

const chipClass =
  "inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[.04] px-3 py-1.5 text-[13px] text-[#CFE3D4] transition-colors hover:border-lime/60 hover:text-white aria-pressed:border-lime/60 aria-pressed:text-white";

export function PromptBox() {
  const router = useRouter();
  const { isSignedIn, userId } = useAuth();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const errorId = useId();
  const [text, setText] = useState("");
  const [template, setTemplate] = useState<Template | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function fill(value: string) {
    setText(value);
    setError(null);
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    // Put the caret at the end once React has written the new value.
    requestAnimationFrame(() => el.setSelectionRange(value.length, value.length));
  }

  function handleChange(value: string) {
    setText(value);
    if (error) setError(null);
  }

  /** Picks a template, or unpicks it on a second click. Their own text always stays. */
  function pickTemplate(example: (typeof EXAMPLES)[number]) {
    if (template === example.template) {
      setTemplate(null);
      textareaRef.current?.focus();
      return;
    }
    setTemplate(example.template);
    if (text.trim()) textareaRef.current?.focus();
    else fill(example.text);
  }

  function addGitHub() {
    if (text.includes(GITHUB_PREFIX)) {
      textareaRef.current?.focus();
      return;
    }
    const next = text ? `${text.trimEnd()}\n${GITHUB_PREFIX}` : GITHUB_PREFIX;
    if (next.length > MAX_PROMPT_LENGTH) {
      setError("Your description is at the length limit. Shorten it to add your GitHub.");
      textareaRef.current?.focus();
      return;
    }
    fill(next);
  }

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (submitting) return;

    const prompt = text.trim();
    if (!prompt || prompt === GITHUB_PREFIX) {
      setError("Tell us about your site first. A sentence or two is enough.");
      textareaRef.current?.focus();
      return;
    }

    setSubmitting(true);
    track("prompt_submitted", {
      length: prompt.length,
      template,
      used_example: EXAMPLES.some((e) => e.text === prompt),
      has_link: LINK_PATTERN.test(prompt),
    });
    savePendingPrompt(prompt, template, userId ?? null);
    // Signed-in visitors go straight to the editor, which builds from the saved prompt.
    // Everyone else signs up first; the dashboard then forwards them to the editor.
    router.push(isSignedIn ? "/editor/new" : "/sign-up");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit();
  }

  return (
    <form
      id="prompt"
      onSubmit={submit}
      aria-busy={submitting}
      className="mt-9 rounded-[22px] border border-white/[.09] bg-[rgba(10,14,12,.8)] px-4 pt-4 pb-3 shadow-[0_40px_90px_-30px_rgba(0,0,0,.85),inset_0_1px_0_rgba(255,255,255,.07)] backdrop-blur-[16px] transition-colors focus-within:border-white/20"
    >
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={MAX_PROMPT_LENGTH}
        aria-label="Describe your site"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        placeholder="Describe your site, or paste your resume: “Portfolio for a frontend engineer in Lisbon, 5 years, design systems…”"
        className="block max-h-[50vh] min-h-24 w-full resize-none border-0 bg-transparent text-[16px] leading-normal text-[#EEF7EF] outline-none field-sizing-content placeholder:text-night-ink/42"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={chipClass} onClick={addGitHub}>
          <GitHubIcon className="size-3.5" />
          Add GitHub
        </button>
        <span className="mx-0.5 h-[18px] w-px bg-white/12" aria-hidden="true" />
        {EXAMPLES.map((example) => (
          <button
            key={example.template}
            type="button"
            className={chipClass}
            aria-pressed={template === example.template}
            title={`Use the ${example.label} template's look`}
            onClick={() => pickTemplate(example)}
          >
            {example.label}
          </button>
        ))}
        <button
          type="submit"
          aria-label="Build my site"
          disabled={submitting}
          className="ml-auto grid size-10 place-items-center rounded-full bg-lime text-ink shadow-[0_0_26px_rgba(214,247,107,.5)] transition-[filter] hover:brightness-105 disabled:cursor-wait disabled:opacity-70"
        >
          <ArrowUpIcon className="size-[18px]" />
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-2.5 mb-0.5 text-[13px] text-lime">
          {error}
        </p>
      )}
    </form>
  );
}
