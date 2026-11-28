import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, FlatList, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Chip, Chips } from '../../components/Chips';
import { EmptyState } from '../../components/EmptyState';
import { InicioAddon } from '../../components/InicioAddon';
import { InicioServidor } from '../../components/InicioServidor';
import { MidiaCard } from '../../components/MidiaCard';
import { PedirNome } from '../../components/PedirNome';
import { abrirMidia } from '../../navegacao';
import { nomeDoAddon, temCatalogos } from '../../sources/stremio';
import { formatarTamanho, MENSAGEM_FORMATO, useBiblioteca, useEspacoBiblioteca } from '../../store/biblioteca';
import { FONTE_LOCAL, useFontes } from '../../store/fontes';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { Midia } from '../../types';

const ADICIONAR = '__adicionar';

async function importar() {
  try {
    const resultado = await useBiblioteca.getState().importar();
    if (resultado?.recusadas.length) {
      Alert.alert(
        resultado.recusadas.length === 1 ? 'Arquivo não adicionado' : 'Alguns arquivos não foram adicionados',
        `${MENSAGEM_FORMATO}\n\n${resultado.recusadas.join('\n')}\n\nUse MP4 para vídeo e MP3 para áudio.`,
      );
    }
  } catch {
    Alert.alert('Não consegui importar', 'Tente de novo ou escolha outro arquivo.');
  }
}

function adicionarServidor() {
  router.push('/fontes/adicionar');
}

function adicionarAddon() {
  router.push('/fontes/addon');
}

/** Mostra opções num menu do sistema (folha de ações no iPhone, alerta no Android). */
function menu(titulo: string, mensagem: string | undefined, opcoes: { texto: string; acao: () => void; perigo?: boolean }[]) {
  if (Platform.OS === 'ios') {
    const perigo = opcoes.findIndex((o) => o.perigo);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: titulo,
        message: mensagem,
        options: [...opcoes.map((o) => o.texto), 'Cancelar'],
        cancelButtonIndex: opcoes.length,
        destructiveButtonIndex: perigo >= 0 ? perigo : undefined,
      },
      (i) => opcoes[i]?.acao(),
    );
  } else {
    Alert.alert(titulo, mensagem, [
      ...opcoes.map((o) => ({ text: o.texto, onPress: o.acao, style: o.perigo ? ('destructive' as const) : undefined })),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);
  }
}

/** Pergunta o que adicionar: arquivo do celular, servidor ou add-on. */
function escolherOQueAdicionar() {
  menu('Adicionar à Biblioteca', undefined, [
    { texto: 'Vídeo ou áudio do celular', acao: importar },
    { texto: 'Servidor Jellyfin', acao: adicionarServidor },
    { texto: 'Add-on do Stremio', acao: adicionarAddon },
  ]);
}

type Renomeando = { tipo: 'servidor' | 'addon'; id: string; nome: string };

