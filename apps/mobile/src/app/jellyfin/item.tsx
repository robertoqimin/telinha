import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, View } from 'react-native';
import { Chips } from '../../components/Chips';
import { EmptyState } from '../../components/EmptyState';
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
import { PosterJellyfin } from '../../components/PosterJellyfin';
import { useCarregar } from '../../hooks/useCarregar';
import { abrirItemJellyfin, assistirJellyfin } from '../../navegacao';
import * as jf from '@telinha/core/sources/jellyfin';
import { formatarDuracao } from '../../store/biblioteca';
import { useFontes, useServidor } from '../../store/fontes';
import { LARGURA_POSTER } from '../../tamanhos';
import { cores, criarEstilos, useTemaAtual } from '../../theme';

type Aba = 'principal' | 'detalhes';
const TIPO: Partial<Record<string, string>> = { Movie: 'Filme', Series: 'Série', Episode: 'Episódio', Video: 'Vídeo', BoxSet: 'Coleção', Folder: 'Pasta' };

/** Página de um filme, série, episódio ou coleção do Jellyfin, no mesmo estilo da página dos add-ons. */
export default function ItemJellyfinScreen() {
  useTemaAtual();
  const { servidor: servidorId, id } = useLocalSearchParams<{ servidor: string; id: string }>();
  const servidor = useServidor(servidorId);
  const deviceId = useFontes((s) => s.deviceId);

  const { dados: item, erro, carregando, recarregar } = useCarregar(
    servidor ? () => jf.item(servidor, deviceId, id) : null,
    [servidor, deviceId, id],
  );

  if (!servidor) {
    return <EmptyState icone="server-outline" titulo="Servidor não encontrado" texto="Ele pode ter sido removido da Biblioteca." />;
  }
  if (!item) {
    return carregando ? (
      <ActivityIndicator style={{ flex: 1 }} size="large" color={cores.destaque} />
    ) : (
      <EmptyState icone="cloud-offline-outline" titulo="Não consegui abrir" texto={erro} acao={{ rotulo: 'Tentar de novo', onPress: recarregar }} />
    );
  }

  const atualizar = <RefreshControl refreshing={carregando} onRefresh={recarregar} tintColor={cores.textoSecundario} />;
  return (
    <PaginaTitulo refreshControl={atualizar}>
      {item.Type === 'Series' ? (
        <Serie servidor={servidor} deviceId={deviceId} serie={item} />
      ) : item.Type === 'Movie' || item.Type === 'Video' || item.Type === 'Episode' ? (
        <Filme servidor={servidor} item={item} />
      ) : (
        <Colecao servidor={servidor} deviceId={deviceId} pasta={item} />
      )}
    </PaginaTitulo>
  );
}

function dadosDoTopo(servidor: jf.ServidorJellyfin, item: jf.ItemJellyfin, botao: BotaoPrincipal, extra: Partial<DadosTopo> = {}): DadosTopo {
  const duracao = item.Type !== 'Series' ? jf.ticksParaSegundos(item.RunTimeTicks) : 0;
  return {
    titulo: item.Name,
    logo: jf.logo(servidor, item),
    fundo: jf.fundo(servidor, item),
    poster: jf.poster(servidor, item, 500),
    nota: item.CommunityRating ? { fonte: 'estrela', valor: item.CommunityRating.toFixed(1) } : undefined,
    classificacao: item.OfficialRating,
    dados: [item.ProductionYear ? String(item.ProductionYear) : '', duracao ? formatarDuracao(duracao) : ''].filter(Boolean),
    generos: item.Genres,
    sinopse: item.Overview,
    botao,
    ...extra,
  };
}

function Detalhes({ servidor, item }: { servidor: jf.ServidorJellyfin; item: jf.ItemJellyfin }) {
  const duracao = item.Type !== 'Series' ? jf.ticksParaSegundos(item.RunTimeTicks) : 0;
  return (
    <DetalhesTitulo
      sinopse={item.Overview}
      linhas={[
        ['Gêneros', item.Genres?.join(', ')],
        ['Ano', item.ProductionYear ? String(item.ProductionYear) : undefined],
        ['Duração', duracao ? formatarDuracao(duracao) : undefined],
        ['Classificação', item.OfficialRating],
        ['Nota', item.CommunityRating ? item.CommunityRating.toFixed(1) : undefined],
        ['Tipo', TIPO[item.Type] ?? item.Type],
        ['Servidor', servidor.nome],
      ]}
    />
  );
}

