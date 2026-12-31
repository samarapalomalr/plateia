import { useState } from "react";
import { contas } from "./api.js";
import Planta from "./Planta.jsx";

export default function Entrada({ visitantes, aoEntrar, aoVisitar }) {
  const [nova, setNova] = useState(false);
  const [f, setF] = useState({ nome: "", email: "", senha: "" });
  const [ver, setVer] = useState(false);
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);
  const muda = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const enviar = async (e) => {
    e.preventDefault();
    setErro(""); setIndo(true);
    try { await aoEntrar(await (nova ? contas.criar(f) : contas.entrar(f)), nova); }
    catch (x) { setErro(x.message); setIndo(false); }
  };

  return <main className="entrada">
    <div className="abertura"><h1>Pegue uma cadeira e entre na conversa</h1>
      <p>Treine rodas de conversa, apresentações, seminários e a defesa do TCC por voz, em português, inglês ou espanhol, e receba uma nota.</p>
      <Planta formato="roda" elenco={[]} /></div>
    <section>
      <h2>{nova ? "Criar conta" : "Entrar"}</h2>
      <form onSubmit={enviar} key={nova ? "nova" : "entrar"}>
        {nova && <div className="campo"><label htmlFor="nome">Como quer ser chamada(o)?</label><input id="nome" required maxLength="60" autoComplete="given-name" value={f.nome} onChange={muda("nome")} /></div>}
        <div className="campo"><label htmlFor="email">E-mail</label><input id="email" type="email" required maxLength="200" autoComplete="email" value={f.email} onChange={muda("email")} /></div>
        <div className="campo"><label htmlFor="senha">Senha{nova && <small> (8 caracteres ou mais)</small>}</label>
          <input id="senha" type={ver ? "text" : "password"} required minLength={nova ? 8 : undefined} maxLength="200" autoComplete={nova ? "new-password" : "current-password"} value={f.senha} onChange={muda("senha")} />
          <label className="marcar"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar senha</label></div>
        {nova && <p className="aviso">Guarde bem a senha: ainda não há recuperação por e-mail.</p>}
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button className="principal" disabled={indo}>{nova ? "Criar conta" : "Entrar"}</button>
      </form>
      <button className="discreto" onClick={() => { setNova(!nova); setErro(""); }}>{nova ? "Já tenho conta" : "Criar uma conta"}</button>
      {visitantes && <p className="visita"><button className="discreto" onClick={aoVisitar}>Experimentar sem conta</button><span className="aviso">Os treinos ficam só neste navegador.</span></p>}
    </section>
  </main>;
}
