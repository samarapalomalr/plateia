"""GET /api/conta: quem está usando e os treinos salvos. POST ?acao=criar | entrar | sair | treino | apagar-treinos | apagar-conta."""
import json
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from nucleo import contas  # noqa: E402
from nucleo.banco import banco, disponivel  # noqa: E402
from nucleo.web import COOKIE, NUVEM, Base  # noqa: E402


class handler(Base):
    def _cookie(self, token: str, dias: int) -> dict:
        return {"Set-Cookie": f"{COOKIE}={token}; Path=/; Max-Age={dias * 86400}; HttpOnly; SameSite=Lax" + ("; Secure" if NUVEM else "")}

    def _situacao(self, u: dict | None) -> dict:
        return {"contas": True, "visitantes": contas.visitantes(), "usuario": u and {"nome": u["nome"], "email": u["email"]},
                "treinos": contas.treinos(banco(), u["id"]) if u else []}

    def _tentar(self, fazer):
        try:
            fazer()
        except contas.ErroConta as e:
            self.erro(e.status, str(e))
        except Exception as e:
            print(f"[conta] falhou: {type(e).__name__}", flush=True)
            self.erro(500, "O banco de dados não respondeu. Tente de novo em instantes.")

    def do_GET(self):
        if not disponivel():
            return self.enviar(200, {"contas": False, "visitantes": True, "usuario": None, "treinos": []})
        self._tentar(lambda: self.enviar(200, self._situacao(contas.da_sessao(banco(), self.token()))))

    def do_POST(self):
        if self.recusado(30):
            return
        bruto = self.corpo(400_000)
        if bruto is None:
            return
        try:
            d = json.loads(bruto or b"{}")
            if not isinstance(d, dict):
                raise ValueError
        except ValueError:
            return self.erro(400, "O pedido veio fora do formato.")
        self._tentar(lambda: self._agir(parse_qs(urlsplit(self.path).query).get("acao", [""])[0], d))

    def _agir(self, acao: str, d: dict):
        db, ip = banco(), self.ip()
        if acao in ("criar", "entrar"):
            u = (contas.criar if acao == "criar" else contas.entrar)(db, d, ip)
            return self.enviar(200, self._situacao(u), extras=self._cookie(contas.nova_sessao(db, u["id"]), contas.DIAS))
        if acao == "sair":
            contas.sair(db, self.token())
            return self.enviar(200, self._situacao(None), extras=self._cookie("", 0))
        u = contas.da_sessao(db, self.token())
        if not u:
            return self.erro(401, "Sua sessão terminou. Entre de novo.")
        if acao == "treino":
            contas.salvar_treino(db, u["id"], d.get("treino"))
        elif acao == "apagar-treinos":
            contas.apagar_treinos(db, u["id"])
        elif acao == "apagar-conta":
            contas.apagar_conta(db, u["id"], str(d.get("senha") or ""))
            return self.enviar(200, self._situacao(None), extras=self._cookie("", 0))
        else:
            return self.erro(404, "Ação desconhecida.")
        self.enviar(200, self._situacao(u))
