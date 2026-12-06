# RetroBit Lab

Dê ao seu áudio uma textura inspirada nos jogos da era 16-bit. A ferramenta roda no navegador, sem servidor, conta, anúncios ou envio de arquivos.

## Como usar

1. Abra `index.html` no navegador. Não precisa instalar nada.
2. Selecione ou arraste uma faixa de até 32 MB e 3 minutos, ou experimente a demo original incluída.
3. Escolha **Recriar melodia** para ouvir a linha principal em sintetizadores ou escolha **Console 16-bit**, **Portátil** ou **Fliperama** para manter a gravação e aplicar um efeito.
4. Gere a versão retrô, compare com a original e baixe o resultado em WAV.

WAV, MP3 e outros formatos funcionam quando o navegador consegue decodificá-los. O app usa até dois canais do arquivo. Arquivos e resultados não são enviados a nenhum serviço.

## Como soa

**Recriar melodia:** detecta uma nota dominante por trecho e a toca com ondas de pulso e triângulo. Em 100%, você ouve só os sintetizadores. **Automático** mantém uma faixa de notas mais ampla. **Voz / melodia aguda** reduz o peso dos graves e ajuda quando o baixo compete com uma voz ou instrumento mais agudo. Não isola a voz. É uma interpretação de uma linha por vez, não separação de instrumentos, transcrição completa ou conversão para MIDI. Acordes e mixagens densas podem gerar notas diferentes da gravação. Melodia isolada, assobio ou instrumento solo costumam dar um resultado mais fiel.

Os três efeitos tradicionais combinam redução efetiva da taxa de amostragem, quantização, filtro e saturação. Isso muda o timbre sem trocar a melodia ou a duração. O **WAV de saída é PCM de 16 bits**; já a quantização do efeito varia entre os presets. O app não converte música para MIDI nem emula um chip específico.

| Estilo | Taxa do efeito | Quantização do efeito | Identidade |
| --- | ---: | ---: | --- |
| Console 16-bit | 22.050 Hz | 12 bits | Textura leve e agudos mais suaves |
| Portátil | 11.025 Hz | 8 bits | Som granulado, mono a 100% |
| Fliperama | 16.000 Hz | 10 bits | Mais saturação e impacto |

A exportação mantém a taxa e o número de canais de trabalho da Web Audio API. A taxa na tabela é interna ao efeito, não a do WAV final.

## Rodar e testar localmente

**Sem instalação:** no GitHub, clique em **Code → Download ZIP**, extraia a pasta e abra `index.html` no navegador. O botão **Testar com áudio demo** já funciona sem precisar de um arquivo seu.

**Pelo terminal:** com o Node.js 20 ou superior, baixe o ZIP ou clone o projeto:

```sh
git clone https://github.com/CarlLonguini/retrobit-lab.git
cd retrobit-lab
npm start
```

Abra <http://127.0.0.1:8080> no navegador. O servidor só aceita conexões no próprio computador. Use **Ctrl+C** para parar. Não precisa rodar `npm install`: não há dependências externas. Se você baixou o ZIP, abra o terminal na pasta extraída em vez de usar `git clone`.

Para executar os testes automatizados, abra outro terminal na pasta do projeto e rode:

```sh
npm test
```

Para um teste manual, clique em **Testar com áudio demo**, escolha um efeito, gere a versão retrô, ouça o original e o resultado e baixe o WAV.

## Como a melodia é detectada

O detector compara períodos candidatos com uma diferença normalizada, inspirada no [YIN](https://www.ee.columbia.edu/~dpwe/papers/deChevK02-yin.pdf), e escolhe a sequência mais estável sem impor uma escala. A ideia de manter candidatos por trecho antes de escolher o caminho vem do [pYIN](https://www.eecs.qmul.ac.uk/~simond/pub/2014/MauchDixon-PYIN-ICASSP2014.pdf), mas o código não implementa o modelo probabilístico completo. Os testes usam sinais sintéticos com notas conhecidas, incluindo notas rápidas, graves, estéreo em oposição e melodia com baixo forte. Eles verificam a nota no centro de cada segmento, não garantem a qualidade em músicas reais.

## Desenvolvimento

O HTML distribuído já inclui CSS e JavaScript. Depois de alterar `src/`, rode `npm run build` para gerar `index.html` novamente.

- `src/audio.mjs`: efeito, demo procedural e codificação WAV.
- `src/chiptune.mjs`: detecção da melodia dominante e resíntese.
- `src/ui.js`: importação, prévias e exportação no navegador.
- `src/page.html`: interface, estilos e layout responsivo.
- `index.html`: versão gerada, pronta para abrir sem servidor.
