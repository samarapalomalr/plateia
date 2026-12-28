"""POST /api/ia?acao=turno | nota | transcrever | telas. GET diz se a IA está ligada."""
import json
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from nucleo import cenas, conversa  # noqa: E402
from nucleo.gemini import IAIndisponivel, do_ambiente  # noqa: E402
from nucleo.web import Base  # noqa: E402

IA = do_ambiente()
AUDIO = {"audio/webm": "audio/webm", "audio/ogg": "audio/ogg", "audio/mp4": "audio/m4a"}


class handler(Base):
    def do_GET(self):
        self.enviar(200, {"ia": IA is not None, **cenas.publico()})

    def do_POST(self):
        if self.recusado(40) or self.sem_conta():
            return
        q = parse_qs(urlsplit(self.path).query)
        acao = q.get("acao", [""])[0]
        dados = self.corpo(4_300_000 if acao in ("transcrever", "telas") else 200_000)
        if dados is None:
            return
        try:
            if acao == "transcrever":
                return self._transcrever(dados, q.get("idioma", [""])[0])
            if acao == "telas":
                if IA is None:
                    return self.erro(409, "Sem a IA ligada, não dá para ler a tela.")
                return self.enviar(200, {"telas": conversa.ler_telas(IA, json.loads(dados).get("quadros"))})
            if acao not in ("turno", "nota"):
                return self.erro(404, "Ação desconhecida.")
            pedido = json.loads(dados)
            cena = conversa.ler_cena(pedido)
            ia = None if pedido.get("sem_ia") else IA
            self.enviar(200, {"falas": conversa.turno(ia, cena)} if acao == "turno" else conversa.avaliar(ia, cena))
        except conversa.PedidoInvalido as e:
            self.erro(422, str(e))
        except (ValueError, AttributeError):
            self.erro(400, "O pedido veio fora do formato.")
        except IAIndisponivel:
            self.erro(503, "A IA não respondeu agora. Pode ser o limite do plano gratuito. Espere um minuto e tente de novo.")

    def _transcrever(self, audio: bytes, idioma: str):
        mime = AUDIO.get(self.headers.get("Content-Type", "").split(";")[0].strip())
        if not mime or idioma not in cenas.IDIOMAS:
            return self.erro(415, "Este navegador gravou em um formato que o site não lê. Escreva a sua fala.")
        if IA is None:
            return self.erro(409, "Sem a IA ligada, este navegador não transcreve. Escreva a sua fala ou use o Chrome.")
        self.enviar(200, {"texto": IA.transcrever(audio, mime, cenas.IDIOMAS[idioma])[: conversa.MAX_TEXTO]})
