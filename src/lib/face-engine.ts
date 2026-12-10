/**
 * Motor de reconhecimento facial (Human, @vladmandic/human).
 *
 * Roda no Web Worker (face.worker.ts) e, como plano B, na própria página
 * (face-main.ts). Para cada quadro devolve:
 *   - descriptor: vetor de 1024 números que representa o rosto;
 *   - real: nota do modelo antispoof (rosto real x imagem artificial);
 *   - live: nota do modelo liveness (rosto ao vivo x foto, tela ou gravação).
 *
 * O cache entre quadros fica desligado de propósito: numa portaria, cada
 * leitura precisa ser de quem está na frente da câmera agora.
 */
import { Human } from "@vladmandic/human";
import type { Config } from "@vladmandic/human";

export interface FaceReading {
  descriptor: number[];
  /** 0 a 1: quanto o rosto parece real (antispoof). */
  real: number;
  /** 0 a 1: quanto o rosto parece ao vivo (liveness). */
  live: number;
  /** 0 a 1: confiança da detecção. */
  score: number;
}

export function humanConfig(modelBasePath: string, backend?: Config["backend"]): Partial<Config> {
  return {
    modelBasePath,
    ...(backend ? { backend } : {}),
    debug: false,
    cacheSensitivity: 0,
    filter: { enabled: false },
    face: {
      enabled: true,
      detector: { rotation: false, maxDetected: 1, minConfidence: 0.5, skipFrames: 0, skipTime: 0, return: false },
      mesh: { enabled: true },
      iris: { enabled: false },
      emotion: { enabled: false },
      description: { enabled: true, skipFrames: 0, skipTime: 0 },
      antispoof: { enabled: true, skipFrames: 0, skipTime: 0 },
      liveness: { enabled: true, skipFrames: 0, skipTime: 0 },
    },
    body: { enabled: false },
    hand: { enabled: false },
    object: { enabled: false },
    gesture: { enabled: false },
    segmentation: { enabled: false },
  } as Partial<Config>;
}

export async function createEngine(modelBasePath: string, backend?: Config["backend"]) {
  const human = new Human(humanConfig(modelBasePath, backend));
  await human.load();
  // A primeira inferência compila os shaders: fazemos agora, não na primeira pessoa da fila.
  await human.warmup();
  return {
    backend: String(human.tf.getBackend()),
    async analyze(input: Parameters<Human["detect"]>[0]): Promise<FaceReading | null> {
      const res = await human.detect(input);
      const face = res.face?.[0];
      if (!face || !face.embedding || face.embedding.length === 0) return null;
      return {
        descriptor: Array.from(face.embedding),
        real: face.real ?? 0,
        live: face.live ?? 0,
        score: face.score ?? 0,
      };
    },
  };
}
