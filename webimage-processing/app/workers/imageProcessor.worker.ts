/// <reference lib="webworker" />

type WasmModule = typeof import("../../public/wasm/wasm_image_processor");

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

const ctx = self as DedicatedWorkerGlobalScope;

let wasm: WasmModule | null = null;

async function initWasm() {
  try {
    const mod: WasmModule = await import("../../public/wasm/wasm_image_processor");
    await (mod as unknown as { default: () => Promise<void> }).default();
    wasm = mod;
    const ready: WorkerStatus = { type: "ready" };
    ctx.postMessage(ready);
  } catch (err) {
    const error: WorkerStatus = {
      type: "init-error",
      error: err instanceof Error ? err.message : String(err),
    };
    ctx.postMessage(error);
  }
}

ctx.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  if (!wasm) {
    const response: WorkerResponse = {
      id: msg.id,
      ok: false,
      error: "WASM module is not initialized yet.",
    };
    ctx.postMessage(response);
    return;
  }

  try {
    const input = new Uint8Array(msg.data);
    let output: Uint8Array;

    if (msg.type === "compress") {
      output = wasm.compress(input, msg.quality);
    } else {
      output = wasm.resize(input, msg.width, msg.height);
    }

    const outBuffer = output.slice().buffer;
    const response: WorkerResponse = {
      id: msg.id,
      ok: true,
      data: outBuffer,
    };
    ctx.postMessage(response, [outBuffer]);
  } catch (err) {
    const response: WorkerResponse = {
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
    ctx.postMessage(response);
  }
};

void initWasm();
