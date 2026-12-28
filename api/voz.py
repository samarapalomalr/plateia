"""Voz neural dos participantes (Kokoro), em português, inglês e espanhol.

Na nuvem, o áudio vem de outra função igual a esta (VOZ_URL), porque o modelo não cabe aqui.

GET  /api/voz               carrega o modelo e diz onde ele está rodando
POST /api/voz {"voz", "t"}  devolve o trecho em WAV
"""
import io
import json
import os
import re
import select
import shutil
import socket
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import wave
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))
from nucleo.cenas import ELENCO  # noqa: E402
from nucleo.web import NUVEM, Base  # noqa: E402

BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
ARQUIVOS = {"kokoro-v1.0.onnx": 325532387, "voices-v1.0.bin": 28214398}
# O modelo é o mesmo da Sabatina: se ela estiver na pasta ao lado, não precisa baixar de novo.
PASTAS = [RAIZ / "voz", RAIZ.parent / "sabatina" / "backend" / "voz"]
VOZES = {v for grupo in ELENCO.values() for _, v in grupo}
LINGUA = {"p": "pt-br", "e": "es", "a": "en-us", "b": "en-gb"}
MAX_TEXTO = 700
# O modelo não cabe nas funções nem no plano gratuito: na nuvem, a voz vem do PointRead.
REMOTA = os.getenv("VOZ_URL", "https://pointread.vercel.app/api/voz" if NUVEM else "").strip()

# Lidos com fonemas do inglês. Sem isto, a voz diria "pipelíni".
INGLES = """self-attention attention overfitting underfitting random forest gradient boosting boosting bagging fine-tuning
prompt injection prompts prompt pipelines pipeline deadlock data warehouse data lake data skew data drift drift warehouse docker
kubernetes embeddings embedding chunking chunks chunk reranking tokens token transformers transformer machine learning deep learning
learning rate backpropagation dropout batch normalization batch size batch streaming dashboards dashboard notebooks notebook
canary shadow blue-green deploy deployment cache rollback feature store features feature backend back-end frontend front-end full stack
framework frameworks threads thread baseline baselines benchmark benchmarks bootstrap spark airflow kafka python pytorch tensorflow
recall score f1-score clustering cluster window function where having put patch post merge commit pull request code review
broadcast shuffle checkpoint checkpointing few-shot zero-shot guardrails guardrail tool calling function calling groupby join joins
github shap lakehouse websocket webhook webhooks endpoint endpoints rest softmax query queries key value encoder decoder
hash job jobs data science data augmentation augmentation transfer learning reinforcement learning rag""".split()
_FRASES = """self-attention|random forest|gradient boosting|prompt injection|data warehouse|data lake|data skew|data drift|machine learning
|deep learning|learning rate|batch normalization|batch size|feature store|full stack|window function|pull request|code review
|tool calling|function calling|data science|data augmentation|transfer learning|reinforcement learning""".replace("\n", "").split("|")
# Palavras que também existem em português ficam de fora quando soltas.
_TERMOS = sorted((set(INGLES) | set(_FRASES)) - {"data", "rate", "size", "store", "full", "code", "tool", "function", "forest", "normalization"},
                 key=len, reverse=True)
_RE_INGLES = re.compile(r"(?<![\w-])(" + "|".join(map(re.escape, _TERMOS)) + r")(?![\w-])", re.I)
SOLETRAR = {"API": "á pê í", "APIs": "á pê ís", "LoRA": "lóra", "A/B": "á bê", "LLMs": "éle éle emes", "GPU": "gê pê u", "GPUs": "gê pê us"}
_RE_SOLETRAR = re.compile(r"(?<!\w)(" + "|".join(map(re.escape, sorted(SOLETRAR, key=len, reverse=True))) + r")(?!\w)")


def separar_idiomas(texto: str) -> list[tuple[str, str]]:
    texto = _RE_SOLETRAR.sub(lambda m: SOLETRAR[m[0]], texto)
    partes = _RE_INGLES.split(texto)
    return [("en-us" if i % 2 else "pt-br", p) for i, p in enumerate(partes) if p.strip()]


_carga, _uso = threading.Lock(), threading.Lock()
_modelo, _erro = None, ""


def _baixar() -> Path:
    """Na Vercel, o modelo não cabe no pacote: vai para /tmp quando a função acorda."""
    pasta = Path(tempfile.gettempdir()) / "kokoro"
    pasta.mkdir(exist_ok=True)
    for nome, tamanho in ARQUIVOS.items():
        destino = pasta / nome
        if destino.exists():
            continue
        parcial = pasta / (nome + ".parcial")
        with urllib.request.urlopen(BASE + nome, timeout=30) as r, parcial.open("wb") as f:
            shutil.copyfileobj(r, f, 1 << 20)
        if parcial.stat().st_size != tamanho:
            parcial.unlink()
            raise OSError(f"{nome} veio incompleto")
        parcial.rename(destino)
    return pasta


