import { useEffect, useState } from "react";
import { api, apagarHistorico, contas, guardar, lerHistorico } from "./api.js";
import Entrada from "./Entrada.jsx";
import Inicio from "./Inicio.jsx";
import Cena from "./Cena.jsx";
import Nota from "./Nota.jsx";

export default function App() {
  const [config, setConfig] = useState(null);
  const [conta, setConta] = useState(null); // { contas, visitantes, usuario, treinos }
  const [visita, setVisita] = useState(false);
  const [local, setLocal] = useState(lerHistorico);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [cena, setCena] = useState(null);
  const [final, setFinal] = useState(null);

  const carregar = () => { setErro(""); Promise.all([api.config(), contas.ver()]).then(([c, k]) => { setConfig(c); setConta(k); }, (e) => setErro(e.message)); };
  useEffect(() => {
    carregar();
    fetch("/api/voz").catch(() => {}); // acorda a voz enquanto a pessoa escolhe a cena
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [cena, final, visita, conta?.usuario?.email]);

  const usuario = conta?.usuario;
  const historico = usuario ? conta.treinos : local;
  const inicio = () => { setCena(null); setFinal(null); setAviso(""); };

  const entrar = async (k, nova) => {
    // conta nova leva os treinos feitos antes como visitante
    if (nova && local.length) {
      try { for (const r of [...local].reverse()) k = await contas.treino(r); apagarHistorico(); setLocal([]); }
      catch { setAviso("A conta foi criada, mas nem todos os treinos deste navegador foram levados para ela."); }
    }
    setConta(k); setVisita(false);
  };
  const terminar = async (r) => {
    setFinal({ ...r, novo: true }); setCena(null); setAviso("");
    const noNavegador = () => { guardar(r); setLocal(lerHistorico()); };
    if (!usuario) return noNavegador();
    try { setConta(await contas.treino(r)); }
    catch (e) { noNavegador(); setAviso(`${e.message} Este treino ficou guardado só neste navegador.`); }
  };
  const sair = async () => {
    if (cena && !confirm("Sair da conta? A conversa será perdida.")) return;
    try { setConta(await contas.sair()); inicio(); setVisita(false); } catch (e) { setAviso(e.message); }
  };
  const apagar = async () => {
    if (!usuario) { apagarHistorico(); setLocal([]); return; }
    try { setConta(await contas.apagarTreinos()); } catch (e) { setAviso(e.message); }
  };

  const pronto = config && conta;
  return <>
    <header className="topo">
      <button className="marca" onClick={() => { if (!cena || confirm("Sair da cena? A conversa será perdida.")) inicio(); }}>Plateia</button>
      {pronto && usuario && <p className="quem"><span>{usuario.nome}</span><button className="discreto" onClick={sair}>Sair</button></p>}
      {pronto && !usuario && conta.contas && visita && <p className="quem"><button className="discreto" onClick={() => { if (!cena || confirm("Sair da cena? A conversa será perdida.")) { inicio(); setVisita(false); } }}>Entrar ou criar conta</button></p>}
    </header>
    {aviso && <p className="recado" role="status">{aviso}</p>}
    {!pronto ? <main className="espera" role="status">{erro ? <><p>{erro}</p><button className="principal" onClick={carregar}>Tentar de novo</button></> : <p>Arrumando as cadeiras…</p>}</main>
      : conta.contas && !usuario && !visita ? <Entrada visitantes={conta.visitantes} aoEntrar={entrar} aoVisitar={() => setVisita(true)} />
      : final ? <Nota key={final.data} r={final} novo={final.novo} historico={historico} aoRepetir={() => { setFinal(null); setCena({ ...final.cena, chave: Date.now() }); }} aoVoltar={inicio} />
      : cena ? <Cena key={cena.chave} cena={cena} config={config} aoTerminar={terminar} aoSair={inicio} />
      : <Inicio config={config} historico={historico} usuario={usuario} aoComecar={(c) => setCena({ ...c, chave: Date.now() })} aoAbrir={setFinal} aoApagar={apagar}
          aoApagarConta={async (senha) => { setConta(await contas.apagarConta(senha)); setVisita(false); }} />}
  </>;
}
