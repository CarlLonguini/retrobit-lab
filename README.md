# RetroBit Lab

Dê ao seu áudio uma textura inspirada nos jogos da era 16-bit. A ferramenta roda no navegador, sem servidor, conta, anúncios ou envio de arquivos.

## Como usar

1. Abra `index.html` no navegador. Não precisa instalar nada.
2. Selecione ou arraste uma faixa de até 32 MB e 3 minutos, ou experimente a demo original incluída.
3. Escolha **Console 16-bit**, **Portátil** ou **Fliperama** e ajuste a intensidade.
4. Gere a versão retrô, compare com a original e baixe o resultado em WAV.

WAV, MP3 e outros formatos funcionam quando o navegador consegue decodificá-los. O app usa até dois canais do arquivo. Arquivos e resultados não são enviados a nenhum serviço.

## Como soa

Os presets combinam redução efetiva da taxa de amostragem, quantização, filtro e saturação. Isso muda o timbre sem trocar a melodia ou a duração. O **WAV de saída é PCM de 16 bits**; já a quantização do efeito varia entre os presets. O app não converte música para MIDI nem emula um chip específico.

| Estilo | Taxa do efeito | Quantização do efeito | Identidade |
| --- | ---: | ---: | --- |
| Console 16-bit | 22.050 Hz | 12 bits | Textura leve e agudos mais suaves |
| Portátil | 11.025 Hz | 8 bits | Som granulado, mono a 100% |
| Fliperama | 16.000 Hz | 10 bits | Mais saturação e impacto |

A exportação mantém a taxa e o número de canais de trabalho da Web Audio API. A taxa na tabela é interna ao efeito, não a do WAV final.

## Desenvolvimento

O HTML distribuído já inclui CSS e JavaScript. Depois de alterar `src/`, execute estes comandos com Node.js 20 ou superior:

```sh
node tools/build.mjs
node --test
```

- `src/audio.mjs`: efeito, demo procedural e codificação WAV.
- `src/ui.js`: importação, prévias e exportação no navegador.
- `src/page.html`: interface, estilos e layout responsivo.
- `index.html`: versão gerada, pronta para abrir sem servidor.
