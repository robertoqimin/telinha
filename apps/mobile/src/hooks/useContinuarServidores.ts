import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import * as jf from '@telinha/core/sources/jellyfin';
import { Continuar } from '../store/continuar';
import { useFontes } from '../store/fontes';

/** Não pergunta de novo aos servidores antes disso ao voltar para a Início. */
const INTERVALO_MS = 60_000;

/**
 * "Continuar assistindo" que vem dos servidores Jellyfin (inclui o que foi visto em outros
 * aparelhos, como a TV). Atualiza ao abrir a Início e ao puxar para atualizar.
 * Servidor fora do ar não atrapalha: simplesmente não traz nada.
 */
export function useContinuarServidores() {
  const servidores = useFontes((s) => s.servidores);
  const deviceId = useFontes((s) => s.deviceId);
  const [itens, setItens] = useState<Continuar[]>([]);
  const ultima = useRef(0);

  const buscar = useCallback(
    async (forcar = false) => {
      if (!servidores.length || !deviceId) {
        setItens([]);
        return;
      }
      if (!forcar && Date.now() - ultima.current < INTERVALO_MS) return;
      ultima.current = Date.now();
      const porServidor = await Promise.all(
        servidores.map((s) =>
          jf
            .continuarAssistindo(s, deviceId)
            .then((lista) => lista.map((i) => paraItem(s, i)))
            .catch(() => [] as Continuar[]),
        ),
      );
      // O servidor devolve episódios; fica a série uma vez, com o episódio mais recente.
      const vistos = new Set<string>();
      const resultado: Continuar[] = [];
      for (const c of porServidor.flat().sort((a, b) => b.atualizadoEm - a.atualizadoEm)) {
        if (vistos.has(c.chave)) continue;
        vistos.add(c.chave);
        resultado.push(c);
      }
      setItens(resultado);
    },
    [servidores, deviceId],
  );

  useFocusEffect(
    useCallback(() => {
      buscar();
    }, [buscar]),
  );

  return { itens, atualizar: () => buscar(true) };
}

function paraItem(s: jf.ServidorJellyfin, i: jf.ItemJellyfin): Continuar {
  const c = jf.paraContinuar(s, i, jf.ticksParaSegundos(i.UserData?.PlaybackPositionTicks), jf.ticksParaSegundos(i.RunTimeTicks));
  const visto = i.UserData?.LastPlayedDate ? Date.parse(i.UserData.LastPlayedDate) : NaN;
  return { ...c, chave: `${c.fonteId}|${c.metaId}`, atualizadoEm: Number.isFinite(visto) ? visto : 0 };
}
