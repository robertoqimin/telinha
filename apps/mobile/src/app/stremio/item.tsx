import { useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { create } from 'zustand';
import { Chips } from '../../components/Chips';
import { EmptyState } from '../../components/EmptyState';
import { ListaLinks, usarLink, type Contexto } from '../../components/ListaLinks';
import {
  AbasTitulo,
  AvisoTitulo,
  BotaoPrincipal,
  DadosTopo,
  DetalhesTitulo,
  LinhaEpisodio,
  PaginaTitulo,
  TopoTitulo,
  useLayoutTitulo,
} from '../../components/PaginaTitulo';
import { useCarregar } from '../../hooks/useCarregar';
import { abrirLinksStremio } from '../../navegacao';
import * as st from '@telinha/core/sources/stremio';
import { formatarDuracao } from '../../store/biblioteca';
import { useFontes } from '../../store/fontes';
import { Progresso, useProgressoStremio } from '../../store/progressoStremio';
import { cores, useTemaAtual } from '../../theme';

type Aba = 'principal' | 'detalhes';

/** Página de um filme ou série de add-on: topo com imagem e botão de assistir; episódios (ou links) e detalhes. */
export default function ItemStremio() {
  useTemaAtual();
  const { addon, tipo, id } = useLocalSearchParams<{ addon: string; tipo: string; id: string }>();
  const addons = useFontes((s) => s.addons);
  const { largo, margem } = useLayoutTitulo();
  const [aba, setAba] = useState<Aba>('principal');
  const { dados: meta, carregando, erro, recarregar } = useCarregar(
    () => st.meta(addons, tipo, id, addon),
    [addons, tipo, id, addon],
  );

  if (carregando && !meta) return <ActivityIndicator style={{ flex: 1 }} size="large" color={cores.destaque} />;
  if (erro) return <EmptyState icone="cloud-offline-outline" titulo="Não consegui abrir" texto={erro} acao={{ rotulo: 'Tentar de novo', onPress: recarregar }} />;

  // Sem add-on de detalhes: ainda dá para procurar links pelo id.
  const m: st.Meta = meta ?? { id, type: tipo, name: 'Sem detalhes' };
  const serie = m.type !== 'movie' && !!m.videos?.length;

  return (
    <PaginaTitulo>
      {serie ? <TopoSerie meta={m} addonId={addon} largo={largo} /> : <TopoFilme meta={m} addonId={addon} largo={largo} existe={!!meta} />}
      <AbasTitulo
        abas={[
          ['principal', serie ? 'Episódios' : 'Formas de assistir'],
          ['detalhes', 'Detalhes'],
        ]}
        atual={aba}
        onMudar={setAba}
        margem={margem}
      />
      <View style={{ paddingHorizontal: margem, paddingTop: 20 }}>
        {aba === 'detalhes' ? (
          <DetalhesTitulo
            sinopse={m.description}
            linhas={[
              ['Gêneros', m.genres?.join(', ')],
              ['Lançamento', m.releaseInfo ? String(m.releaseInfo) : undefined],
              ['Duração', m.runtime],
              ['Nota no IMDb', m.imdbRating],
              ['Tipo', m.type === 'movie' ? 'Filme' : m.type === 'series' ? 'Série' : m.type],
            ]}
          />
        ) : serie ? (
          <Episodios meta={m} addonId={addon} largo={largo} margem={margem} />
        ) : (
          <LinksDoFilme meta={m} addonId={addon} existe={!!meta} />
        )}
      </View>
    </PaginaTitulo>
  );
}

// ---------- Topo ----------

function dadosDoTopo(meta: st.Meta, botao: BotaoPrincipal, progresso?: Progresso, temporadas?: number): DadosTopo {
  return {
    titulo: meta.name,
    logo: meta.logo,
    fundo: meta.background,
    poster: meta.poster,
    nota: meta.imdbRating ? { fonte: 'imdb', valor: meta.imdbRating } : undefined,
    dados: [
      meta.releaseInfo ? String(meta.releaseInfo) : '',
      meta.runtime ?? '',
      temporadas ? `${temporadas} ${temporadas === 1 ? 'temporada' : 'temporadas'}` : meta.type === 'movie' ? 'Filme' : 'Série',
    ].filter(Boolean),
    generos: meta.genres,
    sinopse: meta.description,
    botao,
    progresso:
      progresso?.posicao && progresso.duracao
        ? { fracao: progresso.posicao / progresso.duracao, faltamSegundos: progresso.duracao - progresso.posicao }
        : undefined,
  };
}

function contextoDoFilme(m: st.Meta, addonId: string): Contexto {
  return { videoId: m.id, metaId: m.id, tipo: m.type, addonId, nome: m.name, imagem: m.poster };
}

/** Links do filme, achados pela aba "Formas de assistir" e usados pelo botão "Assistir" do topo. */
const useLinksDoFilme = create<{ id?: string; links?: st.StreamDoAddon[] }>(() => ({}));

function TopoFilme({ meta, addonId, largo, existe }: { meta: st.Meta; addonId: string; largo: boolean; existe: boolean }) {
  const salvo = useProgressoStremio((s) => s.itens[meta.id]);
  const links = useLinksDoFilme((s) => (s.id === meta.id ? s.links : undefined));
  const primeiro = links?.find((s) => st.comoTocar(s) === 'player');

  const botao: BotaoPrincipal = !existe
    ? null
    : !links
      ? { rotulo: 'Procurando links…', carregando: true }
      : primeiro
        ? { rotulo: salvo?.posicao ? 'Continuar' : 'Assistir', acao: () => usarLink(primeiro, contextoDoFilme(meta, addonId), meta) }
        : { rotulo: 'Nenhum link toca aqui', desativado: true };

  return <TopoTitulo dados={dadosDoTopo(meta, botao, salvo)} largo={largo} />;
}

/** Episódio por onde continuar: o último visto (se parou no meio) ou o seguinte a ele. */
function proximoEpisodio(videos: st.Video[], progresso: Record<string, Progresso>) {
  const vistos = videos.map((v) => progresso[v.id]).filter(Boolean);
  if (!vistos.length) return { video: videos[0], continuar: false };
  vistos.sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  const i = videos.findIndex((v) => v.id === vistos[0].videoId);
  if (vistos[0].posicao > 0) return { video: videos[i], continuar: true };
  return { video: videos[i + 1] ?? videos[i], continuar: true };
}

function TopoSerie({ meta, addonId, largo }: { meta: st.Meta; addonId: string; largo: boolean }) {
  const progresso = useProgressoStremio((s) => s.itens);
  const temporadas = useMemo(() => st.temporadasDe(meta.videos ?? []), [meta.videos]);
  // Na ordem das temporadas (especiais, temporada 0, por último).
  const videos = useMemo(
    () => [...temporadas.filter((t) => t.numero > 0), ...temporadas.filter((t) => t.numero === 0)].flatMap((t) => t.videos),
    [temporadas],
  );
  const { video, continuar } = proximoEpisodio(videos, progresso);
  const rotulo = video ? st.rotuloVideo(video) : '';
  const botao: BotaoPrincipal = video
    ? { rotulo: `${continuar ? 'Continuar' : 'Assistir'}${rotulo ? ` ${rotulo}` : ''}`, acao: () => abrirEpisodio(meta, addonId, video) }
    : null;
  const p = video ? progresso[video.id] : undefined;
  return <TopoTitulo dados={dadosDoTopo(meta, botao, p, temporadas.filter((t) => t.numero > 0).length)} largo={largo} />;
}

function abrirEpisodio(meta: st.Meta, addonId: string, v: st.Video) {
  abrirLinksStremio({ addon: addonId, tipo: meta.type, videoId: v.id, metaId: meta.id, nome: meta.name, rotulo: st.rotuloVideo(v), imagem: meta.poster });
}

// ---------- Abas ----------

function LinksDoFilme({ meta, addonId, existe }: { meta: st.Meta; addonId: string; existe: boolean }) {
  const aoCarregar = useCallback((links: st.StreamDoAddon[]) => useLinksDoFilme.setState({ id: meta.id, links }), [meta.id]);
  return (
    <View style={{ gap: 12, maxWidth: 900 }}>
      {!existe ? <AvisoTitulo texto="Nenhum add-on instalado tem os detalhes deste item. Os links ainda podem aparecer abaixo." /> : null}
      <ListaLinks tipo={meta.type} videoId={meta.id} meta={meta} contexto={contextoDoFilme(meta, addonId)} aoCarregar={aoCarregar} />
    </View>
  );
}

function Episodios({ meta, addonId, largo, margem }: { meta: st.Meta; addonId: string; largo: boolean; margem: number }) {
  const temporadas = useMemo(() => st.temporadasDe(meta.videos ?? []), [meta.videos]);
  const progresso = useProgressoStremio((s) => s.itens);
  // Começa na temporada do episódio por onde continuar.
  const inicial = useMemo(() => {
    const { video } = proximoEpisodio(meta.videos ?? [], progresso);
    return video?.season ?? temporadas[0]?.numero ?? 0;
    // Só na abertura: depois, a temporada é a que a pessoa escolher.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta.videos]);
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const atual = temporadas.find((t) => t.numero === (escolhida ?? inicial)) ?? temporadas[0];

  return (
    <View style={{ gap: 8 }}>
      {temporadas.length > 1 ? (
        <View style={{ marginHorizontal: -margem, marginBottom: 8 }}>
          <Chips
            itens={temporadas.map((t) => ({ valor: String(t.numero), rotulo: t.nome }))}
            selecionado={String(atual?.numero)}
            onSelecionar={(v) => setEscolhida(Number(v))}
          />
        </View>
      ) : null}
      {atual?.videos.map((v, i) => {
        const p = progresso[v.id];
        const numero = st.numeroVideo(v);
        return (
          <LinhaEpisodio
            key={v.id}
            imagem={v.thumbnail || meta.background || meta.poster}
            cabecalho={[v.season ? `T${v.season}` : '', numero != null ? `E${numero}` : ''].filter(Boolean).join(' ')}
            titulo={st.tituloVideo(v)}
            dados={[
              v.released ? new Date(v.released).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
              p?.posicao && p.duracao ? `Faltam ${formatarDuracao(p.duracao - p.posicao)}` : '',
            ].filter(Boolean)}
            sinopse={v.overview || v.description}
            fracao={p?.posicao && p.duracao ? p.posicao / p.duracao : undefined}
            largo={largo}
            primeiro={i === 0}
            onPress={() => abrirEpisodio(meta, addonId, v)}
          />
        );
      })}
    </View>
  );
}
