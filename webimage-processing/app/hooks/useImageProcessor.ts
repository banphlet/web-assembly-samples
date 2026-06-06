"use client";

import { useEffect, useRef, useState } from "react";

type WasmModule = typeof import("../../public/wasm/wasm_image_processor");

interface ImageProcessor {
  /** Compress an image buffer. quality: 1–100 (JPEG only; ignored for PNG/WebP). */
  compress(data: Uint8Array, quality: number): Uint8Array;
  /** Resize an image. Pass 0 for width or height to preserve the aspect ratio. */
  resize(data: Uint8Array, width: number, height: number): Uint8Array;
}

interface UseImageProcessorResult {
  processor: ImageProcessor | null;
  loading: boolean;
  error: Error | null;
}

/**
 * Lazily loads the Rust/WASM image-processor module once and returns a stable
 * `processor` object whose `compress` and `resize` methods mirror the WASM API.
 */
export function useImageProcessor(): UseImageProcessorResult {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const processorRef = useRef<ImageProcessor | null>(null);
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        // Dynamic import so the module is only loaded client-side.
        const mod: WasmModule = await import(
          "../../public/wasm/wasm_image_processor"
        );
        // wasm-pack --target web requires calling `default()` to init the WASM binary.
        await (mod as unknown as { default: () => Promise<void> }).default();

        if (!cancelled) {
          processorRef.current = {
            compress: (data, quality) => mod.compress(data, quality),
            resize: (data, width, height) => mod.resize(data, width, height),
          };
          setLoading(false);
          forceUpdate((n) => n + 1);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)));
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { processor: processorRef.current, loading, error };
}
