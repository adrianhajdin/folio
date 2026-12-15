import { LogoMark } from "@/components/logo";

/** The editor's frame while the account check and site load run, so nothing jumps when it arrives. */
export default function Loading() {
  return (
    <div className="grid h-dvh grid-rows-[56px_minmax(0,1fr)] bg-studio-bg" aria-busy="true" aria-label="Opening the editor">
      <div className="flex items-center gap-3 border-b border-studio-line bg-[linear-gradient(180deg,#030C06,#071A0E)] px-3.5">
        <LogoMark />
        <div className="flex flex-col gap-1.5 border-l border-studio-line-2 pl-3">
          <span className="h-3 w-28 animate-pulse rounded-full bg-white/10" />
          <span className="h-2.5 w-16 animate-pulse rounded-full bg-white/[.06]" />
        </div>
      </div>
      <div className="grid min-h-0 md:grid-cols-[340px_minmax(0,1fr)_300px]">
        <div className="hidden border-r border-studio-line bg-[linear-gradient(180deg,#0A1D11,#071509)] md:block" />
        <div className="flex justify-center bg-[linear-gradient(180deg,#030D07_0%,#061A0D_100%)] px-3 pt-7 md:px-8">
          <div className="h-[70%] w-full max-w-[900px] animate-pulse rounded-[10px] bg-white/[.05]" />
        </div>
        <div className="hidden border-l border-studio-line bg-[linear-gradient(180deg,#0A1D11,#071509)] md:block" />
      </div>
    </div>
  );
}
