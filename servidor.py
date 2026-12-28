"""Servidor da Plateia, no computador e no Render: o site compilado (dist/) e as mesmas funções da Vercel.

Uso: python3 servidor.py [porta]. No Render, a porta vem da variável PORT. Lê a chave do Gemini no arquivo .env, se existir. As contas ficam em dados/plateia.db.
"""
import functools
import http.server
import importlib.util
import os
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
if (AQUI / ".env").exists():
    for linha in (AQUI / ".env").read_text(encoding="utf-8").splitlines():
        if "=" in linha and not linha.strip().startswith("#"):
            nome, valor = linha.split("=", 1)
            os.environ.setdefault(nome.strip(), valor.strip().strip("\"'"))


def _carregar(nome: str):
    spec = importlib.util.spec_from_file_location(f"api_{nome}", AQUI / "api" / f"{nome}.py")
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


API = {f"/api/{n}": _carregar(n) for n in ("ia", "voz", "conta")}


class Servidor(http.server.SimpleHTTPRequestHandler):
    timeout = 60  # conexão parada não prende o servidor

    def list_directory(self, path):
        self.send_error(404)

    def _api(self, metodo: str) -> bool:
        modulo = API.get(self.path.split("?")[0])
        if not modulo:
            return False
        # a função da Vercel é uma classe de atendimento: assume este mesmo pedido
        original, self.__class__ = self.__class__, modulo.handler
        try:
            getattr(self, metodo)()
        finally:
            self.__class__ = original
        return True

    def do_GET(self):
        self._api("do_GET") or super().do_GET()

    def do_POST(self):
        self._api("do_POST") or self.send_error(404)

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.getenv("PORT", "8020"))
    endereco = "0.0.0.0" if os.getenv("RENDER") else "127.0.0.1"
    if not (AQUI / "dist" / "index.html").exists():
        sys.exit("Falta compilar o site: npm install && npm run build")
    try:
        servidor = http.server.ThreadingHTTPServer((endereco, porta), functools.partial(Servidor, directory=str(AQUI / "dist")))
    except OSError:
        sys.exit(f"A porta {porta} está ocupada. Tente outra: python3 servidor.py {porta + 1}")
    print("IA: ligada" if API["/api/ia"].IA else "IA: desligada (sem GEMINI_API_KEY no .env)")
    voz = API["/api/voz"]
    print("Voz: neural, pedida a " + voz.REMOTA if voz.REMOTA else "Voz: neural" if voz.carregar() else f"Voz: do navegador ({voz.erro()})")
    print(f"Plateia em http://localhost:{porta} (Ctrl+C para parar)", flush=True)
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
