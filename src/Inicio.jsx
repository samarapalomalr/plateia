import { useState } from "react";
import Planta from "./Planta.jsx";
import { nota1 } from "./Nota.jsx";

const DESCRICOES = {
  roda: "Três pessoas conversam entre si e com você. Treine entrar no assunto, ouvir e se posicionar.",
  apresentacao: "Você fala com tempo marcado, pode compartilhar seus slides e depois responde às perguntas do público.",
  seminario: "Apresentação acadêmica, com ou sem slides. Professora, colega e avaliador fazem perguntas.",
  tcc: "Apresente o seu TCC a uma banca, responda às perguntas e ouça o resultado, com a nota de cada membro e a nota final de 0 a 10.",
  debate: "Você defende um lado. Alguém defende o outro, e uma mediadora organiza.",
  dupla: "Uma conversa a dois: conhecer alguém, combinar algo ou tratar de um assunto difícil.",
  livre: "Puxe qualquer conversa. As outras pessoas descobrem a situação pelo que você diz.",
};
const IDIOMAS = [["pt", "Português"], ["en", "Inglês"], ["es", "Espanhol"]];

function Opcoes({ titulo, nome, valor, lista, mudar }) {
  return <fieldset className="opcoes"><legend>{titulo}</legend><div>{lista.map(([v, r]) =>
    <label key={v}><input type="radio" name={nome} checked={valor === v} onChange={() => mudar(v)} /><span>{r}</span></label>)}</div></fieldset>;
}

function ApagarConta({ usuario, apagar }) {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const enviar = async (e) => {
    e.preventDefault(); setErro("");
    if (!confirm("Apagar a conta e todos os treinos? Isso não pode ser desfeito.")) return;
    try { await apagar(senha); } catch (x) { setErro(x.message); }
  };
  return <details className="conta"><summary>Apagar minha conta</summary><form onSubmit={enviar}><p>A conta {usuario.email} e todos os treinos serão apagados de vez.</p>
    <div className="campo"><label htmlFor="senha-apagar">Confirme a senha</label><input id="senha-apagar" type="password" required autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
    {erro && <p className="erro" role="alert">{erro}</p>}<button>Apagar conta</button></form></details>;
}

