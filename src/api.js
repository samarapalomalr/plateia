async function pedir(url, opcoes) {
  let r;
  try { r = await fetch(url, opcoes); }
  catch { throw new Error("Sem conexão com o servidor. Confira a internet e tente de novo."); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.erro || "Algo deu errado. Tente de novo."), { status: r.status });
  return d;
}
const enviar = (acao, corpo) => pedir(`/api/ia?acao=${acao}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });

export const api = {
  config: () => pedir("/api/ia"),
  turno: (c) => enviar("turno", c),
  nota: (c) => enviar("nota", c),
  telas: (quadros) => enviar("telas", { quadros }),
  transcrever: (blob, idioma) => pedir(`/api/ia?acao=transcrever&idioma=${idioma}`, { method: "POST", headers: { "Content-Type": blob.type.split(";")[0] }, body: blob }),
};

const conta = (acao, corpo = {}) => pedir(`/api/conta?acao=${acao}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
export const contas = {
  ver: () => pedir("/api/conta"),
  criar: (d) => conta("criar", d),
  entrar: (d) => conta("entrar", d),
  sair: () => conta("sair"),
  treino: (r) => conta("treino", { treino: semImagens(r) }),
  apagarTreinos: () => conta("apagar-treinos"),
  apagarConta: (senha) => conta("apagar-conta", { senha }),
};

// as imagens da tela não ficam guardadas, só a descrição
const semImagens = (r) => (r.telas ? { ...r, telas: r.telas.map(({ img, ...t }) => t) } : r);

const CHAVE = "plateia-historico";
export function lerHistorico() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch { return []; }
}
export function guardar(r) {
  try { localStorage.setItem(CHAVE, JSON.stringify([semImagens(r), ...lerHistorico()].slice(0, 15))); } catch { /* sem armazenamento: o relatório continua na tela */ }
}
export function apagarHistorico() {
  try { localStorage.removeItem(CHAVE); } catch { /* nada a apagar */ }
}
