import Ionicons from '@expo/vector-icons/Ionicons';
import { FlashList } from '@shopify/flash-list';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AvisoTopo } from '../../components/AvisoTopo';
import { ChannelCard } from '../../components/ChannelCard';
import { ChannelRow } from '../../components/ChannelRow';
import { EmptyState } from '../../components/EmptyState';
import { GroupChips } from '../../components/GroupChips';
import { ProgressoCarregamento } from '../../components/ProgressoCarregamento';
import { SkeletonList } from '../../components/SkeletonList';
import { nomeParaBusca, normalizar, useCanais, useCanaisVisiveis, useCategorias } from '../../hooks/useCanais';
import { abrirCanal } from '../../navegacao';
import { usePlaylists } from '../../store/playlists';
import { statusDe, useStatus } from '../../store/status';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { Channel } from '@telinha/core/types';
import { useLarguraDoConteudo } from '../../hooks/useLarguraDoConteudo';
import { LARGURA_POSTER, temBarraSuperior } from '../../tamanhos';
import { useBusca, useCampoDeBusca } from '../../store/busca';

type Linha =
  | { tipo: 'cabecalho'; nome: string; total: number }
  | { tipo: 'canal'; canal: Channel }
  /** No computador: uma fileira da grade de cartões. */
  | { tipo: 'fileira'; canais: Channel[] };

/** Espaço entre os cartões da grade (computador). */
const ESPACO = 12;

/** Quebra os canais em fileiras de `colunas` cartões (ou uma linha por canal, no celular). */
function emLinhas(canais: Channel[], colunas: number): Linha[] {
  if (colunas <= 1) return canais.map((c) => ({ tipo: 'canal', canal: c }));
  const linhas: Linha[] = [];
  for (let i = 0; i < canais.length; i += colunas) linhas.push({ tipo: 'fileira', canais: canais.slice(i, i + colunas) });
  return linhas;
}

