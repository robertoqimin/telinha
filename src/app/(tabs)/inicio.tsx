import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ReactNode, useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { AvisoTopo } from '../../components/AvisoTopo';
import { CartaoContinuar } from '../../components/CartaoContinuar';
import { ChannelCard } from '../../components/ChannelCard';
import { MidiaCard } from '../../components/MidiaCard';
import { ProgressoCarregamento } from '../../components/ProgressoCarregamento';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonList } from '../../components/SkeletonList';
import { useCanais, useCanaisVisiveis, useCategorias } from '../../hooks/useCanais';
import { useContinuarServidores } from '../../hooks/useContinuarServidores';
import { abrirCanal, abrirMidia, continuarAssistindo } from '../../navegacao';
import { useBiblioteca } from '../../store/biblioteca';
import { Continuar, useContinuar } from '../../store/continuar';
import { useFavoritos } from '../../store/favoritos';
import { useHistorico } from '../../store/historico';
import { usePlaylists } from '../../store/playlists';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { Channel, Midia } from '../../types';

/** O que tem progresso para continuar: vídeos do celular e séries/filmes de servidores e add-ons. */
type ItemContinuar = { tipo: 'midia'; midia: Midia } | { tipo: 'remoto'; item: Continuar };

// Categorias mostradas primeiro na Início, se existirem.
const DESTAQUES = ['Notícias', 'Geral', 'Esportes', 'Infantil', 'Filmes', 'Música'];
const POR_CARROSSEL = 12;

export default function Inicio() {
  useTemaAtual();
  const todos = useCanais();
  // Nas categorias, só canais que não estão fora do ar.
  const canais = useCanaisVisiveis(null);
  const categorias = useCategorias(canais);
  const favoritosIds = useFavoritos((s) => s.ids);
  const historico = useHistorico((s) => s.itens);
  const midias = useBiblioteca((s) => s.midias);
  const remotos = useContinuar((s) => s.itens);
  // O que está em andamento nos servidores Jellyfin, mesmo se começou em outro aparelho.
  const doServidor = useContinuarServidores();
  const carregando = usePlaylists((s) => s.carregando);
  const iniciado = usePlaylists((s) => s.iniciado);
  const erro = usePlaylists((s) => s.erro);
  const aviso = usePlaylists((s) => s.aviso);
  const atualizarTodas = usePlaylists((s) => s.atualizarTodas);

  const porId = useMemo(() => new Map(todos.map((c) => [c.id, c])), [todos]);
  const favoritos = useMemo(
    () => favoritosIds.map((id) => porId.get(id)).filter((c): c is Channel => !!c),
    [favoritosIds, porId],
  );
  // Canais, vídeos do celular e séries/filmes de servidores e add-ons, do mais recente para o mais antigo.
  const continuar = useMemo(() => {
    const midiaPorId = new Map(midias.map((m) => [m.id, m]));
    const itens: { em: number; item: ItemContinuar }[] = [];
    const midiasVistas = new Set<string>();
    for (const i of historico) {
      // Canais ficam numa faixa própria (Canais recentes): zapear não empurra os vídeos para fora daqui.
      if (i.tipo !== 'canal') {
        const midia = midiaPorId.get(i.refId);
        if (midia) {
          midiasVistas.add(midia.id);
          itens.push({ em: i.assistidoEm, item: { tipo: 'midia', midia } });
        }
      }
    }
    // Vídeos do celular pela metade, mesmo que os canais já tenham ocupado o histórico.
    for (const m of midias) {
      if (!midiasVistas.has(m.id) && m.posicao > 0) itens.push({ em: m.assistidaEm ?? m.adicionadaEm, item: { tipo: 'midia', midia: m } });
    }
    // Séries e filmes: o registro mais recente vale (o do app ou o do servidor).
    const remotosPorChave = new Map<string, Continuar>();
    for (const r of [...remotos, ...doServidor.itens]) {
      const antes = remotosPorChave.get(r.chave);
      if (!antes || r.atualizadoEm > antes.atualizadoEm) remotosPorChave.set(r.chave, r);
    }
    for (const r of remotosPorChave.values()) itens.push({ em: r.atualizadoEm, item: { tipo: 'remoto', item: r } });
    itens.sort((a, b) => b.em - a.em);
    return itens.slice(0, POR_CARROSSEL).map((i) => i.item);
  }, [historico, midias, remotos, doServidor.itens]);
  const canaisRecentes = useMemo(
    () =>
      historico
        .filter((i) => i.tipo === 'canal')
        .map((i) => porId.get(i.refId))
        .filter((c): c is Channel => !!c)
        .slice(0, POR_CARROSSEL),
    [historico, porId],
  );

  const secoes = useMemo(() => {
    const nomes = categorias.map((c) => c.nome);
    const ordem = [...DESTAQUES.filter((d) => nomes.includes(d)), ...nomes.filter((n) => !DESTAQUES.includes(n) && n !== 'Outros')];
    return ordem.slice(0, 8).map((nome) => ({
      nome,
      canais: canais.filter((c) => c.categorias.includes(nome)),
    }));
  }, [canais, categorias]);

  if (!todos.length && (carregando || !iniciado)) return <SkeletonList />;
  if (!todos.length && !continuar.length && !canaisRecentes.length) {
    return (
      <EmptyState
        icone="tv-outline"
        titulo={erro ? 'Não consegui carregar os canais' : 'Nenhum canal ainda'}
        texto={erro ?? 'Puxe para atualizar ou adicione uma lista em Ajustes.'}
        acao={{ rotulo: 'Tentar de novo', onPress: atualizarTodas }}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={carregando}
          onRefresh={() => {
            atualizarTodas();
            doServidor.atualizar();
          }}
          tintColor={cores.texto}
        />
      }
    >
      <AvisoTopo texto={aviso} />
      <ProgressoCarregamento />

      {continuar.length > 0 && (
        <Faixa titulo="Continue assistindo">
          <FlatList
            horizontal
            data={continuar}
            keyExtractor={(i) => (i.tipo === 'midia' ? i.midia.id : i.item.chave)}
            renderItem={({ item }) =>
              item.tipo === 'midia' ? (
                <MidiaCard midia={item.midia} onPress={abrirMidia} variante="carrossel" />
              ) : (
                <CartaoContinuar
                  item={item.item}
                  formato="poster"
                  onPress={continuarAssistindo}
                  // O que vem do servidor voltaria na próxima atualização; por isso não oferece "Remover".
                  removivel={!doServidor.itens.some((d) => d.chave === item.item.chave)}
                />
              )
            }
            contentContainerStyle={[styles.carrossel, { alignItems: 'flex-start' }]}
            showsHorizontalScrollIndicator={false}
          />
        </Faixa>
      )}

      {canaisRecentes.length > 0 ? <Carrossel titulo="Canais recentes" canais={canaisRecentes} /> : null}

      {favoritos.length > 0 ? <Carrossel titulo="Favoritos" canais={favoritos} /> : null}

      {secoes.map((secao) => (
        <Carrossel
          key={secao.nome}
          titulo={secao.nome}
          canais={secao.canais}
          onVerTudo={() => router.navigate({ pathname: '/canais', params: { categoria: secao.nome } })}
        />
      ))}

      <Pressable style={styles.verTodos} onPress={() => router.navigate('/canais')}>
        <Text style={styles.verTodosTexto}>Ver todos os {canais.length} canais</Text>
        <Ionicons name="arrow-forward" size={18} color={cores.destaque} />
      </Pressable>
    </ScrollView>
  );
}

