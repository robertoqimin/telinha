import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { AvisoTopo } from '../../components/AvisoTopo';
import { useAtualizacao, useAvisoDeVersao } from '../../store/atualizacao';
import { BuscaInicio } from '../../components/BuscaInicio';
import { CartaoContinuar } from '../../components/CartaoContinuar';
import { ChannelCard } from '../../components/ChannelCard';
import { MidiaCard } from '../../components/MidiaCard';
import { ProgressoCarregamento } from '../../components/ProgressoCarregamento';
import { Destaques, useDestaques, useDestaquesDeCanais } from '../../components/Destaques';
import { EmptyState } from '../../components/EmptyState';
import { Faixa } from '../../components/Faixa';
import { FaixaDeFonte, FaixaFonte, useFaixasDasFontes } from '../../components/FaixasFontes';
import * as st from '@telinha/core/sources/stremio';
import { SkeletonList } from '../../components/SkeletonList';
import { useCanais, useCanaisVisiveis, useCategorias } from '../../hooks/useCanais';
import { useContinuarServidores } from '../../hooks/useContinuarServidores';
import { abrirCanal, abrirMidia, continuarAssistindo } from '../../navegacao';
import { useBiblioteca } from '../../store/biblioteca';
import { Continuar, useContinuar } from '../../store/continuar';
import { useFavoritos } from '../../store/favoritos';
import { useFontes } from '../../store/fontes';
import { useHistorico } from '../../store/historico';
import { usePlaylists } from '../../store/playlists';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { Channel, Midia } from '@telinha/core/types';
import { useCampoDeBusca } from '../../store/busca';

