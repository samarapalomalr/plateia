"""Contas, sessões e treinos salvos. Senha com scrypt; da sessão, o banco guarda só o hash do token."""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time

DIAS = 30
N, R, P = 2 ** 14, 8, 1
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MAX_TREINOS, MAX_DADOS = 50, 80_000  # cabem todos em uma resposta da Vercel (4,5 MB)


class ErroConta(Exception):
    def __init__(self, msg: str, status: int = 400):
        super().__init__(msg)
        self.status = status


def visitantes() -> bool:
    """VISITANTES=0 obriga a ter conta para usar a IA e a voz."""
    return os.getenv("VISITANTES", "1").strip() != "0"


def _hash(senha: str) -> str:
    sal = secrets.token_bytes(16)
    d = hashlib.scrypt(senha.encode(), salt=sal, n=N, r=R, p=P, dklen=32)
    return f"scrypt${N}${R}${P}${base64.b64encode(sal).decode()}${base64.b64encode(d).decode()}"


def _confere(senha: str, guardada: str) -> bool:
    _, n, r, p, sal, d = guardada.split("$")
    return hmac.compare_digest(hashlib.scrypt(senha.encode(), salt=base64.b64decode(sal), n=int(n), r=int(r), p=int(p), dklen=32), base64.b64decode(d))


_FALSA = _hash(secrets.token_hex(8))


def _token(t: str) -> str:
    return hashlib.sha256(t.encode()).hexdigest()


def _texto(d: dict, campo: str) -> str:
    v = d.get(campo)
    return v if isinstance(v, str) else ""


def _limitar(db, chave: str, maximo: int, janela: int):
    agora = time.time()
    db.executar("DELETE FROM tentativas WHERE quando < ?", (agora - 86400,))
    if db.um("SELECT COUNT(*) AS n FROM tentativas WHERE chave = ? AND quando > ?", (chave, agora - janela))["n"] >= maximo:
        raise ErroConta("Muitas tentativas. Espere alguns minutos e tente de novo.", 429)
    db.executar("INSERT INTO tentativas (chave, quando) VALUES (?, ?)", (chave, agora))


def criar(db, d: dict, ip: str) -> dict:
    nome, email, senha = " ".join(_texto(d, "nome").split()), _texto(d, "email").strip().lower(), _texto(d, "senha")
    if not 1 <= len(nome) <= 60:
        raise ErroConta("Diga como quer ser chamada, com até 60 letras.")
    if not EMAIL.match(email) or len(email) > 200:
        raise ErroConta("Digite um e-mail válido.")
    if not 8 <= len(senha) <= 200:
        raise ErroConta("A senha precisa ter pelo menos 8 caracteres.")
    _limitar(db, f"criar:{ip}", 5, 3600)
    novo = db.um("INSERT INTO usuarios (email, nome, senha, criado) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING RETURNING id, email, nome",
                 (email, nome, _hash(senha), time.time()))
    if not novo:
        raise ErroConta("Já existe uma conta com esse e-mail. Use “Entrar”.", 409)
    return novo


def entrar(db, d: dict, ip: str) -> dict:
    email, senha = _texto(d, "email").strip().lower()[:200], _texto(d, "senha")[:200]
    _limitar(db, f"entrar:{ip}", 20, 600)
    _limitar(db, f"entrar:{email}", 10, 600)
    u = db.um("SELECT id, email, nome, senha FROM usuarios WHERE email = ?", (email,))
    # mesma resposta e mesmo tempo para e-mail inexistente e senha errada
    if not _confere(senha, u["senha"] if u else _FALSA) or not u:
        raise ErroConta("E-mail ou senha incorretos.", 401)
    db.executar("DELETE FROM tentativas WHERE chave = ?", (f"entrar:{email}",))
    return {k: u[k] for k in ("id", "email", "nome")}


def nova_sessao(db, usuario: int) -> str:
    t, agora = secrets.token_urlsafe(32), time.time()
    db.executar("DELETE FROM sessoes WHERE expira < ?", (agora,))
    db.executar("INSERT INTO sessoes (token, usuario, expira) VALUES (?, ?, ?)", (_token(t), usuario, agora + DIAS * 86400))
    return t


def da_sessao(db, token: str) -> dict | None:
    if not token:
        return None
    return db.um("SELECT u.id, u.email, u.nome FROM sessoes s JOIN usuarios u ON u.id = s.usuario WHERE s.token = ? AND s.expira > ?", (_token(token), time.time()))


def sair(db, token: str):
    db.executar("DELETE FROM sessoes WHERE token = ?", (_token(token),))


def salvar_treino(db, usuario: int, treino) -> None:
    if not isinstance(treino, dict) or not isinstance(treino.get("data"), (int, float)) or not isinstance(treino.get("cena"), dict):
        raise ErroConta("O treino veio incompleto.")
    dados = json.dumps(treino, ensure_ascii=False)
    if len(dados) > MAX_DADOS:
        raise ErroConta("O treino ficou grande demais para salvar.", 413)
    db.executar("INSERT INTO treinos (usuario, quando, dados) VALUES (?, ?, ?)", (usuario, treino["data"], dados))
    db.executar("DELETE FROM treinos WHERE usuario = ? AND id NOT IN (SELECT id FROM treinos WHERE usuario = ? ORDER BY quando DESC LIMIT ?)", (usuario, usuario, MAX_TREINOS))


def treinos(db, usuario: int) -> list[dict]:
    return [json.loads(t["dados"]) for t in db.executar("SELECT dados FROM treinos WHERE usuario = ? ORDER BY quando DESC", (usuario,))]


def apagar_treinos(db, usuario: int):
    db.executar("DELETE FROM treinos WHERE usuario = ?", (usuario,))


def apagar_conta(db, usuario: int, senha: str):
    _limitar(db, f"apagar:{usuario}", 10, 600)
    if not _confere(senha, db.um("SELECT senha FROM usuarios WHERE id = ?", (usuario,))["senha"]):
        raise ErroConta("Senha incorreta. A conta não foi apagada.", 403)
    for tabela in ("treinos", "sessoes"):
        db.executar(f"DELETE FROM {tabela} WHERE usuario = ?", (usuario,))
    db.executar("DELETE FROM usuarios WHERE id = ?", (usuario,))