/** Biblioteca: uma faixa de fontes no topo (celular, servidores, add-ons) e o conteúdo da fonte escolhida. */
export default function Biblioteca() {
  useTemaAtual();
  const servidores = useFontes((s) => s.servidores);
  const addons = useFontes((s) => s.addons);
  const atual = useFontes((s) => s.atual);
  const servidor = servidores.find((s) => s.id === atual);
  // Só add-ons com catálogo viram chip; os de links aparecem dentro dos itens.
  const comCatalogo = addons.filter(temCatalogos);
  const addon = comCatalogo.find((a) => a.id === atual);
  const [renomeando, setRenomeando] = useState<Renomeando | null>(null);

  const chips: Chip[] = [
    { valor: FONTE_LOCAL, rotulo: 'No celular', icone: 'phone-portrait-outline' },
    ...servidores.map((s) => ({ valor: s.id, rotulo: s.nome, icone: 'server-outline' as const })),
    ...comCatalogo.map((a) => ({ valor: a.id, rotulo: nomeDoAddon(a), icone: 'extension-puzzle-outline' as const })),
    { valor: ADICIONAR, rotulo: servidores.length || addons.length ? 'Fonte' : 'Adicionar fonte', icone: 'add', acao: true },
  ];

  function opcoes(id: string) {
    const s = useFontes.getState().servidores.find((x) => x.id === id);
    if (s) {
      const sair = () =>
        Alert.alert('Sair do servidor?', `"${s.nome}" some da Biblioteca. Os vídeos continuam no servidor.`, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Sair', style: 'destructive', onPress: () => useFontes.getState().remover(id) },
        ]);
      menu(`${s.nome} · ${s.usuario}`, s.url, [
        { texto: 'Renomear', acao: () => setRenomeando({ tipo: 'servidor', id, nome: s.nome }) },
        { texto: 'Sair do servidor', acao: sair, perigo: true },
      ]);
      return;
    }
    const a = useFontes.getState().addons.find((x) => x.id === id);
    if (!a) return;
    const remover = () =>
      Alert.alert('Remover add-on?', `"${nomeDoAddon(a)}" sai da Biblioteca.`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Remover', style: 'destructive', onPress: () => useFontes.getState().removerAddon(id) },
      ]);
    menu(nomeDoAddon(a), a.url, [
      { texto: 'Renomear', acao: () => setRenomeando({ tipo: 'addon', id, nome: nomeDoAddon(a) }) },
      { texto: 'Gerenciar add-ons', acao: adicionarAddon },
      { texto: 'Remover add-on', acao: remover, perigo: true },
    ]);
  }

  const selecionado = servidor?.id ?? addon?.id ?? FONTE_LOCAL;

  return (
    <View style={{ flex: 1 }}>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => escolherOQueAdicionar()}
              hitSlop={12}
              style={{ marginRight: 16 }}
              accessibilityLabel="Adicionar vídeo, áudio, servidor ou add-on"
            >
              <Ionicons name="add" size={28} color={cores.destaque} />
            </Pressable>
          ),
        }}
      />
      <View style={styles.fontes}>
        <Chips
          itens={chips}
          selecionado={selecionado}
          onSelecionar={(v) => (v === ADICIONAR ? escolherOQueAdicionar() : useFontes.getState().selecionar(v))}
          onSegurar={(v) => v !== FONTE_LOCAL && opcoes(v)}
        />
      </View>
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
  const colunas = Math.max(2, Math.floor(useWindowDimensions().width / 220));
  useTemaAtual();
  const midias = useBiblioteca((s) => s.midias);
  const importando = useBiblioteca((s) => s.importando);
  const espaco = useEspacoBiblioteca();
  const [renomeando, setRenomeando] = useState<Midia | null>(null);

  function opcoes(midia: Midia) {
    const excluir = () =>
      Alert.alert('Excluir da biblioteca?', `"${midia.nome}" será apagado do celular.`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => useBiblioteca.getState().excluir(midia.id) },
      ]);
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: midia.nome, options: ['Renomear', 'Excluir', 'Cancelar'], destructiveButtonIndex: 1, cancelButtonIndex: 2 },
        (i) => (i === 0 ? setRenomeando(midia) : i === 1 ? excluir() : undefined),
      );
    } else {
      Alert.alert(midia.nome, undefined, [
        { text: 'Renomear', onPress: () => setRenomeando(midia) },
        { text: 'Excluir', style: 'destructive', onPress: excluir },
        { text: 'Cancelar', style: 'cancel' },
      ]);
    }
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
              {midias.length} {midias.length === 1 ? 'arquivo' : 'arquivos'} · {formatarTamanho(espaco)} · toque e segure para
              renomear ou excluir
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          importando ? undefined : (
            <EmptyState
              icone="albums-outline"
              titulo="Sua biblioteca está vazia"
              texto="Adicione vídeos e áudios baixados no celular (MP4, MKV, MP3), ou conecte um servidor Jellyfin para ver suas séries e filmes."
              acao={{ rotulo: 'Adicionar', onPress: () => escolherOQueAdicionar() }}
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