export default function Canais() {
  useTemaAtual();
  const todos = useCanais();
  const playlists = usePlaylists((s) => s.playlists);
  const carregando = usePlaylists((s) => s.carregando);
  const iniciado = usePlaylists((s) => s.iniciado);
  const erro = usePlaylists((s) => s.erro);
  const aviso = usePlaylists((s) => s.aviso);
  const atualizarTodas = usePlaylists((s) => s.atualizarTodas);

  const registros = useStatus((s) => s.registros);
  const semInternet = useStatus((s) => s.semInternet);
  const mostrarForaDoAr = useStatus((s) => s.mostrarForaDoAr);
  const alternarMostrarForaDoAr = useStatus((s) => s.alternarMostrarForaDoAr);

  // Busca da aba: no computador o campo fica na barra superior (store/busca).
  const busca = useBusca((s) => s.textos.canais ?? '');
  const setBusca = useCallback((texto: string) => useBusca.getState().definir('canais', texto), []);
  const [categoria, setCategoria] = useState<string | null>(null);
  // "Ver tudo" de uma faixa da Início abre esta aba já filtrada pela categoria.
  // "pedido" muda a cada toque, então a mesma categoria é aplicada de novo se a pessoa trocou o chip no meio.
  const { categoria: categoriaPedida, pedido } = useLocalSearchParams<{ categoria?: string; pedido?: string }>();
  const [pedidaAplicada, setPedidaAplicada] = useState<string | undefined>();
  const marca = categoriaPedida ? `${categoriaPedida}|${pedido ?? ''}` : undefined;
  if (marca && marca !== pedidaAplicada) {
    setPedidaAplicada(marca);
    setCategoria(categoriaPedida ?? null);
  }
  // Vindo do "Ver tudo", começa sem busca (o store é de outro componente: limpa depois de renderizar).
  useEffect(() => {
    if (marca) useBusca.getState().definir('canais', '');
  }, [marca]);
  const [listaId, setListaId] = useState<string | null>(null);

  const ativas = useMemo(() => playlists.filter((p) => p.ativa), [playlists]);
  const nomeDaLista = useMemo(() => Object.fromEntries(playlists.map((p) => [p.id, p.nome])), [playlists]);
  const listaValida = listaId && ativas.some((p) => p.id === listaId) ? listaId : null;

  const visiveis = useCanaisVisiveis(listaValida);
  const categorias = useCategorias(visiveis);
  const { noTopo: buscaNoTopo } = useCampoDeBusca('canais', `Buscar entre ${visiveis.length} canais`);
  const foraDoAr = useMemo(() => todos.filter((c) => registros[c.id]?.s === 'fora-do-ar').length, [todos, registros]);

  const filtrados = useMemo(() => {
    const termo = normalizar(busca);
    return visiveis.filter(
      (c) => (!categoria || c.categorias.includes(categoria)) && (!termo || nomeParaBusca(c).includes(termo)),
    );
  }, [visiveis, busca, categoria]);

  // Em "Todos" e sem busca, a lista vem separada por categoria (na ordem dos chips), com cabeçalho fixo no topo.
  const agrupar = !categoria && !busca.trim();
  // No computador (janela larga) os canais viram uma grade de cartões, como as faixas da Início.
  const larguraTela = useLarguraDoConteudo();
  const colunas = temBarraSuperior(larguraTela)
    ? Math.max(2, Math.floor((larguraTela - 32 + ESPACO) / (LARGURA_POSTER + ESPACO)))
    : 1;
  const larguraCartao = Math.floor((larguraTela - 32 - ESPACO * (colunas - 1)) / colunas);
  const linhas = useMemo<Linha[]>(() => {
    if (!agrupar) return emLinhas(filtrados, colunas);
    const porCategoria = new Map<string, Channel[]>();
    for (const c of filtrados) {
      const cat = c.categorias[0] ?? 'Outros';
      porCategoria.set(cat, [...(porCategoria.get(cat) ?? []), c]);
    }
    const ordem = [...categorias.map((c) => c.nome).filter((n) => porCategoria.has(n)), ...[...porCategoria.keys()].filter((n) => !categorias.some((c) => c.nome === n))];
    return ordem.flatMap((nome): Linha[] => [
      { tipo: 'cabecalho', nome, total: porCategoria.get(nome)!.length },
      ...emLinhas(porCategoria.get(nome)!, colunas),
    ]);
  }, [agrupar, filtrados, categorias, colunas]);
  const cabecalhos = useMemo(() => linhas.flatMap((l, i) => (l.tipo === 'cabecalho' ? [i] : [])), [linhas]);
  // A fila do player segue a ordem que aparece na tela.
  const fila = useMemo(
    () => linhas.flatMap((l) => (l.tipo === 'canal' ? [l.canal] : l.tipo === 'fileira' ? l.canais : [])),
    [linhas],
  );
  const abrir = useCallback((canal: Channel) => abrirCanal(canal, fila), [fila]);
  const variasListas = ativas.length > 1;

  // Primeira carga: esqueleto. Erro sem cache: tela de erro com "tentar de novo".
  if (!todos.length && (carregando || !iniciado)) return <SkeletonList />;
  if (!todos.length) {
    return (
      <EmptyState
        icone={erro ? 'cloud-offline-outline' : 'tv-outline'}
        titulo={erro ? 'Não consegui carregar os canais' : 'Nenhum canal ainda'}
        texto={erro ?? 'Ative ou adicione uma lista em Ajustes → Minhas listas.'}
        acao={{ rotulo: 'Tentar de novo', onPress: atualizarTodas }}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {buscaNoTopo ? null : (
        <View style={styles.busca}>
          <Ionicons name="search" size={18} color={cores.textoSecundario} />
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder={`Buscar entre ${visiveis.length} canais`}
            placeholderTextColor={cores.textoSecundario}
            style={styles.input}
            autoCorrect={false}
            returnKeyType="search"
          />
          {busca ? (
            <Pressable onPress={() => setBusca('')} hitSlop={10} accessibilityLabel="Limpar busca">
              <Ionicons name="close-circle" size={18} color={cores.textoSecundario} />
            </Pressable>
          ) : null}
        </View>
      )}

      {variasListas && (
        <GroupChips
          categorias={ativas.map((p) => ({ nome: p.id, total: p.totalCanais }))}
          rotulos={nomeDaLista}
          rotuloTodos="Todas as listas"
          selecionada={listaValida}
          onSelecionar={setListaId}
          icone="list"
        />
      )}
      <GroupChips categorias={categorias} selecionada={categoria} onSelecionar={setCategoria} />
      <AvisoTopo texto={aviso} />
      <ProgressoCarregamento />

      <View style={styles.resumo}>
        <Text style={styles.contagem}>
          {filtrados.length} {filtrados.length === 1 ? 'canal' : 'canais'}
          {semInternet ? ' · sem internet, verificação pausada' : ''}
        </Text>
        {foraDoAr > 0 && (
          <Pressable onPress={alternarMostrarForaDoAr} hitSlop={8}>
            <Text style={styles.link}>
              {mostrarForaDoAr ? 'Esconder fora do ar' : `Mostrar ${foraDoAr} fora do ar`}
            </Text>
          </Pressable>
        )}
      </View>

      <FlashList
        data={linhas}
        keyExtractor={(l) => (l.tipo === 'canal' ? l.canal.id : l.tipo === 'fileira' ? `fileira/${l.canais[0].id}` : `cabecalho/${l.nome}`)}
        getItemType={(l) => l.tipo}
        stickyHeaderIndices={cabecalhos}
        extraData={registros}
        renderItem={({ item: l }) =>
          l.tipo === 'cabecalho' ? (
            <View style={[styles.cabecalho, colunas > 1 && styles.cabecalhoGrade]}>
              {colunas > 1 ? <View style={styles.marca} /> : null}
              <Text style={[styles.cabecalhoTexto, colunas > 1 && styles.cabecalhoTextoGrade]}>{l.nome}</Text>
              <Text style={styles.contagem}>{l.total}</Text>
            </View>
          ) : l.tipo === 'fileira' ? (
            <View style={styles.fileira}>
              {l.canais.map((c) => (
                <ChannelCard key={c.id} canal={c} onPress={abrir} largura={larguraCartao} />
              ))}
            </View>
          ) : (
            <View style={styles.item}>
              <ChannelRow
                canal={l.canal}
                status={statusDe(registros, l.canal.id)}
                lista={variasListas && !listaValida ? nomeDaLista[l.canal.playlistId] : undefined}
                onPress={abrir}
              />
            </View>
          )
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onRefresh={atualizarTodas}
        refreshing={carregando}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={
          <EmptyState
            icone="search-outline"
            titulo="Nenhum canal encontrado"
            texto="Tente outro nome, outra categoria ou outra lista."
            acao={{
              rotulo: 'Limpar filtros',
              onPress: () => {
                setBusca('');
                setCategoria(null);
                setListaId(null);
              },
            }}
          />
        }
      />
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  input: { flex: 1, color: cores.texto, fontSize: 16, paddingVertical: 10 },
  resumo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
  },
  contagem: { color: cores.textoSecundario, fontSize: 12 },
  link: { color: cores.destaque, fontSize: 12, fontWeight: '600' },
  item: { paddingHorizontal: 16, paddingVertical: 4 },
  fileira: { flexDirection: 'row', gap: ESPACO, paddingHorizontal: 16, paddingVertical: 8 },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    backgroundColor: cores.fundo,
  },
  cabecalhoTexto: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  // Na grade (computador), no mesmo estilo dos títulos das faixas da Início.
  cabecalhoGrade: { alignItems: 'center', gap: 10, paddingTop: 16, paddingBottom: 4 },
  marca: { width: 4, height: 22, borderRadius: 2, backgroundColor: cores.destaque },
  cabecalhoTextoGrade: { fontSize: 22, fontWeight: '800' },
}));
