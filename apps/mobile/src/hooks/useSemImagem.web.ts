// O navegador (e o Electron no Linux) não decodifica alguns formatos de vídeo, como HEVC (H.265):
// o canal toca só o som e a tela fica preta, sem erro nenhum. Aqui isso é percebido olhando o <video>:
// tocando há alguns segundos, mas sem largura de imagem.
import { useEffect, useState } from 'react';

const SEGUNDOS_PARA_AVISAR = 4;

/** true quando o vídeo da tela está tocando sem imagem. `chave` (o link) zera a conferência ao trocar de fonte. */
export function useSemImagem(chave: string) {
  // O resultado guarda de qual link ele é: ao trocar de link, o antigo deixa de valer sozinho.
  const [resultado, setResultado] = useState({ chave, semImagem: false });

  useEffect(() => {
    let segundosSemImagem = 0;
    // Só troca o estado (e redesenha o player) quando o resultado muda.
    const atualizar = (semImagem: boolean) =>
      setResultado((r) => (r.chave === chave && r.semImagem === semImagem ? r : { chave, semImagem }));
    const timer = setInterval(() => {
      const video = document.querySelector('video');
      if (!video || video.paused || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        segundosSemImagem = 0;
        return;
      }
      if (video.videoWidth > 0) {
        segundosSemImagem = 0;
        atualizar(false);
        return;
      }
      segundosSemImagem++;
      if (segundosSemImagem >= SEGUNDOS_PARA_AVISAR) atualizar(true);
    }, 1000);
    return () => clearInterval(timer);
  }, [chave]);

  return resultado.chave === chave && resultado.semImagem;
}
