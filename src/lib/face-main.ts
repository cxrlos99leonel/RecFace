/**
 * Plano B: reconhecimento na própria thread da página.
 * Usado só quando o navegador não consegue rodar o worker (navegadores antigos).
 */
import { createEngine, type FaceReading } from "./face-engine";

let engine: Promise<Awaited<ReturnType<typeof createEngine>>> | null = null;

export function loadModelsMain(modelsUrl: string): Promise<string> {
  engine ??= createEngine(modelsUrl).catch((e) => {
    engine = null;
    throw e;
  });
  return engine.then((e) => e.backend);
}

export async function detectMain(source: HTMLVideoElement | HTMLCanvasElement): Promise<FaceReading | null> {
  return (await engine!).analyze(source);
}
