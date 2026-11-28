import { ActivityIndicator, Text, View } from 'react-native';
import { useEpg } from '../store/epg';
import { usePlaylists } from '../store/playlists';
import { useStatus } from '../store/status';
import { cores, criarEstilos, useTemaAtual } from '../theme';

/**
 * Faixa que conta o que o app está fazendo em segundo plano (mais comum na primeira abertura):
 * atualizar a lista, conferir quais canais estão no ar e baixar a programação.
 * Some sozinha quando termina.
 */
export function ProgressoCarregamento() {
  useTemaAtual();
  const atualizando = usePlaylists((s) => s.atualizando.length > 0);
  const verificando = useStatus((s) => s.verificando);
  const feitos = useStatus((s) => s.feitos);
  const total = useStatus((s) => s.total);
  const baixandoGuia = useEpg((s) => s.carregando);

  let titulo: string;
  let detalhe: string | undefined;
  let progresso: number | undefined;
  if (atualizando) {
    titulo = 'Atualizando a lista de canais…';
    detalhe = 'Você já pode assistir enquanto isso.';
  } else if (verificando && total > 0) {
    titulo = `Conferindo quais canais estão no ar · ${feitos} de ${total}`;
    detalhe = 'Os que não responderem saem da lista.';
    progresso = feitos / total;
  } else if (baixandoGuia) {
    titulo = 'Baixando a programação…';
    detalhe = 'O "Agora:" aparece nos canais em instantes.';
  } else {
    return null;
  }

  return (
    <View style={styles.faixa} accessibilityRole="progressbar" accessibilityLiveRegion="polite" accessibilityLabel={titulo}>
      <View style={styles.linha}>
        <ActivityIndicator size="small" color={cores.destaque} />
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo} numberOfLines={1}>{titulo}</Text>
          {detalhe ? <Text style={styles.detalhe} numberOfLines={1}>{detalhe}</Text> : null}
        </View>
      </View>
      {progresso !== undefined ? (
        <View style={styles.trilho}>
          <View style={[styles.cheio, { width: `${Math.round(progresso * 100)}%` }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = criarEstilos((cores) => ({
  faixa: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    gap: 8,
  },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo: { color: cores.texto, fontSize: 13, fontWeight: '600' },
  detalhe: { color: cores.textoSecundario, fontSize: 12, marginTop: 1 },
  trilho: { height: 4, borderRadius: 2, backgroundColor: cores.borda, overflow: 'hidden' },
  cheio: { height: 4, borderRadius: 2, backgroundColor: cores.destaque },
}));
