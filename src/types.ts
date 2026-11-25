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
