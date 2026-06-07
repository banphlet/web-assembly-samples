"use client";

import { useEffect, useRef, useState } from "react";

type WorkerRequest =
  | {
      id: number;
      type: "compress";
      data: ArrayBuffer;
      quality: number;
    }
  | {
      id: number;
      type: "resize";
      data: ArrayBuffer;
      width: number;
      height: number;
    };

type WorkerResponse =
  | {
      id: number;
      ok: true;
      data: ArrayBuffer;
    }
  | {
      id: number;
      ok: false;
      error: string;
    };

type WorkerStatus =
  | {
      type: "ready";
    }
  | {
      type: "init-error";
      error: string;
    };

interface ImageProcessor {
  /** Compress an image buffer. quality: 1–100 (JPEG only; PNG/WebP use lossless). */
  compress(data: Uint8Array, quality: number): Promise<Uint8Array>;
  /** Resize an image. Pass 0 for width or height to preserve the aspect ratio. */
  resize(data: Uint8Array, width: number, height: number): Promise<Uint8Array>;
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
  const [processor, setProcessor] = useState<ImageProcessor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const pendingRef = useRef(
    new Map<
      number,
      {
        resolve: (value: Uint8Array) => void;
        reject: (reason?: unknown) => void;
      }
    >()
  );
  useEffect(() => {
    let cancelled = false;
    const pending = pendingRef.current;

    const worker = new Worker(
      new URL("../workers/imageProcessor.worker.ts", import.meta.url),
      { type: "module" }
    );
    workerRef.current = worker;

    const send = (request: Omit<WorkerRequest, "id">) =>
      new Promise<Uint8Array>((resolve, reject) => {
        const id = requestIdRef.current++;
        pending.set(id, { resolve, reject });
        const message: WorkerRequest = { id, ...request };
        worker.postMessage(message, [request.data]);
      });

    worker.onmessage = (
      event: MessageEvent<WorkerStatus | WorkerResponse>
    ) => {
      const msg = event.data;

      if ("type" in msg) {
        if (cancelled) return;
        if (msg.type === "ready") {
          setProcessor({
            compress: (data, quality) =>
              send({
                type: "compress",
                data: data.slice().buffer,
                quality,
              }),
            resize: (data, width, height) =>
              send({
                type: "resize",
                data: data.slice().buffer,
                width,
                height,
              }),
          });
          setLoading(false);
          return;
        }

        setError(new Error(msg.error));
        setLoading(false);
        return;
      }

      const request = pending.get(msg.id);
      if (!request) return;
      pending.delete(msg.id);

      if (msg.ok) {
        request.resolve(new Uint8Array(msg.data));
      } else {
        request.reject(new Error(msg.error));
      }
    };

    worker.onerror = (event) => {
      if (!cancelled) {
        setError(new Error(event.message || "Worker error"));
        setLoading(false);
      }
    };

    worker.onmessageerror = () => {
      if (!cancelled) {
        setError(new Error("Failed to communicate with image worker."));
        setLoading(false);
      }
    }

    return () => {
      cancelled = true;
      worker.terminate();
      workerRef.current = null;

      for (const { reject } of pending.values()) {
        reject(new Error("Image processing worker was terminated."));
      }
      pending.clear();
    };
  }, []);

  return { processor, loading, error };
}