type CarrosselProps = {
  titulo: string;
  canais: Channel[];
  /** "Ver tudo (N)" à direita do título, como nas faixas da Biblioteca. */
  onVerTudo?: () => void;
};

function Carrossel({ titulo, canais, onVerTudo }: CarrosselProps) {
  useTemaAtual();
  return (
    <Faixa titulo={titulo} total={canais.length} onVerTudo={onVerTudo}>
      <FlatList
        horizontal
        data={canais.slice(0, POR_CARROSSEL)}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <ChannelCard canal={item} onPress={(c) => abrirCanal(c, canais)} />}
        contentContainerStyle={styles.carrossel}
        showsHorizontalScrollIndicator={false}
      />
    </Faixa>
  );
}

/** Título da seção no mesmo formato das faixas da Biblioteca. */
function Faixa({ titulo, total, onVerTudo, children }: { titulo: string; total?: number; onVerTudo?: () => void; children: ReactNode }) {
  useTemaAtual();
  return (
    <View style={styles.secao}>
      <View style={styles.cabecalho}>
        <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
        {onVerTudo ? (
          <Pressable onPress={onVerTudo} hitSlop={10} style={styles.verTudo} accessibilityRole="link">
            <Text style={styles.verTudoTexto}>{total ? `Ver tudo (${total})` : 'Ver tudo'}</Text>
            <Ionicons name="chevron-forward" size={16} color={cores.destaque} />
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  container: { paddingVertical: 12, gap: 22 },
  secao: { gap: 10 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, gap: 12 },
  titulo: { color: cores.texto, fontSize: 17, fontWeight: '700', flex: 1 },
  verTudo: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  verTudoTexto: { color: cores.destaque, fontSize: 14, fontWeight: '600' },
  carrossel: { paddingHorizontal: 16, gap: 12 },
  verTodos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 16 },
  verTodosTexto: { color: cores.destaque, fontSize: 15, fontWeight: '600' },
}));
