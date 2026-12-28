"""Formatos, contextos, elenco e falas do modo sem IA."""

IDIOMAS = {"pt": "português do Brasil", "en": "inglês", "es": "espanhol"}

# fala longa: a pessoa apresenta com tempo marcado e depois responde às perguntas
FORMATOS = {
    "roda": {"nome": "Roda de conversa", "pessoas": 3, "longa": False,
             "papeis": ["curiosa e acolhedora, puxa quem está quieto para a conversa", "cético bem-humorado, pede exemplos",
                        "experiente, gosta de contar casos curtos"],
             "regras": "É uma roda informal. As pessoas também reagem umas às outras. Em quase todo turno, alguém devolve a palavra à pessoa que treina."},
    "apresentacao": {"nome": "Apresentação", "pessoas": 3, "longa": True,
                     "papeis": ["ouvinte interessada, pergunta sobre a aplicação prática", "ouvinte que não entendeu um ponto e pede para explicar melhor",
                                "ouvinte exigente, pergunta sobre números, custo ou limites"],
                     "regras": "A pessoa que treina acabou de apresentar. Faça UMA pergunta por turno, de um participante diferente a cada vez, sobre algo que ela disse."},
    "seminario": {"nome": "Seminário", "pessoas": 3, "longa": True,
                  "papeis": ["professora que conduz o seminário, pergunta sobre conceitos e método", "colega de turma, pergunta o que ficou confuso",
                             "avaliador convidado, questiona evidências, limites e fontes"],
                  "regras": "É um seminário acadêmico. Faça UMA pergunta por turno, de um participante diferente a cada vez, com rigor e respeito, sobre algo que a pessoa disse."},
    "debate": {"nome": "Debate", "pessoas": 2, "longa": False,
               "papeis": ["mediadora neutra, organiza a palavra e resume", "debatedor que defende a posição contrária à da pessoa que treina, com argumentos firmes e respeitosos"],
               "regras": "O debatedor responde ao argumento mais forte da pessoa e devolve um ponto difícil. A mediadora fala pouco."},
    "dupla": {"nome": "Conversa a dois", "pessoas": 1, "longa": False, "papeis": ["a outra pessoa da situação descrita"],
              "regras": "Reaja como a pessoa da cena reagiria, com interesses e emoções próprias. Nem sempre facilite."},
    "livre": {"nome": "Você começa", "pessoas": 2, "longa": False, "papeis": ["adapta-se à situação que a pessoa criar", "adapta-se à situação que a pessoa criar"],
              "regras": "A pessoa que treina inicia qualquer conversa. Descubra pela fala dela quem vocês são e onde estão, e entre na cena sem explicar isso."},
}

CONTEXTOS = {
    "roda": ["Colegas da faculdade falam sobre como a inteligência artificial muda a profissão de cada um",
             "Pessoas que acabaram de se conhecer em um jantar contam histórias de viagem",
             "Clube do livro: cada um defende um livro que marcou a vida",
             "Grupo da comunidade conversa sobre como melhorar o bairro"],
    "apresentacao": ["Apresentar um projeto para a turma", "Pitch de uma ideia para possíveis investidores",
                     "Mostrar os resultados do mês para a equipe", "Ensinar algo que você sabe fazer para iniciantes"],
    "seminario": ["Seminário de uma disciplina da graduação", "Resultados da iniciação científica", "Defesa do TCC",
                  "Discussão de um artigo científico"],
    "debate": ["Trabalho remoto é melhor que presencial?", "Celular deve ser permitido na sala de aula?",
               "É melhor morar na cidade grande ou no interior?", "Vale mais ser especialista ou generalista?"],
    "dupla": ["Conhecer alguém da sua área no café de um evento", "Dar um retorno difícil para um colega de projeto",
              "Combinar regras da casa com quem divide o apartamento", "Pedir orientação a uma professora"],
    "livre": [],
}

# nome e voz; a ordem acompanha os papéis (primeira pessoa é mulher, segunda é homem)
ELENCO = {
    "pt": [("Lívia", "pf_dora"), ("Caio", "pm_alex"), ("Otávio", "pm_santa")],
    "en": [("Grace", "af_heart"), ("Miles", "am_michael"), ("Emma", "bf_emma")],
    "es": [("Lucía", "ef_dora"), ("Mateo", "em_alex"), ("Ramiro", "em_santa")],
}

# Sem chave do Gemini, os participantes usam estas falas fixas: servem para treinar, mas não reagem ao conteúdo.
FALAS = {
    "pt": {"abrir": "Oi, que bom que você chegou! A gente estava começando. O que você pensa sobre isso?",
           "conversa": ["Interessante. Você tem um exemplo de quando isso aconteceu com você?", "E se alguém pensasse o contrário, o que você diria?",
                        "Não entendi bem essa parte. Pode explicar de outro jeito?", "Como você chegou a essa opinião?",
                        "E o que dá para fazer a partir disso, na prática?", "O que mais surpreendeu você nessa história?",
                        "Se tivesse que resumir em uma frase, qual seria?"],
           "perguntas": ["Obrigada pela apresentação. Qual é o ponto mais importante para a gente levar daqui?",
                         "Fiquei com uma dúvida: você pode explicar a parte principal de um jeito mais simples?",
                         "Quais são os limites do que você apresentou?"]},
    "en": {"abrir": "Hi, glad you could join us! We were just getting started. What do you think about it?",
           "conversa": ["Interesting. Can you give an example from your own life?", "What would you say to someone who disagrees?",
                        "I didn't quite get that part. Could you put it another way?", "How did you come to that opinion?",
                        "So what could we actually do about it?", "What surprised you the most?", "If you had to sum it up in one sentence, what would it be?"],
           "perguntas": ["Thank you for the talk. What is the one thing we should remember?", "I have a question: could you explain the main part in simpler terms?",
                         "What are the limits of what you presented?"]},
    "es": {"abrir": "¡Hola, qué bueno que llegaste! Estábamos empezando. ¿Qué piensas sobre esto?",
           "conversa": ["Interesante. ¿Tienes un ejemplo de tu propia vida?", "¿Qué le dirías a alguien que piensa lo contrario?",
                        "No entendí bien esa parte. ¿Puedes explicarla de otra forma?", "¿Cómo llegaste a esa opinión?",
                        "¿Y qué se puede hacer en la práctica?", "¿Qué fue lo que más te sorprendió?", "Si tuvieras que resumirlo en una frase, ¿cuál sería?"],
           "perguntas": ["Gracias por la presentación. ¿Cuál es el punto más importante?", "Tengo una duda: ¿puedes explicar la parte principal de forma más sencilla?",
                         "¿Cuáles son los límites de lo que presentaste?"]},
}


def participantes(formato: str, idioma: str) -> list[dict]:
    papeis = FORMATOS[formato]["papeis"]
    return [{"nome": n, "voz": v, "papel": p} for (n, v), p in zip(ELENCO[idioma], papeis)]


def publico() -> dict:
    return {"formatos": [{"id": k, "nome": f["nome"], "pessoas": f["pessoas"], "longa": f["longa"], "contextos": CONTEXTOS[k]} for k, f in FORMATOS.items()],
            "elenco": {i: {f: [{"nome": p["nome"], "voz": p["voz"]} for p in participantes(f, i)] for f in FORMATOS} for i in IDIOMAS}}
