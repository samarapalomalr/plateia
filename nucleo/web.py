"""Base comum das funções: respostas, checagem de origem e limite por pessoa."""
import json
import os
import time
from collections import defaultdict, deque
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler

from . import contas
from .banco import banco, disponivel

NUVEM = bool(os.getenv("VERCEL") or os.getenv("RENDER"))
COOKIE = "plateia_sessao"
_pedidos: dict[str, deque] = defaultdict(deque)


class Base(BaseHTTPRequestHandler):
    def enviar(self, status: int, corpo: bytes | dict, tipo: str = "application/json", extras: dict | None = None):
        dados = corpo if isinstance(corpo, bytes) else json.dumps(corpo, ensure_ascii=False).encode()
        try:
            self.send_response(status)
            self.send_header("Content-Type", tipo)
            self.send_header("Content-Length", str(len(dados)))
            self.send_header("Cache-Control", "no-store")
            for k, v in (extras or {}).items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(dados)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def erro(self, status: int, msg: str):
        self.enviar(status, {"erro": msg})

    def ip(self) -> str:
        """Endereço informado pela hospedagem (Vercel ou Render), não pelo visitante."""
        h = self.headers
        return (h.get("x-real-ip") if os.getenv("VERCEL") else h.get("cf-connecting-ip") or h.get("x-forwarded-for", "").split(",")[-1].strip()) or "local"

    def recusado(self, por_minuto: int) -> bool:
        """Só atende o próprio site, com limite de pedidos por pessoa em cada instância."""
        if self.headers.get("Sec-Fetch-Site", "same-origin") not in ("same-origin", "none"):
            self.erro(403, "Pedido de outro site.")
            return True
        if not NUVEM:
            return False
        fila, agora = _pedidos[self.ip()], time.time()
        while fila and agora - fila[0] > 60:
            fila.popleft()
        if len(fila) >= por_minuto:
            self.erro(429, "Muitos pedidos seguidos. Espere um minuto e continue.")
            return True
        fila.append(agora)
        if len(_pedidos) > 2000:
            _pedidos.clear()
        return False

    def token(self) -> str:
        try:
            c = SimpleCookie(self.headers.get("Cookie", "")).get(COOKIE)
            return c.value if c else ""
        except CookieError:
            return ""

    def sem_conta(self) -> bool:
        """Com VISITANTES=0, só atende quem entrou na conta."""
        if contas.visitantes() or not disponivel():
            return False
        try:
            if contas.da_sessao(banco(), self.token()):
                return False
        except Exception as e:
            print(f"[conta] falhou: {type(e).__name__}", flush=True)
            self.erro(500, "O banco de dados não respondeu. Tente de novo em instantes.")
            return True
        self.erro(401, "Entre na sua conta para continuar.")
        return True

    def corpo(self, maximo: int) -> bytes | None:
        tam = self.headers.get("Content-Length", "")
        if not tam.isdigit() or int(tam) > maximo:
            self.erro(413, "O envio ficou grande demais.")
            return None
        return self.rfile.read(int(tam))

    def log_message(self, *_):
        pass
