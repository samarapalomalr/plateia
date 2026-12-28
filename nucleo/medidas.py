"""O que dá para medir sem IA: ritmo, hesitações, pausas, tempo e participação."""
import re
import unicodedata

# Só marcadores que raramente têm outro uso: "tipo", "like" e "pues" gerariam falso alarme.
HESITACOES = {
    "pt": {"né": r"\bné\b", "hum": r"\b(?:hum+|hã+|ãh+|ahn+|hmm+|éé+)\b", "tipo assim": r"\btipo assim\b", "aí": r"\baí\b", "sabe?": r"\bsabe\?"},
    "en": {"um / uh": r"\b(?:u+m+|u+h+|e+r+m*|hmm+)\b", "you know": r"\byou know\b(?=,|\.|\?| what)", "like": r", like,", "I mean": r"\bi mean\b"},
    "es": {"eh": r"\b(?:e+h+|em+|mmm+)\b", "o sea": r"\bo sea\b", "digamos": r"\bdigamos\b", "este…": r"\beste(?:\.{3}|…|,)"},
}
RITMO = {"pt": (100, 180), "en": (95, 180), "es": (100, 200)}


def normalizar(s: str) -> str:
    s = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def citacao_existe(trecho: str, dito: str) -> bool:
    t = normalizar(trecho)
    return len(t) >= 8 and f" {t} " in f" {normalizar(dito)} "


def palavras(s: str) -> int:
    return len(re.findall(r"\w+", s))


def medir(historico: list[dict], idioma: str, alvo_seg: int = 0) -> dict:
    """historico: falas {quem, texto, segundos, pausas}; quem = -1 é a pessoa que treina."""
    minhas = [f for f in historico if f["quem"] == -1]
    faladas = [f for f in minhas if f["segundos"] >= 1]
    n, seg = sum(palavras(f["texto"]) for f in faladas), sum(f["segundos"] for f in faladas)
    texto = " \n ".join(f["texto"].lower() for f in faladas)
    hes = {k: c for k, p in HESITACOES[idioma].items() if (c := len(re.findall(p, texto)))}
    total = sum(palavras(f["texto"]) for f in historico) or 1
    m = {"palavras": sum(palavras(f["texto"]) for f in minhas), "segundos": round(seg), "ritmo": round(n / seg * 60) if seg >= 8 else None,
         "hesitacoes": hes, "pausas": sum(f["pausas"] for f in faladas),
         "participacao": round(100 * sum(palavras(f["texto"]) for f in minhas) / total),
         "alvo": alvo_seg, "tempo_fala": round(faladas[0]["segundos"]) if alvo_seg and faladas and faladas[0] is minhas[0] else None}
    m["fluencia"], m["motivos"] = _fluencia(m, n, idioma)
    return m


def _fluencia(m: dict, n: int, idioma: str) -> tuple[float | None, list[str]]:
    """De 0 a 10, com descontos pequenos e explicados. Só existe se houve fala gravada suficiente."""
    if m["ritmo"] is None or n < 20:
        return None, []
    nota, motivos = 10.0, []
    lo, hi = RITMO[idioma]
    fora = lo - m["ritmo"] if m["ritmo"] < lo else m["ritmo"] - hi
    if fora > 0:
        nota -= min(3, fora / 12)
        motivos.append("ritmo lento" if m["ritmo"] < lo else "ritmo acelerado")
    excesso = 100 * sum(m["hesitacoes"].values()) / n - 3
    if excesso > 0:
        nota -= min(3, excesso * .6)
        motivos.append("muitas hesitações")
    if (p := m["pausas"] / max(1, m["segundos"] / 60)) > 4:
        nota -= min(2, (p - 4) * .5)
        motivos.append("muitas pausas longas")
    if m["alvo"] and m["tempo_fala"] is not None and m["tempo_fala"] < m["alvo"] * .6:
        nota -= 2
        motivos.append("usou pouco do tempo combinado")
    return round(max(0, nota), 1), motivos
