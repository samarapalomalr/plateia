import os
import sys
import time
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from nucleo import contas  # noqa: E402
from nucleo.banco import Banco  # noqa: E402

ANA = {"nome": "Ana", "email": "Ana@Ex.com ", "senha": "senha-forte-9"}


# com TESTE_PG definido, os mesmos testes rodam também no Postgres
@pytest.fixture(params=[":memory:"] + ([os.environ["TESTE_PG"]] if os.getenv("TESTE_PG") else []))
def db(request):
    b = Banco(request.param)
    for t in ("usuarios", "sessoes", "treinos", "tentativas"):
        b.executar(f"DELETE FROM {t}")
    return b


def treino(data, **k):
    return {"data": data, "cena": {"nome": "Roda"}, "nota": 7, **k}


def test_cria_entra_e_nao_guarda_a_senha(db):
    u = contas.criar(db, ANA, "1")
    guardada = db.um("SELECT senha FROM usuarios")["senha"]
    assert u["email"] == "ana@ex.com" and guardada.startswith("scrypt$") and "senha-forte" not in guardada
    assert contas.entrar(db, {"email": "ANA@ex.com", "senha": "senha-forte-9"}, "1")["id"] == u["id"]
    for ruim in ({"email": "ana@ex.com", "senha": "errada"}, {"email": "x@ex.com", "senha": "senha-forte-9"}, {"email": None, "senha": 3}):
        with pytest.raises(contas.ErroConta) as e:
            contas.entrar(db, ruim, "1")
        assert str(e.value) == "E-mail ou senha incorretos."


@pytest.mark.parametrize("mal", [{"nome": " "}, {"email": "sem-arroba"}, {"senha": "curta"}, {"senha": "a" * 201}, {"nome": 5}])
def test_recusa_cadastro_invalido(db, mal):
    with pytest.raises(contas.ErroConta):
        contas.criar(db, {**ANA, **mal}, "1")


def test_email_repetido(db):
    contas.criar(db, ANA, "1")
    with pytest.raises(contas.ErroConta) as e:
        contas.criar(db, {**ANA, "email": "ana@ex.com"}, "1")
    assert e.value.status == 409


def test_sessao_expira_e_sai(db):
    u = contas.criar(db, ANA, "1")
    t = contas.nova_sessao(db, u["id"])
    assert contas.da_sessao(db, t)["nome"] == "Ana" and db.um("SELECT token FROM sessoes")["token"] != t
    assert contas.da_sessao(db, "") is None and contas.da_sessao(db, "inventado") is None
    db.executar("UPDATE sessoes SET expira = ?", (time.time() - 1,))
    assert contas.da_sessao(db, t) is None
    t = contas.nova_sessao(db, u["id"]); contas.sair(db, t)
    assert contas.da_sessao(db, t) is None


def test_limite_de_tentativas(db):
    contas.criar(db, ANA, "1")
    for i in range(10):
        with pytest.raises(contas.ErroConta):
            contas.entrar(db, {"email": "ana@ex.com", "senha": "errada"}, str(i))
    with pytest.raises(contas.ErroConta) as e:
        contas.entrar(db, {"email": "ana@ex.com", "senha": "senha-forte-9"}, "99")
    assert e.value.status == 429


def test_treinos_sao_de_cada_pessoa_e_tem_limite(db, monkeypatch):
    monkeypatch.setattr(contas, "MAX_TREINOS", 3)
    a, b = contas.criar(db, ANA, "1")["id"], contas.criar(db, {**ANA, "email": "bia@ex.com"}, "1")["id"]
    for d in (5, 1, 4, 2, 3):
        contas.salvar_treino(db, a, treino(d, resumo="ação"))
    contas.salvar_treino(db, b, treino(9))
    assert [t["data"] for t in contas.treinos(db, a)] == [5, 4, 3] and [t["data"] for t in contas.treinos(db, b)] == [9]
    for ruim in (None, [], {"data": "x", "cena": {}}, {"data": 1}, treino(1, x="a" * 150_001)):
        with pytest.raises(contas.ErroConta):
            contas.salvar_treino(db, a, ruim)
    contas.apagar_treinos(db, a)
    assert contas.treinos(db, a) == [] and len(contas.treinos(db, b)) == 1


def test_apagar_conta_pede_senha_e_leva_tudo(db):
    u = contas.criar(db, ANA, "1")["id"]
    t = contas.nova_sessao(db, u); contas.salvar_treino(db, u, treino(1))
    with pytest.raises(contas.ErroConta):
        contas.apagar_conta(db, u, "errada")
    contas.apagar_conta(db, u, "senha-forte-9")
    assert contas.da_sessao(db, t) is None and not db.um("SELECT id FROM usuarios") and not db.um("SELECT id FROM treinos")