def carregar():
    """Devolve o modelo, ou None se ele não puder rodar aqui."""
    global _modelo, _erro
    with _carga:
        if _modelo:
            return _modelo
        inicio = time.time()
        try:
            import onnxruntime as ort
            from kokoro_onnx import Kokoro

            pasta = next((p for p in PASTAS if all((p / n).exists() for n in ARQUIVOS)), None)
            if pasta is None:
                if not NUVEM:
                    raise FileNotFoundError("não achei os arquivos do modelo")
                pasta = _baixar()
            opcoes = ort.SessionOptions()
            if NUVEM:
                opcoes.intra_op_num_threads = 1
            sessao = ort.InferenceSession(str(pasta / "kokoro-v1.0.onnx"), opcoes, providers=["CPUExecutionProvider"])
            _modelo = Kokoro.from_session(sessao, str(pasta / "voices-v1.0.bin"))
            _modelo.create("Oi.", voice="pf_dora", lang="pt-br")  # a primeira geração é mais lenta
            _erro = ""
            print(f"[voz] pronta em {time.time() - inicio:.1f} s", flush=True)
        except Exception as e:
            _modelo, _erro = None, f"{type(e).__name__}: {e}"
            print(f"[voz] indisponível: {_erro}", flush=True)
        return _modelo


def erro() -> str:
    return _erro


def _remota(corpo: bytes | None = None) -> bytes:
    pedido = urllib.request.Request(REMOTA, data=corpo, headers={"Content-Type": "application/json", "User-Agent": "plateia"})
    with urllib.request.urlopen(pedido, timeout=35) as r:
        return r.read()


def fonemas(texto: str, voz: str) -> str:
    fonetizar = carregar().tokenizer.phonemize
    partes = separar_idiomas(texto) if voz[0] == "p" else [(LINGUA[voz[0]], texto)]
    return re.sub(r"\s+([.,;:!?])", r"\1", " ".join(fonetizar(p, lingua).strip() for lingua, p in partes))


def gerar(texto: str, voz: str) -> bytes:
    amostras, taxa = carregar().create(fonemas(texto, voz), voice=voz, lang=LINGUA[voz[0]], is_phonemes=True)
    saida = io.BytesIO()
    with wave.open(saida, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(taxa)
        w.writeframes((amostras.clip(-1, 1) * 32767).astype("<i2").tobytes())
    return saida.getvalue()


class handler(Base):
    def do_GET(self):
        if REMOTA:
            try:
                return self.enviar(200, _remota())  # acorda a função e repassa a resposta dela
            except (OSError, ValueError) as e:
                print(f"[voz] remota indisponível: {e}", flush=True)
                return self.enviar(200, {"servidor": None})
        self.enviar(200, {"servidor": ("nuvem" if NUVEM else "local") if carregar() else None})

    def do_POST(self):
        if self.recusado(60) or self.sem_conta():
            return
        dados = self.corpo(8000)
        if dados is None:
            return
        try:
            pedido = json.loads(dados)
            texto, voz = " ".join(str(pedido["t"]).split()), pedido["voz"]
        except (ValueError, KeyError, TypeError):
            return self.erro(400, "O pedido veio fora do formato.")
        if voz not in VOZES or not 0 < len(texto) <= MAX_TEXTO:
            return self.erro(400, "Voz ou texto inválido.")
        if REMOTA:
            try:
                audio = _remota(json.dumps({"voz": voz, "t": texto}).encode())
                if audio[:4] != b"RIFF":
                    raise ValueError("resposta sem áudio")
            except (OSError, ValueError) as e:
                print(f"[voz] remota falhou: {e}", flush=True)
                return self.erro(503, "A voz não está disponível.")
            return self.enviar(200, audio, "audio/wav")
        if carregar() is None:
            return self.erro(503, "A voz não está disponível.")
        with _uso:
            if self._desistiu():
                return
            inicio = time.time()
            try:
                audio = gerar(texto, voz)
            except Exception as e:
                print(f"[voz] falhou: {type(e).__name__}: {e}", flush=True)
                return self.erro(500, "A voz falhou.")
        print(f"[voz] {len(texto)} letras em {time.time() - inicio:.2f} s", flush=True)
        self.enviar(200, audio, "audio/wav")

    def _desistiu(self) -> bool:
        """O navegador cancelou o pedido enquanto ele esperava a vez?"""
        try:
            if not select.select([self.connection], [], [], 0)[0]:
                return False
            return self.connection.recv(1, socket.MSG_PEEK) == b""
        except (OSError, ValueError):
            return False
