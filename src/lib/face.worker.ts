/// <reference lib="webworker" />
/**
 * Worker de reconhecimento facial.
 *
 * Roda a Human (TensorFlow.js) fora da thread da interface, para que a
 * câmera, as animações e os cliques continuem fluidos durante a leitura.
 * Recebe quadros como ImageBitmap e devolve vetor facial + notas de vivacidade.
 */
import { createEngine, type FaceReading } from "./face-engine";

const ctx = self as unknown as DedicatedWorkerGlobalScope;

type Msg = { id: number; type: "init"; modelsUrl: string } | { id: number; type: "detect"; bitmap: ImageBitmap };

let engine: Promise<Awaited<ReturnType<typeof createEngine>>> | null = null;

function init(modelsUrl: string) {
  engine ??= createEngine(modelsUrl).catch((e) => {
    engine = null;
    throw e;
  });
  return engine;
}

async function detect(bitmap: ImageBitmap): Promise<FaceReading | null> {
  const e = await engine!;
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  return e.analyze(canvas as unknown as HTMLCanvasElement);
}

ctx.onmessage = async (ev: MessageEvent<Msg>) => {
  const msg = ev.data;
  try {
    if (msg.type === "init") {
      const e = await init(msg.modelsUrl);
      ctx.postMessage({ id: msg.id, ok: true, backend: e.backend });
    } else {
      const reading = await detect(msg.bitmap);
      ctx.postMessage({ id: msg.id, ok: true, reading });
    }
  } catch (e) {
    ctx.postMessage({ id: msg.id, ok: false, error: e instanceof Error ? e.message : String(e) });
  }
};
