# RetroBit Lab

Dê ao seu áudio uma textura inspirada nos jogos da era 16-bit. Os modos originais continuam funcionando ao abrir o HTML diretamente, sem instalação. O novo **Cover 8-bit beta** requer o servidor local para carregar seu Worker e modelo. O processamento acontece no navegador, sem conta, anúncios ou envio de áudio.

## Como usar

1. Abra `index.html` no navegador. Não precisa instalar nada.
2. Selecione ou arraste uma faixa de até 32 MB e 3 minutos, ou experimente a demo original incluída.
3. Escolha **Recriar melodia**, que continua sendo o padrão, para ouvir a linha principal em sintetizadores; escolha **Console 16-bit**, **Portátil** ou **Fliperama** para aplicar um efeito. Pelo servidor local, **Cover 8-bit beta** oferece um arranjo sintetizado dos primeiros 45 segundos.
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

Nos modos originais, a exportação mantém a taxa e o número de canais de trabalho da Web Audio API. A taxa na tabela é interna ao efeito, não a do WAV final. O Cover 8-bit beta exporta um arranjo mono a 22.050 Hz, também em WAV PCM de 16 bits; o nome 8-bit descreve o timbre sintetizado.

## Rodar e testar localmente

**Sem instalação:** no GitHub, clique em **Code → Download ZIP**, extraia a pasta e abra `index.html` no navegador. O botão **Testar com áudio demo** já funciona sem precisar de um arquivo seu.

**Pelo terminal:** com o Node.js 20 ou superior, baixe o ZIP ou clone o projeto:

```sh
git clone https://github.com/CarlLonguini/retrobit-lab.git
cd retrobit-lab
npm install
npm start
```

Abra <http://127.0.0.1:8080> no navegador. O servidor só aceita conexões no próprio computador. Use **Ctrl+C** para parar. Se você baixou o ZIP, abra o terminal na pasta extraída em vez de usar `git clone`. A instalação é necessária para o Cover beta: `@spotify/basic-pitch` está fixado em 1.0.1 e `esbuild` em 0.27.0. `npm start` primeiro gera o HTML e compila o Worker usando `npm run build:cover`. Não há CDN ou download de modelo em tempo de execução: modelo e shards vêm da instalação local do pacote. Abrir o HTML diretamente continua suficiente para os quatro modos originais.

Para executar os testes automatizados, abra outro terminal na pasta do projeto e rode:

```sh
npm test
```

Para um teste manual, clique em **Testar com áudio demo**, escolha um efeito, gere a versão retrô, ouça o original e o resultado e baixe o WAV.

## Cover 8-bit beta

Este modo separado usa Basic Pitch para transcrever notas e criar uma interpretação com uma voz principal de pulso, acompanhamento em arpejos de notas concorrentes próximas e baixo triangular escolhido por registro. Essas escolhas são heurísticas de arranjo, não separação de instrumentos. Voz, baixo e harmônicos concorrentes podem causar notas omitidas, extras ou oitavas erradas.

Apenas os primeiros 45 segundos são copiados para mono e transferidos ao Worker; os canais originais continuam disponíveis. O Worker reamostra deterministicamente a 22.050 Hz e chama `BasicPitch.evaluateModel`. Os limiares iniciais são onset 0,40, frame 0,30 e comprimento mínimo de 8 frames. A limpeza adicional descarta eventos fracos, fragmentos curtos fracos e duplicatas sobrepostas quase simultâneas. Isso prioriza reduzir notas extras, mas também pode remover notas legítimas suaves ou rápidas. Não há promessa de recuperar todas as notas de uma mixagem.

O arranjo mantém os tempos transcritos, sem impor uma grade musical. Pausas positivas entre notas iguais não são unidas. Ataques repetidos posteriores continuam separados. A síntese recebe somente notas e tempos de ataques, nunca o PCM original. Seus envelopes terminam dentro de cada nota. A opção de percussão, desligada inicialmente, usa picos de energia medidos no áudio para disparar ruído chip sintetizado; não cria um metrônomo e não identifica instrumentos de bateria.

O navegador mostra progresso. Erros de carregamento ou transcrição e o limite total de três minutos encerram o Worker e preservam a prévia anterior. Trocar entrada, estilo ou configuração também cancela o Worker; sair da página o encerra. Ao abrir por `file:`, o modo explica como iniciar o servidor local; os outros estilos continuam disponíveis.

O servidor permite apenas o HTML, `/cover-worker.js`, `/cover-model/model.json` e os nomes exatos de shards `.bin` presentes no manifesto do modelo instalado. Não serve diretórios, código-fonte, `node_modules` ou caminhos fornecidos pela requisição. `.cover/worker.js` é gerado localmente; não é necessário versionar bundles de dependências ou os arquivos binários do modelo.

Para conferir manualmente: gere primeiro uma prévia no modo padrão; selecione Cover beta e confirme que ela continua disponível; transcreva um trecho de até 45 segundos e acompanhe o progresso. Ouça notas, pausas, arpejos e baixo. Experimente a percussão e confirme que silêncio não produz batidas periódicas. Interrompa uma análise trocando a entrada. Confira também a mensagem ao selecionar Cover no HTML aberto diretamente. Testes puros cobrem limpeza, ataques repetidos, pausas, arpejos, duração limitada, saída determinística e ataques medidos; não medem a precisão do modelo em músicas reais.

## Como a melodia é detectada

O detector compara períodos candidatos com uma diferença normalizada, inspirada no [YIN](https://www.ee.columbia.edu/~dpwe/papers/deChevK02-yin.pdf), e escolhe a sequência mais estável sem impor uma escala. A ideia de manter candidatos por trecho antes de escolher o caminho vem do [pYIN](https://www.eecs.qmul.ac.uk/~simond/pub/2014/MauchDixon-PYIN-ICASSP2014.pdf), mas o código não implementa o modelo probabilístico completo. Os testes usam sinais sintéticos com notas conhecidas, incluindo notas rápidas, graves, estéreo em oposição e melodia com baixo forte. Eles verificam a nota no centro de cada segmento, não garantem a qualidade em músicas reais.

## Desenvolvimento

O HTML distribuído já inclui CSS e JavaScript. Depois de alterar `src/`, rode `npm run build` para gerar `index.html` novamente.

- `src/audio.mjs`: efeito, demo procedural e codificação WAV.
- `src/chiptune.mjs`: detecção da melodia dominante e resíntese.
- `src/cover.mjs`: reamostragem, limpeza, arranjo e síntese puros do Cover beta.
- `src/cover-client.mjs`: transferência de PCM, progresso, cancelamento e timeout.
- `src/cover-worker.mjs`: inferência local do Basic Pitch, empacotada separadamente.
- `tools/build-cover.mjs`: geração local do Worker com esbuild.
- `tools/cover-assets.mjs`: lista restrita de recursos do modelo instalado.
- `src/ui.js`: importação, prévias e exportação no navegador.
- `src/page.html`: interface, estilos e layout responsivo.
- `index.html`: versão gerada, pronta para abrir sem servidor.
