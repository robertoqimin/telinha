import { router, useLocalSearchParams } from 'expo-router';
import { lerBytes } from '../../arquivoLocal';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../components/EmptyState';
import { FonteLegenda, ItemFila, ReprodutorVideo } from '../../components/ReprodutorVideo';
import { useRotacaoDoPlayer } from '../../hooks/useRotacaoDoPlayer';
import { legendaDosBytes } from '@telinha/core/sources/legendas';
import {
  formatarDuracao,
  formatarTamanho,
  formatoSuportado,
  MENSAGEM_FORMATO,
  uriDoArquivo,
  useBiblioteca,
} from '../../store/biblioteca';
import { useHistorico } from '../../store/historico';
import { useTemaAtual } from '../../theme';
import { Midia } from '@telinha/core/types';
import { APARELHO } from '../../textos';

export default function MidiaScreen() {
  // O player é sempre escuro; só as telas de erro seguem o tema.
  const tema = useTemaAtual();
  const { id } = useLocalSearchParams<{ id: string }>();
  const midias = useBiblioteca((s) => s.midias);
  const midia = midias.find((m) => m.id === id);
  const carregado = useBiblioteca((s) => s.carregado);

  // Fica aqui (e não no player) para a tela cheia continuar ao trocar de arquivo.
  const { width, height } = useWindowDimensions();
  const girar = useRotacaoDoPlayer(width > height);

  const fila = useMemo<ItemFila[]>(
    () =>
      midias.map((m) => ({
        id: m.id,
        titulo: m.nome,
        detalhe: [m.tipo === 'audio' ? 'Áudio' : 'Vídeo', m.duracao ? formatarDuracao(m.duracao) : ''].filter(Boolean).join(' · '),
        imagem: m.miniatura ? uriDoArquivo(m.miniatura) : undefined,
        progresso: m.duracao ? m.posicao / m.duracao : 0,
      })),
    [midias],
  );

  if (!midia) {
    return (
      <SafeAreaView style={[styles.tela, { backgroundColor: tema.fundo }]}>
        {carregado ? (
          <EmptyState icone="alert-circle-outline" titulo="Arquivo não encontrado" acao={{ rotulo: 'Voltar', onPress: () => router.back() }} />
        ) : (
          <ActivityIndicator style={{ flex: 1 }} size="large" color={tema.texto} />
        )}
      </SafeAreaView>
    );
  }
  // A chave fixa a mídia: renomear não recria o player.
  return <Reprodutor key={midia.id} midia={midia} fila={fila} onGirar={girar} />;
}

function Reprodutor({ midia, fila, onGirar }: { midia: Midia; fila: ItemFila[]; onGirar: () => void }) {
  // Posição salva na hora de abrir (a gravação durante a reprodução não deve mexer nisso).
  const [inicio] = useState(midia.posicao);
  const [fonte] = useState(() => ({ uri: uriDoArquivo(midia.arquivo), metadata: { title: midia.nome } }));
  // A legenda guardada junto do vídeo (escolhida antes pela pessoa).
  const [legendas] = useState<FonteLegenda[]>(() =>
    midia.legenda
      ? [
          {
            id: `salva-${midia.legenda}`,
            rotulo: 'Legenda salva',
            origem: 'Escolhida antes para este vídeo',
            automatica: true,
            carregar: async () => legendaDosBytes(await lerBytes(uriDoArquivo(midia.legenda!))),
          },
        ]
      : [],
  );

  return (
    <ReprodutorVideo
      fonte={fonte}
      titulo={midia.nome}
      audio={midia.tipo === 'audio'}
      inicio={inicio}
      duracaoInicial={midia.duracao}
      onPosicao={(posicao, duracao) => useBiblioteca.getState().salvarPosicao(midia.id, posicao, duracao || undefined)}
      onCarregou={(i) => useHistorico.getState().registrar('midia', midia.id, i)}
      mensagemErro={
        formatoSuportado(midia.extensao)
          ? `Não consegui tocar esse arquivo. Ele pode estar corrompido ou usar um formato que este ${APARELHO} não toca.`
          : MENSAGEM_FORMATO
      }
      onGirar={onGirar}
      info={{
        titulo: midia.nome,
        subtitulo: `${midia.tipo === 'audio' ? 'Áudio' : 'Vídeo'} no ${APARELHO}`,
        detalhes: [
          midia.extensao.toUpperCase(),
          formatarTamanho(midia.tamanho),
          midia.duracao ? formatarDuracao(midia.duracao) : '',
          `Adicionado em ${new Date(midia.adicionadaEm).toLocaleDateString('pt-BR')}`,
        ].filter(Boolean),
      }}
      fila={fila.length > 1 ? { titulo: 'Biblioteca', itens: fila, atualId: midia.id, onEscolher: (id) => router.setParams({ id }) } : undefined}
      legendas={legendas}
      onArquivoLegenda={(uri, nome) => useBiblioteca.getState().definirLegenda(midia.id, uri, nome)}
    />
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000' },
});
