// No celular o player nativo toca os formatos de vídeo comuns (H.264, HEVC...): nunca fica sem imagem
// por causa do formato. A versão web/desktop (useSemImagem.web.ts) é que precisa conferir.
export function useSemImagem(_chave: string) {
  return false;
}
