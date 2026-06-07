"use client";

import { useCallback, useState } from "react";
import { useImageProcessor } from "./hooks/useImageProcessor";

interface ProcessedResult {
  url: string;
  originalSize: number;
  processedSize: number;
  label: string;
}

export default function Home() {
  const { processor, loading, error } = useImageProcessor();
  const [result, setResult] = useState<ProcessedResult | null>(null);
  const [working, setWorking] = useState(false);

  const readFileAsBytes = (file: File): Promise<Uint8Array> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });

  const handleCompress = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !processor) return;
      setWorking(true);
      try {
        const bytes = await readFileAsBytes(file);
        const out = await processor.compress(bytes, 40);
        const blob = new Blob([out.slice()], { type: file.type });
        setResult({
          url: URL.createObjectURL(blob),
          originalSize: bytes.byteLength,
          processedSize: out.byteLength,
          label: "Compressed (quality 40, 95% size)",
        });
      } finally {
        setWorking(false);
        e.target.value = "";
      }
    },
    [processor]
  );

  const handleResize = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !processor) return;
      setWorking(true);
      try {
        const bytes = await readFileAsBytes(file);
        const out = await processor.resize(bytes, 400, 0);
        const blob = new Blob([out.slice()], { type: file.type });
        setResult({
          url: URL.createObjectURL(blob),
          originalSize: bytes.byteLength,
          processedSize: out.byteLength,
          label: "Resized (400 px wide)",
        });
      } finally {
        setWorking(false);
        e.target.value = "";
      }
    },
    [processor]
  );

  const fmt = (bytes: number) =>
    bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${(bytes / 1024).toFixed(1)} KB`
        : `${(bytes / 1024 / 1024).toFixed(2)} MB`;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-900 flex flex-col items-center justify-start py-16 px-4 gap-10 font-sans">
      <header className="text-center">
        <h1 className="text-3xl font-bold text-zinc-900 dark:text-zinc-50 mb-2">
          WASM Image Processor
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400 text-sm">
          Rust → WebAssembly · compress &amp; resize in the browser
        </p>
      </header>

      {loading && (
        <p className="text-zinc-500 animate-pulse">Loading WASM module…</p>
      )}
      {error && (
        <p className="text-red-500">Failed to load WASM: {error.message}</p>
      )}

      {!loading && !error && (
        <div className="flex flex-col sm:flex-row gap-6">
          <label className="flex flex-col items-center justify-center w-48 h-36 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-600 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
            <span className="text-2xl mb-1">🗜️</span>
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Compress
            </span>
            <span className="text-xs text-zinc-400 mt-1">pick an image</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={working}
              onChange={handleCompress}
            />
          </label>

          <label className="flex flex-col items-center justify-center w-48 h-36 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-600 cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
            <span className="text-2xl mb-1">🔳</span>
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Resize
            </span>
            <span className="text-xs text-zinc-400 mt-1">400 px wide</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={working}
              onChange={handleResize}
            />
          </label>
        </div>
      )}

      {working && (
        <p className="text-zinc-500 animate-pulse">Processing…</p>
      )}

      {result && (
        <div className="flex flex-col items-center gap-3 bg-white dark:bg-zinc-800 rounded-2xl p-6 shadow-sm w-full max-w-sm">
          <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-200">
            {result.label}
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={result.url}
            alt="processed"
            className="max-w-full rounded-lg border border-zinc-200 dark:border-zinc-700"
          />
          <div className="text-xs text-zinc-500 dark:text-zinc-400 text-center leading-5">
            <span>Original: {fmt(result.originalSize)}</span>
            {" → "}
            <span>Output: {fmt(result.processedSize)}</span>
            <br />
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Savings:{" "}
              {(
                ((result.originalSize - result.processedSize) /
                  result.originalSize) *
                100
              ).toFixed(1)}
              %
            </span>
          </div>
          <a
            href={result.url}
            download="processed-image"
            className="mt-1 text-xs underline text-blue-500 hover:text-blue-400"
          >
            Download
          </a>
        </div>
      )}
    </div>
  );
}
