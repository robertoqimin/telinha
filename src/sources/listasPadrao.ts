import { Playlist } from '../types';

// Lista pública e legal mantida pelo projeto iptv-org (canais gratuitos do Brasil).
export const LISTA_PADRAO: Playlist = {
  id: 'iptv-org-br',
  nome: 'Canais gratuitos do Brasil',
  url: 'https://iptv-org.github.io/iptv/countries/br.m3u',
  tipo: 'padrao',
  ativa: true,
  somenteHls: true,
  totalCanais: 0,
};
