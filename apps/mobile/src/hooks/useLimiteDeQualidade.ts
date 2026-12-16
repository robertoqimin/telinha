// Limite de qualidade para economizar dados: vale quando o aparelho está nos dados móveis.
// No Wi-Fi (e no computador, onde o navegador não diz o tipo de rede) não há limite.
import { getNetworkStateAsync, NetworkStateType, useNetworkState } from 'expo-network';
import { QUALIDADE_DADOS_MOVEIS_PADRAO, usePreferenciasPlayer } from '../store/preferenciasPlayer';

export type LimiteDeQualidade = {
  /** Altura máxima do vídeo, ou null sem limite. */
  altura: number | null;
  /** O aparelho está nos dados móveis (mesmo que a pessoa tenha escolhido "sem limite"). */
  dadosMoveis: boolean;
};

function limitePara(tipo: NetworkStateType | undefined, escolha: string): LimiteDeQualidade {
  const dadosMoveis = tipo === NetworkStateType.CELLULAR;
  return { altura: dadosMoveis && escolha !== 'sem-limite' ? Number(escolha) : null, dadosMoveis };
}

export function useLimiteDeQualidade(): LimiteDeQualidade {
  const rede = useNetworkState();
  const escolha = usePreferenciasPlayer((s) => s.qualidadeDadosMoveis ?? QUALIDADE_DADOS_MOVEIS_PADRAO);
  return limitePara(rede.type, escolha);
}

/** O mesmo limite, fora de um componente (ex.: ao escolher sozinho o link de um episódio). */
export async function limiteDeQualidadeAgora(): Promise<LimiteDeQualidade> {
  const rede = await getNetworkStateAsync().catch(() => undefined);
  return limitePara(rede?.type, usePreferenciasPlayer.getState().qualidadeDadosMoveis ?? QUALIDADE_DADOS_MOVEIS_PADRAO);
}
