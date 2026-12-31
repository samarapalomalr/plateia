"""Cliente mínimo do Gemini (REST, só biblioteca padrão), com troca de modelo quando um falha."""
import base64
import json
import os
import time
import urllib.error
import urllib.request

URL = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"
# Os Flash-Lite respondem mais rápido e têm cota gratuita diária maior que a dos Flash.
MODELOS = "gemini-3.5-flash-lite,gemini-3.1-flash-lite"


class IAIndisponivel(Exception):
    pass


def _post(url: str, corpo: dict, chave: str) -> tuple[int, bytes]:
    dados = json.dumps(corpo).encode()
    espera = 100 if len(dados) > 1_500_000 else 55  # uma defesa de 20 minutos demora mais para transcrever
    req = urllib.request.Request(url, data=dados, headers={"Content-Type": "application/json", "x-goog-api-key": chave})
    try:
        with urllib.request.urlopen(req, timeout=espera) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""


class Gemini:
    def __init__(self, chave: str, modelos: str = "", post=_post):
        self.chave, self.post = chave, post
        self.modelos = [m.strip() for m in (modelos or MODELOS).split(",") if m.strip()]

    def json(self, partes: list[dict] | str, sistema: str, esquema: dict, nivel: str = "low", temperatura: float = .7) -> dict:
        if isinstance(partes, str):
            partes = [{"text": partes}]
        config = {"responseMimeType": "application/json", "responseJsonSchema": esquema, "temperature": temperatura}
        motivo = ""
        for modelo in self.modelos:
            corpo = {"systemInstruction": {"parts": [{"text": sistema}]}, "contents": [{"role": "user", "parts": partes}],
                     "generationConfig": {**config, "thinkingConfig": {"thinkingLevel": nivel}}}
            inicio = time.time()
            try:
                status, resposta = self.post(URL.format(modelo), corpo, self.chave)
                if status == 400:  # modelo sem nível de raciocínio
                    status, resposta = self.post(URL.format(modelo), {**corpo, "generationConfig": config}, self.chave)
            except OSError as e:
                motivo = f"{modelo}: {type(e).__name__}"
                continue
            if status == 200:
                try:
                    partes_r = json.loads(resposta)["candidates"][0]["content"]["parts"]
                    dado = json.loads("".join(p.get("text", "") for p in partes_r if not p.get("thought")))
                    if isinstance(dado, dict):
                        print(f"[gemini] {modelo}: {time.time() - inicio:.1f} s", flush=True)
                        return dado
                except (KeyError, IndexError, ValueError, TypeError):
                    pass
                motivo = f"{modelo}: resposta fora do formato"
                continue
            motivo = f"{modelo}: HTTP {status}"
            if status in (401, 403):
                break
        print(f"[gemini] falhou: {motivo}", flush=True)
        raise IAIndisponivel(motivo)

    def transcrever(self, audio: bytes, mime: str, idioma: str) -> str:
        sistema = (f"Transcreva fielmente a fala, em {idioma}. Não corrija erros, não resuma, não complete ideias e não responda ao conteúdo. "
                   "Mantenha repetições e hesitações (como né, hum, um, uh, eh). Use pontuação normal. Se não houver fala, devolva texto vazio.")
        d = self.json([{"inlineData": {"mimeType": mime, "data": base64.b64encode(audio).decode()}}, {"text": "Transcreva o áudio."}], sistema,
                      {"type": "object", "properties": {"texto": {"type": "string"}}, "required": ["texto"]}, "minimal", 0)
        return str(d.get("texto") or "").strip()


def do_ambiente() -> Gemini | None:
    chave = os.getenv("GEMINI_API_KEY", "").strip()
    return Gemini(chave, os.getenv("GEMINI_MODELOS", "")) if chave else None
