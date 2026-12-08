import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { Pressionavel as Pressable } from '../../components/Pressionavel';
import { Chip, Chips } from '../../components/Chips';
import { perguntar } from '../../components/Dialogo';
import { EmptyState } from '../../components/EmptyState';
import { mostrarOpcoes } from '../../components/FolhaOpcoes';
import { InicioAddon } from '../../components/InicioAddon';
import { InicioServidor } from '../../components/InicioServidor';
import { MidiaCard } from '../../components/MidiaCard';
import { PedirNome } from '../../components/PedirNome';
import { abrirMidia } from '../../navegacao';
import { nomeDoAddon, temCatalogos } from '@telinha/core/sources/stremio';
import { formatarTamanho, useBiblioteca, useEspacoBiblioteca } from '../../store/biblioteca';
import { FONTE_LOCAL, useFontes } from '../../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { Midia } from '@telinha/core/types';
import { APARELHO, SEGURAR, TOQUE, ICONE_APARELHO_CONTORNO } from '../../textos';
import { useLarguraDoConteudo } from '../../hooks/useLarguraDoConteudo';
import { adicionarNaBiblioteca } from '../../adicionar';
import { useBusca } from '../../store/busca';

type Renomeando = { tipo: 'servidor' | 'addon'; id: string; nome: string };

/** Biblioteca: uma faixa de fontes no topo (celular, servidores, add-ons) e o conteúdo da fonte escolhida. */
export default function Biblioteca() {
  useTemaAtual();
  const servidores = useFontes((s) => s.servidores);
  const addons = useFontes((s) => s.addons);
  const atual = useFontes((s) => s.atual);
  // Só add-ons com catálogo viram chip; os de links aparecem dentro dos itens.
  const comCatalogo = addons.filter(temCatalogos);
  const [renomeando, setRenomeando] = useState<Renomeando | null>(null);
  // "No celular" só aparece quando há algum vídeo ou áudio importado (ou sendo copiado).
  const temLocal = useBiblioteca((s) => s.midias.length > 0 || s.importando > 0);

  // Sem nada no celular, a fonte escolhida (ou a primeira que existir) aparece no lugar.
  const escolhidoServidor = servidores.find((s) => s.id === atual);
  const escolhidoAddon = comCatalogo.find((a) => a.id === atual);
  const servidor = escolhidoServidor ?? (!escolhidoAddon && !temLocal ? servidores[0] : undefined);
  const addon = escolhidoAddon ?? (!servidor && !temLocal ? comCatalogo[0] : undefined);

  // Para adicionar, só o + do cabeçalho.
  const chips: Chip[] = [
    ...(temLocal ? [{ valor: FONTE_LOCAL, rotulo: `No ${APARELHO}`, icone: ICONE_APARELHO_CONTORNO }] : []),
    ...servidores.map((s) => ({ valor: s.id, rotulo: s.nome, icone: 'server-outline' as const })),
    ...comCatalogo.map((a) => ({ valor: a.id, rotulo: nomeDoAddon(a), icone: 'extension-puzzle-outline' as const })),
  ];

  function opcoes(id: string) {
    const s = useFontes.getState().servidores.find((x) => x.id === id);
    if (s) {
      const sair = () =>
        perguntar({
          titulo: 'Sair do servidor?',
          mensagem: `"${s.nome}" some da Biblioteca. Os vídeos continuam no servidor.`,
          confirmar: 'Sair',
          perigo: true,
          acao: () => useFontes.getState().remover(id),
        });
      mostrarOpcoes(
        `${s.nome} · ${s.usuario}`,
        [
          { texto: 'Renomear', icone: 'pencil-outline', acao: () => setRenomeando({ tipo: 'servidor', id, nome: s.nome }) },
          { texto: 'Sair do servidor', icone: 'log-out-outline', acao: sair, perigo: true },
        ],
        s.url,
      );
      return;
    }
    const a = useFontes.getState().addons.find((x) => x.id === id);
    if (!a) return;
    const remover = () =>
      perguntar({
        titulo: 'Remover add-on?',
        mensagem: `"${nomeDoAddon(a)}" sai da Biblioteca.`,
        confirmar: 'Remover',
        perigo: true,
        acao: () => useFontes.getState().removerAddon(id),
      });
    mostrarOpcoes(
      nomeDoAddon(a),
      [
        { texto: 'Renomear', icone: 'pencil-outline', acao: () => setRenomeando({ tipo: 'addon', id, nome: nomeDoAddon(a) }) },
        { texto: 'Gerenciar add-ons', icone: 'extension-puzzle-outline', acao: () => router.push('/fontes/addons') },
        { texto: 'Remover add-on', icone: 'trash-outline', acao: remover, perigo: true },
      ],
      a.url,
    );
  }

  const selecionado = servidor?.id ?? addon?.id ?? FONTE_LOCAL;
  // Cada fonte busca de um jeito: trocar de fonte começa sem busca.
  useEffect(() => {
    useBusca.getState().definir('biblioteca', '');
  }, [selecionado]);

  return (
    <View style={{ flex: 1 }}>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => adicionarNaBiblioteca()}
              hitSlop={12}
              style={{ marginRight: 16 }}
              accessibilityLabel="Adicionar vídeo, áudio, servidor ou add-on"
            >
              <Ionicons name="add" size={28} color={cores.destaque} />
            </Pressable>
          ),
        }}
      />
      {chips.length ? (
        <View style={styles.fontes}>
          <Chips
            itens={chips}
            selecionado={selecionado}
            onSelecionar={(v) => useFontes.getState().selecionar(v)}
            onSegurar={(v) => v !== FONTE_LOCAL && opcoes(v)}
          />
        </View>
      ) : null}
      {servidor ? (
        <InicioServidor key={servidor.id} servidor={servidor} />
      ) : addon ? (
        <InicioAddon key={addon.id} addon={addon} />
      ) : (
        <ArquivosLocais />
      )}
      <PedirNome
        visivel={!!renomeando}
        titulo={renomeando?.tipo === 'addon' ? 'Renomear add-on' : 'Renomear servidor'}
        valorInicial={renomeando?.nome ?? ''}
        onConfirmar={(nome) => {
          if (!renomeando) return;
          if (renomeando.tipo === 'addon') useFontes.getState().renomearAddon(renomeando.id, nome);
          else useFontes.getState().renomear(renomeando.id, nome);
        }}
        onFechar={() => setRenomeando(null)}
      />
    </View>
  );
}

