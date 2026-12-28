"""Banco de dados: SQLite no computador e Postgres (por exemplo, Neon) na Vercel, com o mesmo SQL."""
import os
import sqlite3
import threading
from pathlib import Path

PADRAO = Path(__file__).resolve().parents[1] / "dados" / "plateia.db"

TABELAS = """
CREATE TABLE IF NOT EXISTS usuarios (id {pk}, email TEXT UNIQUE NOT NULL, nome TEXT NOT NULL, senha TEXT NOT NULL, criado {real} NOT NULL);
CREATE TABLE IF NOT EXISTS sessoes (token TEXT PRIMARY KEY, usuario INTEGER NOT NULL, expira {real} NOT NULL);
CREATE TABLE IF NOT EXISTS treinos (id {pk}, usuario INTEGER NOT NULL, quando {real} NOT NULL, dados TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tentativas (chave TEXT NOT NULL, quando {real} NOT NULL);
CREATE INDEX IF NOT EXISTS ix_treinos ON treinos (usuario, quando);
CREATE INDEX IF NOT EXISTS ix_tentativas ON tentativas (chave, quando)
"""


class Banco:
    """Uma conexão por processo, usada por um pedido de cada vez."""

    def __init__(self, url: str = ""):
        self.pg = url.startswith(("postgres://", "postgresql://"))
        self.url, self.trava, self.conexao = url or str(PADRAO), threading.RLock(), None
        pk, real = ("SERIAL PRIMARY KEY", "DOUBLE PRECISION") if self.pg else ("INTEGER PRIMARY KEY AUTOINCREMENT", "REAL")
        for comando in TABELAS.format(pk=pk, real=real).split(";"):
            self.executar(comando)

    def _conectar(self):
        if self.pg:
            import psycopg
            from psycopg.rows import dict_row

            # sem comandos preparados: funciona também com o pooler do Neon
            return psycopg.connect(self.url, row_factory=dict_row, autocommit=True, connect_timeout=15, prepare_threshold=None)
        if self.url != ":memory:":
            Path(self.url).parent.mkdir(parents=True, exist_ok=True)
        c = sqlite3.connect(self.url, check_same_thread=False, isolation_level=None, timeout=10)
        c.row_factory = sqlite3.Row
        return c

    def executar(self, sql: str, valores=()) -> list[dict]:
        with self.trava:
            for tentativa in (1, 2):
                if self.conexao is None:
                    self.conexao = self._conectar()
                try:
                    cur = self.conexao.cursor()
                    cur.execute(sql.replace("?", "%s") if self.pg else sql, tuple(valores))
                    return [dict(r) for r in cur.fetchall()] if cur.description else []
                except Exception as e:
                    # o Postgres gratuito dorme e derruba a conexão: abre outra e repete uma vez
                    if not self.pg or tentativa == 2 or type(e).__name__ not in ("OperationalError", "InterfaceError", "AdminShutdown", "IdleSessionTimeout"):
                        raise
                    self.conexao = None

    def um(self, sql: str, valores=()) -> dict | None:
        linhas = self.executar(sql, valores)
        return linhas[0] if linhas else None


_banco, _abrindo = None, threading.Lock()


def disponivel() -> bool:
    """Na hospedagem gratuita não há disco permanente: sem DATABASE_URL, o site funciona sem contas."""
    return bool(os.getenv("DATABASE_URL", "").strip()) or not (os.getenv("VERCEL") or os.getenv("RENDER"))


def banco() -> Banco:
    global _banco
    with _abrindo:
        if _banco is None:
            _banco = Banco(os.getenv("DATABASE_URL", "").strip())
        return _banco