/** Filme, vídeo ou episódio avulso: assistir (ou continuar) e os detalhes. */
function Filme({ servidor, item }: { servidor: jf.ServidorJellyfin; item: jf.ItemJellyfin }) {
  const { largo, margem } = useLayoutTitulo();
  const posicao = jf.ticksParaSegundos(item.UserData?.PlaybackPositionTicks);
  const duracao = jf.ticksParaSegundos(item.RunTimeTicks);
  const continuar = posicao > 5 && !item.UserData?.Played;
  const botao = { rotulo: continuar ? 'Continuar' : 'Assistir', acao: () => assistirJellyfin(servidor.id, item.Id) };
  const progresso = continuar && duracao ? { fracao: posicao / duracao, faltamSegundos: duracao - posicao } : undefined;
  const episodio = item.Type === 'Episode';
  return (
    <>
      <TopoTitulo
        dados={dadosDoTopo(servidor, item, botao, {
          progresso,
          // Num episódio, o título grande é o nome da série; o episódio vai nos dados.
          ...(episodio && item.SeriesName ? { titulo: item.SeriesName, logo: undefined, dados: [jf.rotuloEpisodio(item), item.Name].filter(Boolean) } : {}),
        })}
        largo={largo}
      />
      <AbasTitulo abas={[['detalhes', 'Detalhes']]} atual="detalhes" onMudar={() => {}} margem={margem} />
      <View style={{ paddingHorizontal: margem, paddingTop: 20 }}>
        <Detalhes servidor={servidor} item={item} />
      </View>
    </>
  );
}

function Serie({ servidor, deviceId, serie }: { servidor: jf.ServidorJellyfin; deviceId: string; serie: jf.ItemJellyfin }) {
  const { largo, margem } = useLayoutTitulo();
  const [aba, setAba] = useState<Aba>('principal');
  const { dados: temporadas } = useCarregar(() => jf.temporadas(servidor, deviceId, serie.Id), [servidor, deviceId, serie.Id]);
  const { dados: proximo, carregando: buscandoProximo } = useCarregar(
    () => jf.proximoEpisodio(servidor, deviceId, serie.Id),
    [servidor, deviceId, serie.Id],
  );

  const posicao = proximo ? jf.ticksParaSegundos(proximo.UserData?.PlaybackPositionTicks) : 0;
  const duracao = proximo ? jf.ticksParaSegundos(proximo.RunTimeTicks) : 0;
  const continuar = posicao > 5;
  const botao: BotaoPrincipal = proximo
    ? { rotulo: `${continuar ? 'Continuar' : 'Assistir'} ${jf.rotuloEpisodio(proximo)}`.trim(), acao: () => assistirJellyfin(servidor.id, proximo.Id) }
    : buscandoProximo
      ? { rotulo: 'Carregando…', carregando: true }
      : null;
  const nTemporadas = temporadas?.length ?? 0;

  return (
    <>
      <TopoTitulo
        dados={dadosDoTopo(servidor, serie, botao, {
          dados: [
            serie.ProductionYear ? String(serie.ProductionYear) : '',
            nTemporadas ? `${nTemporadas} ${nTemporadas === 1 ? 'temporada' : 'temporadas'}` : 'Série',
          ].filter(Boolean),
          progresso: continuar && duracao ? { fracao: posicao / duracao, faltamSegundos: duracao - posicao } : undefined,
        })}
        largo={largo}
      />
      <AbasTitulo
        abas={[
          ['principal', 'Episódios'],
          ['detalhes', 'Detalhes'],
        ]}
        atual={aba}
        onMudar={setAba}
        margem={margem}
      />
      <View style={{ paddingHorizontal: margem, paddingTop: 20 }}>
        {aba === 'detalhes' ? (
          <Detalhes servidor={servidor} item={serie} />
        ) : (
          <Episodios servidor={servidor} deviceId={deviceId} serie={serie} temporadas={temporadas} inicial={proximo?.SeasonId} largo={largo} margem={margem} />
        )}
      </View>
    </>
  );
}

