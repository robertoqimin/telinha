export type StatusCanal = 'desconhecido' | 'no-ar' | 'fora-do-ar';

export type Channel = {
  id: string;
  nome: string;
  logo?: string;
  grupo: string;
  categorias: string[];
  url: string;
  headers?: Record<string, string>;
  playlistId: string;
  epgId?: string;
  status: StatusCanal;
};

export type HistoricoItem = {
  tipo: 'canal' | 'midia';
  refId: string;
  assistidoEm: number;
  /** Posição em segundos (só para mídias da biblioteca). */
  posicao?: number;
};

export type TipoPlaylist = 'url' | 'arquivo' | 'avulso' | 'padrao';

export type Playlist = {
  id: string;
  nome: string;
  url?: string;
  tipo: TipoPlaylist;
  ativa: boolean;
  somenteHls?: boolean;
  epgUrl?: string;
  totalCanais: number;
  atualizadaEm?: number;
};

/** Vídeo ou áudio importado para a biblioteca (fica na pasta do app). */
export type Midia = {
  id: string;
  nome: string;
  tipo: 'video' | 'audio';
  /** Nome do arquivo dentro da pasta da biblioteca (o caminho completo muda entre instalações no iPhone). */
  arquivo: string;
  miniatura?: string;
  /** Arquivo de legenda (.srt/.vtt) na pasta da biblioteca, escolhido pela pessoa. */
  legenda?: string;
  extensao: string;
  tamanho: number;
  /** Em segundos; 0 enquanto não for conhecida. */
  duracao: number;
  /** Onde a pessoa parou, em segundos. */
  posicao: number;
  adicionadaEm: number;
  assistidaEm?: number;
};
