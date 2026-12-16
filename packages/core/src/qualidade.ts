// Resolução e qualidade dos vídeos: rótulos ("1080p", "4K"), leitura da resolução pelo nome de um
// link de add-on e o limite usado para economizar dados móveis.

/** Alturas que viram opção de qualidade e limite (do maior para o menor). */
export const ALTURAS_PADRAO = [2160, 1440, 1080, 720, 480, 360, 240] as const;

/**
 * Rótulo de uma resolução, pelo lado menor do vídeo (um vídeo em pé de 1080×1920 também é 1080p).
 * 2160 → "4K"; o resto → "<altura>p".
 */
export function rotuloResolucao(largura: number, altura: number) {
  const lado = Math.min(largura, altura) || Math.max(largura, altura);
  if (!lado) return undefined;
  return rotuloDaAltura(lado);
}

export function rotuloDaAltura(altura: number) {
  if (altura >= 2000) return '4K';
  // Pequenas diferenças (1072, 1088, 704, 544…) arredondam para o degrau comum mais perto.
  const perto = ALTURAS_PADRAO.find((a) => Math.abs(a - altura) <= a * 0.06);
  return `${perto ?? altura}p`;
}

/**
 * Resolução que um add-on escreveu no nome ou na descrição do link ("1080p", "4K", "720p WEB-DL"…).
 * Devolve a altura, ou nada quando o texto não diz.
 */
export function resolucaoDoTexto(texto: string): number | undefined {
  const t = texto.toLowerCase();
  const numero = /(?:^|[^\d])(2160|1440|1080|720|576|540|480|360|240)\s?[pi](?![a-z])/.exec(t);
  if (numero) return Number(numero[1]);
  if (/\b(4k|uhd)\b/.test(t)) return 2160;
  if (/\b(2k|qhd)\b/.test(t)) return 1440;
  if (/\b(fhd|full\s?hd)\b/.test(t)) return 1080;
  if (/\bhd\b/.test(t)) return 720;
  if (/\bsd\b/.test(t)) return 480;
  return undefined;
}

/**
 * Taxa (bits por segundo) pedida a um servidor que converte o vídeo, para ele caber num limite de
 * altura. Valores próximos aos usados pelos apps de streaming em H.264.
 */
export function bitrateParaAltura(altura: number) {
  if (altura >= 2160) return 20_000_000;
  if (altura >= 1440) return 12_000_000;
  if (altura >= 1080) return 8_000_000;
  if (altura >= 720) return 3_000_000;
  if (altura >= 480) return 1_500_000;
  if (altura >= 360) return 800_000;
  return 400_000;
}

/**
 * Põe na frente o que cabe no limite (o mais leve que ainda é o melhor possível dentro dele) e
 * manda para o fim o que passa do limite. Sem limite, não muda a ordem.
 * Itens sem resolução conhecida ficam entre os dois grupos, na ordem em que vieram.
 */
export function ordenarPeloLimite<T>(itens: T[], alturaDe: (item: T) => number | undefined, limite: number | null | undefined) {
  if (!limite) return { itens, recomendado: undefined as T | undefined };
  const cabem: T[] = [];
  const semInfo: T[] = [];
  const passam: T[] = [];
  for (const i of itens) {
    const a = alturaDe(i);
    if (a === undefined) semInfo.push(i);
    else if (a <= limite) cabem.push(i);
    else passam.push(i);
  }
  // Dentro do limite, o de melhor resolução vem primeiro (a ordem do add-on desempata).
  const ordenadosCabem = cabem
    .map((item, ordem) => ({ item, ordem, altura: alturaDe(item)! }))
    .sort((a, b) => b.altura - a.altura || a.ordem - b.ordem)
    .map((x) => x.item);
  return { itens: [...ordenadosCabem, ...semInfo, ...passam], recomendado: ordenadosCabem[0] };
}
