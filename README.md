# Plateia

Treine falar com outras pessoas: rodas de conversa, apresentações, seminários, debates e conversas a dois, por voz, em português, inglês ou espanhol. Participantes de IA reagem ao que você diz e, no fim, você recebe uma nota com trechos da sua fala.

<!-- link do site -->

[![Demonstração da Plateia: roda de conversa por voz, nota e seminário com slides](docs/demo.gif)](docs/demo.mp4)

[Assistir com som (1 min 50 s)](docs/demo.mp4). O GIF está acelerado. No vídeo, as falas, as respostas da IA e a avaliação dela são roteirizadas, e as vozes são sintéticas.

## O que dá para treinar

| Formato | Como funciona |
|---|---|
| Roda de conversa | Três pessoas conversam entre si e com você |
| Apresentação | Você fala por 2, 3 ou 5 minutos e responde a três perguntas |
| Seminário | O mesmo, com professora, colega e avaliador |
| Debate | Alguém defende o lado contrário e uma mediadora organiza |
| Conversa a dois | Conhecer alguém, combinar algo, tratar de um assunto difícil |
| Você começa | Puxe qualquer conversa; os participantes descobrem a situação pela sua fala |

**Slides:** na apresentação e no seminário, dá para compartilhar a tela. O navegador guarda uma imagem a cada troca de slide, até 10, e o Gemini descreve cada uma. Os participantes perguntam sobre o que viram, o relatório traz dicas por slide e a nota ganha o critério "Uso dos slides" (15%).

Cada formato tem situações prontas ou aceita a sua. Você também escolhe se começa falando.

## A nota

- A IA pontua cinco critérios, de 0 a 4: clareza (25%), organização (20%), conteúdo e argumentos (20%), escuta e interação (20%) e linguagem (15%).
- **O código calcula a nota**, de 0 a 10. A fluência vale 15% e é medida sem IA, por ritmo, pausas longas, hesitações e uso do tempo. Se você escrever em vez de falar, ela não entra.
- **Todo trecho citado é conferido.** O que você não disse literalmente é descartado, inclusive frases de outros participantes.
- Sem a IA, não há nota: o relatório mostra só as medidas da fala.

## Contas

- Cadastro com nome, e-mail e senha. Os treinos ficam salvos na conta e abrem em qualquer computador.
- Dá para experimentar sem conta. Quem cria uma depois leva os treinos feitos naquele navegador. `VISITANTES=0` torna a conta obrigatória.
- A senha é guardada com scrypt, e a sessão, como hash de um token aleatório em cookie `HttpOnly`. Há limite de tentativas de entrada, guardado no banco.
- A pessoa pode apagar os treinos ou a conta inteira. Ainda não há recuperação de senha por e-mail.

## Como funciona

```
microfone → transcrição (Gemini) → turno dos participantes (Gemini) → voz neural (Kokoro)
                     └──── conversa inteira, no navegador ────→ nota: critérios (Gemini) + medidas (Python)
```

- **A conversa em andamento não fica no servidor.** Cada pedido a traz inteira, então as funções podem dormir e acordar sem perder o treino. Só o resultado final é salvo, se a pessoa tiver conta.
- **Uma voz por pessoa e por idioma.** Em português, termos em inglês são lidos com pronúncia inglesa. A segunda frase é gerada enquanto a primeira toca.
- **Falhas não derrubam a conversa.** Dá para repetir o pedido ou seguir com falas prontas, e a voz do navegador fica de reserva.

| Pasta | O que tem |
|---|---|
| `nucleo/` | Cenas e elenco, turnos e nota, medidas da fala, cliente do Gemini, contas e banco |
| `api/` | API: `ia.py` (turno, nota, transcrição, leitura dos slides), `voz.py` e `conta.py` |
| `src/` | Interface em React |
| `servidor.py` | Serve o site e a API, no computador e no Render |

## Rodar no computador

Precisa de Python 3.10+ e Node 22+.

```bash
npm install && npm run build
python3 -m venv .venv && .venv/bin/python -m pip install -r requirements.txt
cp .env.example .env        # coloque a sua GEMINI_API_KEY
.venv/bin/python servidor.py 8020
```

Para a voz neural, baixe para a pasta `voz/` os arquivos `kokoro-v1.0.onnx` e `voices-v1.0.bin` [desta página](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) (cerca de 355 MB). Sem eles, a leitura usa a voz do navegador.

Testes: `python -m pytest`.

## Publicar no Render

1. Crie um banco Postgres gratuito no [Neon](https://neon.tech) e copie o endereço de conexão (*connection string*).
2. No Render, crie um **Blueprint** apontando para este repositório e preencha `GEMINI_API_KEY` e `DATABASE_URL`. As tabelas são criadas sozinhas. Sem `DATABASE_URL`, o site funciona, mas sem contas.

O modelo de voz não cabe na memória do plano gratuito, então o servidor pede o áudio à função do [PointRead](https://github.com/samarapalomalr/pointread) na Vercel (`VOZ_URL`). Se ela falhar, entra a voz do navegador. No computador, as contas ficam em `dados/plateia.db`.

A pasta `api/` também roda como funções da Vercel, onde a voz é gerada no próprio projeto.

## Limites e privacidade

- Sua fala vai para o Google Gemini. No plano gratuito, o Google pode usar o conteúdo para melhorar produtos.
- Ao compartilhar a tela, as imagens dos slides também vão para o Gemini. Elas não são gravadas no servidor nem no histórico, que guarda só a descrição.
- Com conta, o texto da conversa e a nota ficam no banco do site até a pessoa apagar. Prefira compartilhar só a janela da apresentação.
- É um treino: a nota pode errar e não serve para avaliar pessoas em seleção ou em sala de aula.
- A conta de hesitações depende da transcrição e pode deixar passar algumas.

## Créditos

Código e design: Samara Paloma Ribeiro. Voz: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Fontes Gabarito e Hanken Grotesk (SIL OFL).
