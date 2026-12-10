// Plano B do desktop para canais que o Chromium não mostra sozinho.
//
// O caso comum é HEVC (H.265) dentro de segmentos .ts: o Chromium decodifica HEVC pela placa de
// vídeo, mas não sabe tirá-lo de dentro do .ts, e o canal toca só o som (ou nem abre). O hls.js lê
// a lista e os segmentos e entrega o vídeo ao Chromium num formato que ele aceita (fMP4).
//
// Ele usa o mesmo <video> do player: volume, pausa e os demais controles seguem funcionando. Entra
// só quando o player de sempre falha, então canais que já tocavam não mudam nada.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSemImagem } from './useSemImagem';
import type { EstadoHlsReserva, HlsReserva } from './useHlsReserva';

type Hls = import('hls.js').default;

export type { EstadoHlsReserva, HlsReserva } from './useHlsReserva';

/** Quanto esperar a imagem aparecer depois que o hls.js assume. */
const ESPERA_IMAGEM_MS = 15000;

export function useHlsReserva(
  url: string,
  headers: Record<string, string> | undefined,
  aoFalhar: () => void,
): HlsReserva {
  // O estado guarda de qual link ele é: ao trocar de link, o antigo deixa de valer sozinho.
  const [resultado, setResultado] = useState<{ url: string; estado: EstadoHlsReserva }>({ url, estado: 'parado' });
  const estado = resultado.url === url ? resultado.estado : 'parado';
  const instancia = useRef<Hls | null>(null);
  const tentadoEm = useRef<string | null>(null);
  // Os valores mais novos para as funções assíncronas, que nascem num render antigo.
  const atual = useRef({ url, headers, aoFalhar });
  useEffect(() => {
    atual.current = { url, headers, aoFalhar };
  });

  const tentar = useCallback(() => {
    const alvo = atual.current.url;
    if (tentadoEm.current === alvo) return false;
    const video = document.querySelector('video');
    if (!video) return false;
    tentadoEm.current = alvo;
    setResultado({ url: alvo, estado: 'tentando' });

    const desistir = () => {
      instancia.current?.destroy();
      instancia.current = null;
      if (atual.current.url !== alvo) return;
      setResultado({ url: alvo, estado: 'falhou' });
      atual.current.aoFalhar();
    };

    // Carregado só quando precisa: a maioria dos canais nunca usa o plano B.
    import('hls.js')
      .then(({ default: Hls, ErrorTypes, Events }) => {
        if (atual.current.url !== alvo) return;
        if (!Hls.isSupported()) return desistir();
        const cabecalhos = atual.current.headers ?? {};
        const hls = new Hls({
          // Ao vivo: começa perto do momento atual, como o player de sempre.
          liveDurationInfinity: true,
          xhrSetup: (xhr) => {
            for (const [nome, valor] of Object.entries(cabecalhos)) {
              // User-Agent, Referer e afins o navegador não deixa trocar; os outros vão junto.
              try {
                xhr.setRequestHeader(nome, valor);
              } catch {}
            }
          },
        });
        instancia.current = hls;

        let teveImagem = false;
        const prazo = setTimeout(() => {
          if (!teveImagem) desistir();
        }, ESPERA_IMAGEM_MS);
        const conferirImagem = () => {
          if (teveImagem || video.videoWidth === 0) return;
          teveImagem = true;
          clearTimeout(prazo);
          video.removeEventListener('timeupdate', conferirImagem);
          if (atual.current.url === alvo) setResultado({ url: alvo, estado: 'tocando' });
        };
        video.addEventListener('timeupdate', conferirImagem);
        hls.on(Events.DESTROYING, () => {
          clearTimeout(prazo);
          video.removeEventListener('timeupdate', conferirImagem);
        });
        hls.on(Events.ERROR, (_evento, dados) => {
          if (!dados.fatal) return;
          // Rede caiu no meio: o hls.js sabe retomar. Outros erros graves: desiste.
          if (dados.type === ErrorTypes.NETWORK_ERROR && teveImagem) hls.startLoad();
          else if (dados.type === ErrorTypes.MEDIA_ERROR && teveImagem) hls.recoverMediaError();
          else desistir();
        });
        hls.on(Events.MANIFEST_PARSED, () => {
          video.play().catch(() => {});
        });
        hls.attachMedia(video);
        hls.loadSource(alvo);
      })
      .catch(desistir);
    return true;
  }, []);

  // "Só som": o caso mais comum (HEVC em .ts). O player de sempre segue tocando o som até o
  // hls.js assumir.
  const semImagem = useSemImagem(url);
  useEffect(() => {
    if (semImagem) tentar();
  }, [semImagem, tentar]);

  // Trocou de link ou saiu do player: o hls.js solta o vídeo (e só limpa o que é dele).
  useEffect(
    () => () => {
      instancia.current?.destroy();
      instancia.current = null;
    },
    [url],
  );

  const recomecar = useCallback(() => {
    instancia.current?.destroy();
    instancia.current = null;
    tentadoEm.current = null;
    setResultado({ url: atual.current.url, estado: 'parado' });
  }, []);

  return { estado, tentar, recomecar };
}
