import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, FlatList, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { EmptyState } from '../../components/EmptyState';
import { MidiaCard } from '../../components/MidiaCard';
import { PedirNome } from '../../components/PedirNome';
import { abrirMidia } from '../../navegacao';
import { formatarTamanho, MENSAGEM_FORMATO, useBiblioteca, useEspacoBiblioteca } from '../../store/biblioteca';
import { cores, criarEstilos, useTemaAtual } from '../../theme';
import { Midia } from '../../types';

export default function Biblioteca() {
  // 2 colunas no celular em pé; mais quando a tela fica larga (deitado ou tablet).
  const colunas = Math.max(2, Math.floor(useWindowDimensions().width / 220));
  useTemaAtual();
  const midias = useBiblioteca((s) => s.midias);
  const importando = useBiblioteca((s) => s.importando);
  const espaco = useEspacoBiblioteca();
  const [renomeando, setRenomeando] = useState<Midia | null>(null);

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
      <Tabs.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={importar} hitSlop={12} style={{ marginRight: 16 }} accessibilityLabel="Adicionar vídeo ou áudio">
              <Ionicons name="add" size={28} color={cores.destaque} />
            </Pressable>
          ),
        }}
      />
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
              texto="Adicione vídeos e áudios baixados no celular (MP4, MKV, MP3). Eles tocam sem internet e continuam de onde você parou."
              acao={{ rotulo: 'Adicionar arquivo', onPress: importar }}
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
  container: { padding: 16, gap: 18 },
  linha: { gap: 12 },
  celula: { flex: 1, maxWidth: '48.5%' },
  resumo: { color: cores.textoSecundario, fontSize: 13 },
  importando: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  importandoTexto: { color: cores.texto, fontSize: 14 },
}));