type ItemContinuar = { tipo: 'canal'; canal: Channel } | { tipo: 'midia'; midia: Midia } | { tipo: 'remoto'; item: Continuar };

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
  const temServidorOuAddon = useFontes((s) => s.servidores.length > 0 || s.addons.length > 0);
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
      if (i.tipo === 'canal') {
        const canal = porId.get(i.refId);
        if (canal) itens.push({ em: i.assistidoEm, item: { tipo: 'canal', canal } });
      } else {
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
  }, [historico, porId, midias, remotos, doServidor.itens]);
  const canaisContinuar = useMemo(
    () => continuar.flatMap((i) => (i.tipo === 'canal' ? [i.canal] : [])),
    [continuar],
  );

  // Muda ao puxar para atualizar: as faixas dos servidores recarregam junto.
  const [rodada, setRodada] = useState(0);
  // Busca: espera a pessoa parar de digitar antes de procurar (nos servidores, cada letra seria uma ida à internet).
  const { noTopo: buscaNoTopo, texto, setTexto } = useCampoDeBusca('inicio');
  // No computador o campo de busca fica na barra superior; aqui ficam só os resultados.
  const [termo, setTermo] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setTermo(texto.trim()), 400);
    return () => clearTimeout(t);
  }, [texto]);
  const faixasDasFontes = useFaixasDasFontes(rodada);
  // Banner: todos os catálogos de todos os add-ons, as bibliotecas dos servidores e os canais.
  const addons = useFontes((s) => s.addons);
  const faixasDoBanner = [
    ...faixasDasFontes.filter((f) => f.tipo === 'jellyfin'),
    ...addons.flatMap((a) =>
      st.catalogosDeVitrine(a).map((c): FaixaDeFonte => ({ tipo: 'stremio', chave: `${a.id}/${c.type}/${c.id}`, addon: a, catalogo: c })),
    ),
  ];
  const destaques = useDestaques(faixasDoBanner, rodada, { canais: useDestaquesDeCanais(rodada) });

  const secoes = useMemo(() => {
    const nomes = categorias.map((c) => c.nome);
    const ordem = [...DESTAQUES.filter((d) => nomes.includes(d)), ...nomes.filter((n) => !DESTAQUES.includes(n) && n !== 'Outros')];
    return ordem.slice(0, 8).map((nome) => ({
      nome,
      canais: canais.filter((c) => c.categorias.includes(nome)),
    }));
  }, [canais, categorias]);

  // Sem canais, a Início continua útil se houver vídeos, servidores ou add-ons (busca, Continuar assistindo e faixas).
  const temFontes = temServidorOuAddon || midias.length > 0;
  if (!todos.length && !temFontes && (carregando || !iniciado)) return <SkeletonList />;
  if (!todos.length && !continuar.length && !temFontes) {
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
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={
        <RefreshControl
          refreshing={carregando}
          onRefresh={() => {
            atualizarTodas();
            doServidor.atualizar();
            setRodada((r) => r + 1);
          }}
          tintColor={cores.texto}
        />
      }
    >
      {buscaNoTopo ? null : (
        <View style={styles.busca}>
          <Ionicons name="search" size={18} color={cores.textoSecundario} />
          <TextInput
            value={texto}
            onChangeText={setTexto}
            placeholder="Buscar canais, filmes e séries"
            placeholderTextColor={cores.textoSecundario}
            style={styles.buscaTexto}
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => setTermo(texto.trim())}
          />
          {texto ? (
            <Pressable
              onPress={() => {
                setTexto('');
                setTermo('');
              }}
              hitSlop={10}
              accessibilityLabel="Limpar busca"
            >
              <Ionicons name="close-circle" size={18} color={cores.textoSecundario} />
            </Pressable>
          ) : null}
        </View>
      )}

      {termo ? (
        <BuscaInicio termo={termo} />
      ) : (
        <>
        <Destaques itens={destaques} />
        <AvisoTopo texto={aviso} />
        <AvisoDeVersao />
        <ProgressoCarregamento />

        {continuar.length > 0 && (
          <Faixa titulo="Continuar assistindo">
            <FlatList
              horizontal
              data={continuar}
              keyExtractor={(i) => (i.tipo === 'canal' ? i.canal.id : i.tipo === 'midia' ? i.midia.id : i.item.chave)}
              renderItem={({ item }) =>
                item.tipo === 'canal' ? (
                  <ChannelCard canal={item.canal} onPress={(c) => abrirCanal(c, canaisContinuar)} />
                ) : item.tipo === 'midia' ? (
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

        {favoritos.length > 0 ? <Carrossel titulo="Favoritos" canais={favoritos} /> : null}

        {misturar(secoes, faixasDasFontes).map((f) =>
          f.tipo === 'canais' ? (
            <Carrossel
              key={`canais/${f.secao.nome}`}
              titulo={f.secao.nome}
              canais={f.secao.canais}
              onVerTudo={() => router.navigate({ pathname: '/canais', params: { categoria: f.secao.nome, pedido: String(Date.now()) } })}
            />
          ) : (
            <FaixaFonte key={`${f.faixa.chave}/${rodada}`} faixa={f.faixa} />
          ),
        )}

        </>
      )}
    </ScrollView>
  );
}

type SecaoCanais = { nome: string; canais: Channel[] };
type FaixaMisturada = { tipo: 'canais'; secao: SecaoCanais } | { tipo: 'fonte'; faixa: FaixaDeFonte };

/** Alterna categorias de canais e faixas da Biblioteca (servidores e add-ons): canal, fonte, canal, fonte… */
function misturar(secoes: SecaoCanais[], fontes: FaixaDeFonte[]): FaixaMisturada[] {
  const resultado: FaixaMisturada[] = [];
  for (let i = 0; i < Math.max(secoes.length, fontes.length); i++) {
    if (secoes[i]) resultado.push({ tipo: 'canais', secao: secoes[i] });
    if (fontes[i]) resultado.push({ tipo: 'fonte', faixa: fontes[i] });
  }
  return resultado;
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

const styles = criarEstilos((cores) => ({
  container: { paddingVertical: 12, gap: 22 },
  carrossel: { paddingHorizontal: 16, gap: 12 },
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: cores.borda,
  },
  buscaTexto: { flex: 1, color: cores.texto, fontSize: 16, paddingVertical: 10 },
}));

/** Versão nova do app no GitHub: baixar agora ou esconder até a próxima. */
function AvisoDeVersao() {
  const nova = useAvisoDeVersao();
  if (!nova) return null;
  return (
    <AvisoTopo
      icone="arrow-down-circle-outline"
      texto={`Nova versão ${nova.versao} disponível`}
      acoes={[
        { rotulo: 'Agora não', onPress: () => useAtualizacao.getState().ignorar() },
        { rotulo: 'Baixar', onPress: () => useAtualizacao.getState().baixar(), principal: true },
      ]}
    />
  );
}