function ArquivosLocais() {
  // 2 colunas no celular em pé; mais quando a tela fica larga (deitado ou tablet).
  const colunas = Math.max(2, Math.floor(useLarguraDoConteudo() / 220));
  useTemaAtual();
  const midias = useBiblioteca((s) => s.midias);
  const importando = useBiblioteca((s) => s.importando);
  const espaco = useEspacoBiblioteca();
  const [renomeando, setRenomeando] = useState<Midia | null>(null);

  function opcoes(midia: Midia) {
    const excluir = () =>
      perguntar({
        titulo: `Excluir do ${APARELHO}?`,
        mensagem: `"${midia.nome}" será apagado do ${APARELHO}. Não dá para desfazer.`,
        confirmar: 'Excluir',
        perigo: true,
        acao: () => useBiblioteca.getState().excluir(midia.id),
      });
    mostrarOpcoes(midia.nome, [
      { texto: 'Renomear', icone: 'pencil-outline', acao: () => setRenomeando(midia) },
      { texto: `Excluir do ${APARELHO}`, icone: 'trash-outline', acao: excluir, perigo: true },
    ]);
  }

  return (
    <>
      <FlatList
        data={midias}
        keyExtractor={(m) => m.id}
        key={`colunas-${colunas}`}
        numColumns={colunas}
        columnWrapperStyle={styles.linha}
        contentContainerStyle={[styles.container, !midias.length && { flex: 1 }]}
        renderItem={({ item }) => (
          <View style={styles.celula}>
            <MidiaCard midia={item} onPress={abrirMidia} onLongPress={opcoes} />
          </View>
        )}
        ListHeaderComponent={
          importando > 0 ? (
            <View style={styles.importando}>
              <ActivityIndicator color={cores.destaque} />
              <Text style={styles.importandoTexto}>
                Copiando {importando} {importando === 1 ? 'arquivo' : 'arquivos'}…
              </Text>
            </View>
          ) : midias.length ? (
            <Text style={styles.resumo}>
              {midias.length} {midias.length === 1 ? 'arquivo' : 'arquivos'} · {formatarTamanho(espaco)} · {SEGURAR} para
              renomear ou excluir
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          importando ? undefined : (
            <EmptyState
              icone="albums-outline"
              titulo="Sua biblioteca está vazia"
              texto={`${TOQUE} no + lá em cima para adicionar vídeos e áudios do ${APARELHO} (MP4, MKV, MP3), um servidor Jellyfin ou um add-on do Stremio.`}
            />
          )
        }
      />
      <PedirNome
        visivel={!!renomeando}
        titulo="Renomear"
        valorInicial={renomeando?.nome ?? ''}
        onConfirmar={(nome) => renomeando && useBiblioteca.getState().renomear(renomeando.id, nome)}
        onFechar={() => setRenomeando(null)}
      />
    </>
  );
}

const styles = criarEstilos((cores) => ({
  fontes: { paddingTop: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: cores.borda },
  container: { padding: 16, gap: 18 },
  linha: { gap: 12 },
  celula: { flex: 1, maxWidth: '48.5%' },
  resumo: { color: cores.textoSecundario, fontSize: 13 },
  importando: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  importandoTexto: { color: cores.texto, fontSize: 14 },
}));
