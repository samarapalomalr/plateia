# Plateia

Treine falar com outras pessoas: rodas de conversa, apresentações, seminários, defesa de TCC, debates e conversas a dois, por voz, em português, inglês ou espanhol. Participantes de IA reagem ao que você diz e, no fim, você recebe uma nota com trechos da sua fala.

**Usar:** https://plateia-black.vercel.app

[![Demonstração da Plateia: roda de conversa por voz, nota e seminário com slides](docs/demo.gif)](docs/demo.mp4)

[Assistir com som (1 min 50 s)](docs/demo.mp4). O GIF está acelerado. No vídeo, as falas, as respostas da IA e a avaliação dela são roteirizadas, e as vozes são sintéticas.

## O que dá para treinar

| Formato | Como funciona |
|---|---|
| Roda de conversa | Três pessoas conversam entre si e com você |
| Apresentação | Você fala por 2, 3 ou 5 minutos e responde a três perguntas |
| Seminário | O mesmo, com professora, colega e avaliador |
| Defesa de TCC | Você apresenta por 5 a 20 minutos, a banca faz 3 ou 6 perguntas e anuncia o resultado |
| Debate | Alguém defende o lado contrário e uma mediadora organiza |
| Conversa a dois | Conhecer alguém, combinar algo, tratar de um assunto difícil |
| Você começa | Puxe qualquer conversa; os participantes descobrem a situação pela sua fala |

**Defesa de TCC:** você informa o título e, se quiser, o resumo do trabalho. A banca tem presidente, membro interno e membro externo, que perguntam em ordem, cada um pelo seu papel. No fim, a presidência anuncia o resultado em voz alta, com a nota de cada membro, um parecer e as correções pedidas.

**Slides:** na apresentação, no seminário e na defesa, dá para compartilhar a tela. O navegador guarda uma imagem a cada troca de slide, até 10 (20 na defesa), e o Gemini descreve cada uma. Os participantes perguntam sobre o que viram, o relatório traz dicas por slide e a nota ganha o critério "Uso dos slides" (15%).

Cada formato tem situações prontas ou aceita a sua. Você também escolhe se começa falando.

## A nota

- A IA pontua cinco critérios, de 0 a 4: clareza (25%), organização (20%), conteúdo e argumentos (20%), escuta e interação (20%) e linguagem (15%).
- **O código calcula a nota**, de 0 a 10. A fluência vale 15% e é medida sem IA, por ritmo, pausas longas, hesitações e uso do tempo. Se você escrever em vez de falar, ela não entra.
- **Na defesa de TCC, a banca tem critérios próprios:** domínio do tema (25%), respostas à banca (25%), método e resultados (20%), organização (20%) e linguagem acadêmica (10%). Cada membro pontua sozinho, e a nota final é a média dos três. Na simulação, 6 aprova e abaixo de 8 pede correções; a regra de cada curso pode ser outra. Quem encerra antes das perguntas é avaliado só pela apresentação.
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
| `servidor.py` | Serve o site e a API, no computador e no Render; na Vercel, a pasta `api/` roda direto |

## Publicar na Vercel

1. Crie um banco Postgres gratuito no [Neon](https://neon.tech) e copie o endereço de conexão.
2. Importe este repositório na Vercel e defina `GEMINI_API_KEY` e `DATABASE_URL`. As tabelas são criadas sozinhas. Sem `DATABASE_URL`, o site funciona, mas sem contas.

O modelo de voz é grande demais para as funções do site, então o áudio vem da função do [PointRead](https://github.com/samarapalomalr/pointread) (`VOZ_URL`). Se ela falhar, entra a voz do navegador.

O `Dockerfile` e o `render.yaml` também publicam no Render, mas lá o plano gratuito dorme depois de 15 minutos sem visitas e leva cerca de 1 minuto para acordar.

## Limites e privacidade

- Sua fala vai para o Google Gemini. No plano gratuito, o Google pode usar o conteúdo para melhorar produtos.
- Ao compartilhar a tela, as imagens dos slides também vão para o Gemini. Elas não são gravadas no servidor nem no histórico, que guarda só a descrição. Prefira compartilhar só a janela da apresentação.
- Com conta, o texto da conversa e a nota ficam no banco do site até a pessoa apagar.
- A banca não leu a monografia: ela só conhece o título, o resumo, os slides e a fala.
- É um treino: a nota pode errar e não serve para avaliar pessoas em seleção ou em sala de aula.
- A conta de hesitações depende da transcrição e pode deixar passar algumas.

## Créditos

Código e design: Samara Paloma Ribeiro. Voz: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Fontes Gabarito e Hanken Grotesk (SIL OFL).
