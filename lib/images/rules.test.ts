import { describe, expect, it } from "vitest";
import { formatBytes, sniffImageType } from "./rules";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

describe("sniffImageType", () => {
  it.each([
    ["image/jpeg", bytes([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])],
    ["image/png", bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])],
    ["image/webp", bytes("RIFF", [1, 2, 3, 4], "WEBPVP8 ")],
    ["image/gif", bytes("GIF89a", [1, 0])],
    ["image/gif", bytes("GIF87a", [1, 0])],
    ["image/avif", bytes([0, 0, 0, 0x1c], "ftypavif", [0, 0])],
    ["image/avif", bytes([0, 0, 0, 0x1c], "ftypavis", [0, 0])],
  ])("reads %s from its signature", (type, data) => {
    expect(sniffImageType(data)).toBe(type);
  });

  it.each([
    ["SVG", bytes('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')],
    ["HTML", bytes("<!DOCTYPE html><html>")],
    ["HTML named .png", bytes("<html><body>")],
    ["a WAV file", bytes("RIFF", [1, 2, 3, 4], "WAVEfmt ")],
    ["an MP4 video", bytes([0, 0, 0, 0x1c], "ftypisom", [0, 0])],
    ["HEIC", bytes([0, 0, 0, 0x1c], "ftypheic", [0, 0])],
    ["a PDF", bytes("%PDF-1.7")],
    ["nothing", bytes()],
    ["a cut-off PNG signature", bytes([0x89, 0x50, 0x4e])],
  ])("refuses %s", (_name, data) => {
    expect(sniffImageType(data)).toBeNull();
  });
});

describe("formatBytes", () => {
  it("speaks in KB and MB", () => {
    expect(formatBytes(4 * 1024 * 1024)).toBe("4 MB");
    expect(formatBytes(5.5 * 1024 * 1024)).toBe("5.5 MB");
    expect(formatBytes(820 * 1024)).toBe("820 KB");
    expect(formatBytes(10)).toBe("1 KB");
  });
});