export default function Inicio({ config, historico, usuario, aoApagarConta, aoComecar, aoAbrir, aoApagar }) {
  const [formato, setFormato] = useState("roda");
  const [idioma, setIdioma] = useState("pt");
  const [contexto, setContexto] = useState(config.formatos[0].contextos[0]);
  const [proprio, setProprio] = useState(false);
  const [quem, setQuem] = useState("eles");
  const [turnos, setTurnos] = useState(5);
  const [minutos, setMinutos] = useState(3);
  const [material, setMaterial] = useState("");
  const [defesa, setDefesa] = useState(10);
  const [perguntas, setPerguntas] = useState(3);
  const f = config.formatos.find((x) => x.id === formato);
  const tcc = formato === "tcc";

  const escolher = (x) => { setFormato(x.id); setProprio(false); setContexto(x.contextos[0] || ""); };
  const comecar = (e) => {
    e.preventDefault();
    aoComecar({ formato, idioma, contexto: contexto.trim(), longa: f.longa, nome: f.nome, comecaEu: f.longa || formato === "livre" || quem === "eu",
      total: tcc ? perguntas + 1 : f.longa ? 4 : turnos, alvo: tcc ? defesa * 60 : f.longa ? minutos * 60 : 0, ...(tcc && { material: material.trim() }) });
  };

  return <main className="inicio">
    <div className="abertura"><h1>Pegue uma cadeira e entre na conversa</h1>
      <p>Escolha uma situação, fale com os participantes e receba uma nota com trechos do que você disse.</p></div>
    <form onSubmit={comecar}>
      <fieldset className="formatos"><legend>O que você quer treinar?</legend><div>{config.formatos.map((x) =>
        <label key={x.id}><input type="radio" name="formato" checked={formato === x.id} onChange={() => escolher(x)} />
          <span><Planta formato={x.id} elenco={[]} /><b>{x.nome}</b></span></label>)}</div>
        <p className="descricao" aria-live="polite">{DESCRICOES[formato]}</p></fieldset>

      {f.contextos.length > 0 && <fieldset className="contextos"><legend>{formato === "debate" ? "Qual é o tema?" : "Qual é a situação?"}</legend>
        {f.contextos.map((c) => <label key={c}><input type="radio" name="contexto" checked={!proprio && contexto === c} onChange={() => { setProprio(false); setContexto(c); }} />{c}</label>)}
        <label><input type="radio" name="contexto" checked={proprio} onChange={() => { setProprio(true); setContexto(""); }} />Quero escrever a minha</label></fieldset>}
      {(proprio || formato === "livre") && <div className="campo"><label htmlFor="ctx">{formato === "livre" ? "Quer adiantar a situação? (opcional)" : "Descreva a situação ou o tema"}</label>
        <textarea id="ctx" rows="3" maxLength="600" required={proprio} value={contexto} onChange={(e) => setContexto(e.target.value)}
          placeholder={formato === "livre" ? "Ex.: encontrei dois amigos de infância na rodoviária. Ou deixe em branco e só comece a falar." : "Ex.: reunião de condomínio sobre a reforma da piscina"} /></div>}

      {tcc && <><div className="campo"><label htmlFor="titulo">Título do seu TCC</label>
        <input id="titulo" required maxLength="300" value={contexto} onChange={(e) => setContexto(e.target.value)} placeholder="Ex.: Detecção de fissuras em prédios históricos com redes neurais" /></div>
        <div className="campo"><label htmlFor="resumo">Resumo do trabalho (opcional)</label>
          <textarea id="resumo" rows="5" maxLength="3000" value={material} onChange={(e) => setMaterial(e.target.value)} placeholder="Cole o resumo da monografia. Com ele, a banca faz perguntas mais específicas." /></div></>}

      <div className="linha">
        <Opcoes titulo="Idioma da conversa" nome="idioma" valor={idioma} lista={IDIOMAS} mudar={setIdioma} />
        {tcc ? <><Opcoes titulo="Tempo da apresentação" nome="defesa" valor={defesa} lista={[[5, "5 min"], [10, "10 min"], [15, "15 min"], [20, "20 min"]]} mudar={setDefesa} />
            <Opcoes titulo="Perguntas da banca" nome="perguntas" valor={perguntas} lista={[[3, "3"], [6, "6"]]} mudar={setPerguntas} /></>
          : f.longa ? <Opcoes titulo="Tempo da sua fala" nome="minutos" valor={minutos} lista={[[2, "2 min"], [3, "3 min"], [5, "5 min"]]} mudar={setMinutos} />
          : <Opcoes titulo="Quantas vezes você fala" nome="turnos" valor={turnos} lista={[[3, "3"], [5, "5"], [8, "8"]]} mudar={setTurnos} />}
        {!f.longa && formato !== "livre" && <Opcoes titulo="Quem começa?" nome="quem" valor={quem} lista={[["eles", "Os outros"], ["eu", "Eu"]]} mudar={setQuem} />}
      </div>

      <p className="aviso">{config.ia ? "Sua fala é enviada ao Google Gemini para ser transcrita e avaliada. No plano gratuito, o Google pode usar esse conteúdo para melhorar seus produtos. Evite dados pessoais."
        : "A IA está desligada: os participantes usam falas prontas e o relatório traz só ritmo, pausas e hesitações, sem nota. O ditado usa o serviço de voz do navegador."}</p>
      <button className="principal">Entrar na sala</button>
    </form>

    {historico.length > 0 && <section className="historico"><h2>{usuario ? "Seus treinos" : "Seus treinos neste navegador"}</h2><ul>{historico.map((h) =>
      <li key={h.data}><button onClick={() => aoAbrir(h)}><b>{h.nota === null ? "sem nota" : nota1(h.nota)}</b><span>{h.cena.nome}<small>{h.cena.contexto || "Conversa livre"}</small></span>
        <time>{new Date(h.data).toLocaleDateString("pt-BR")}</time></button></li>)}</ul>
      <button className="discreto" onClick={() => confirm(usuario ? "Apagar todos os treinos da sua conta?" : "Apagar todos os treinos deste navegador?") && aoApagar()}>Apagar treinos</button></section>}
    {usuario && <ApagarConta usuario={usuario} apagar={aoApagarConta} />}
  </main>;
}