function Episodios({
  servidor,
  deviceId,
  serie,
  temporadas,
  inicial,
  largo,
  margem,
}: {
  servidor: jf.ServidorJellyfin;
  deviceId: string;
  serie: jf.ItemJellyfin;
  temporadas?: jf.ItemJellyfin[];
  /** Temporada do próximo episódio, onde a lista começa. */
  inicial?: string;
  largo: boolean;
  margem: number;
}) {
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const temporadaId = escolhida ?? inicial ?? temporadas?.[0]?.Id;
  const chips = useMemo(() => (temporadas ?? []).map((t) => ({ valor: t.Id, rotulo: t.Name })), [temporadas]);
  const { dados: episodios, carregando, erro } = useCarregar(
    temporadas ? () => jf.episodios(servidor, deviceId, serie.Id, temporadas.length ? temporadaId : undefined) : null,
    [servidor, deviceId, serie.Id, temporadaId, temporadas],
  );

  return (
    <View style={{ gap: 8 }}>
      {chips.length > 1 ? (
        <View style={{ marginHorizontal: -margem, marginBottom: 8 }}>
          <Chips itens={chips} selecionado={temporadaId ?? null} onSelecionar={setEscolhida} />
        </View>
      ) : null}
      {carregando && !episodios ? <ActivityIndicator color={cores.destaque} style={{ alignSelf: 'flex-start' }} /> : null}
      {erro ? <AvisoTitulo texto={erro} /> : null}
      {episodios && !episodios.length ? <AvisoTitulo texto="Nenhum episódio nesta temporada." /> : null}
      {episodios?.map((ep, i) => {
        const duracao = jf.ticksParaSegundos(ep.RunTimeTicks);
        const posicao = jf.ticksParaSegundos(ep.UserData?.PlaybackPositionTicks);
        const visto = !!ep.UserData?.Played;
        const emAndamento = !visto && posicao > 5 && duracao > 0;
        return (
          <LinhaEpisodio
            key={ep.Id}
            imagem={jf.imagemLarga(servidor, ep, 600)}
            cabecalho={[ep.ParentIndexNumber != null ? `T${ep.ParentIndexNumber}` : '', ep.IndexNumber != null ? `E${ep.IndexNumber}` : '']
              .filter(Boolean)
              .join(' ')}
            titulo={ep.Name}
            dados={[
              emAndamento ? `Faltam ${formatarDuracao(duracao - posicao)}` : duracao ? formatarDuracao(duracao) : '',
              visto ? 'Assistido' : '',
            ].filter(Boolean)}
            sinopse={ep.Overview}
            fracao={emAndamento ? posicao / duracao : undefined}
            visto={visto}
            largo={largo}
            primeiro={i === 0}
            onPress={() => assistirJellyfin(servidor.id, ep.Id)}
          />
        );
      })}
    </View>
  );
}

/** Coleções e pastas: o topo e, embaixo, o que tem dentro. */
function Colecao({ servidor, deviceId, pasta }: { servidor: jf.ServidorJellyfin; deviceId: string; pasta: jf.ItemJellyfin }) {
  const { largo, margem } = useLayoutTitulo();
  const { dados, carregando } = useCarregar(
    () => jf.itensDaBiblioteca(servidor, deviceId, { Id: pasta.Id }, { limite: 200 }),
    [servidor, deviceId, pasta.Id],
  );
  const total = dados?.Items.length;
  return (
    <>
      <TopoTitulo
        dados={dadosDoTopo(servidor, pasta, null, { dados: [TIPO[pasta.Type] ?? '', total ? `${total} ${total === 1 ? 'item' : 'itens'}` : ''].filter(Boolean) })}
        largo={largo}
      />
      <View style={{ paddingHorizontal: margem, paddingTop: 28 }}>
        {carregando && !dados ? <ActivityIndicator color={cores.destaque} style={{ alignSelf: 'flex-start' }} /> : null}
        <View style={styles.grade}>
          {dados?.Items.map((i) => (
            <View key={i.Id} style={largo ? { width: LARGURA_POSTER } : styles.celula}>
              <PosterJellyfin servidor={servidor} item={i} onPress={(x) => abrirItemJellyfin(servidor.id, x)} />
            </View>
          ))}
        </View>
      </View>
    </>
  );
}

const styles = criarEstilos(() => ({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  celula: { width: '30.5%' },
}));
