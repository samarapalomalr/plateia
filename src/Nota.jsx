import { useEffect, useRef } from "react";
import { CORES } from "./Planta.jsx";
import { useFala } from "./voz.js";

export const nota1 = (n) => n.toFixed(1).replace(".", ",");
const tempo = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")} s`);
const palavras = (t) => t.trim().split(/\s+/).length;

const RESULTADO = { aprovado: "Trabalho aprovado", correcoes: "Aprovado com correções", reprovado: "Trabalho não aprovado" };

/** Resultado da defesa: anúncio em voz alta, nota de cada membro e correções pedidas. */
function Banca({ r, novo }) {
  const fala = useFala(r.cena.idioma);
  const lida = useRef(false);
  const ler = () => fala.falar([{ quem: 0, texto: r.proclamacao }], r.banca);
  useEffect(() => { if (novo && !lida.current) { lida.current = true; ler(); } }, []); // eslint-disable-line
  return <section className="banca"><h2>O que a banca disse</h2>
    <blockquote className="anuncio" lang={r.cena.idioma}><p>{r.proclamacao}</p></blockquote>
    <button onClick={fala.quem === null ? ler : fala.calar}>{fala.quem === null ? "Ouvir o resultado" : "Parar"}</button>
    <ul>{r.banca.map((m, i) => <li key={m.nome} style={{ "--cor": CORES[i] }}><strong>{nota1(m.nota)}</strong><div><b>{m.nome}<small>{m.cargo}</small></b><p>{m.parecer}</p></div></li>)}</ul>
    {r.exigencias.length > 0 && <><h3>Correções pedidas</h3><ol>{r.exigencias.map((x) => <li key={x}>{x}</li>)}</ol></>}
    <p className="aviso">A nota final é a média dos três membros. Nesta simulação, 6 aprova e abaixo de 8 pede correções. A regra do seu curso pode ser outra.</p></section>;
}

export default function Nota({ r, novo, historico, aoRepetir, aoVoltar }) {
  const m = r.medidas, l = r.cena.idioma;
  const antes = historico.find((h) => h.data < r.data && h.nota !== null && h.cena.formato === r.cena.formato && h.cena.idioma === l);
  const dif = r.nota !== null && antes ? Math.round((r.nota - antes.nota) * 10) / 10 : null;
  const hes = Object.entries(m.hesitacoes).sort((a, b) => b[1] - a[1]);
  const total = r.hist.reduce((a, h) => a + palavras(h.texto), 0);

  return <main className="nota">
    <section className="placar">
      {r.nota !== null ? <p className="valor"><strong>{nota1(r.nota)}</strong><span>de 10</span></p> : <p className="valor sem"><strong>Sem nota</strong></p>}
      <div><h1>{r.resultado ? RESULTADO[r.resultado] : r.cena.nome}</h1><p>{r.resultado && `${r.cena.nome}: `}{r.cena.contexto || "Conversa livre"}, em {{ pt: "português", en: "inglês", es: "espanhol" }[l]}</p>
        {r.resumo && <p className="resumo">{r.resumo}</p>}
        {dif !== null && <p>{dif === 0 ? "Mesma nota do último treino deste tipo." : `${nota1(Math.abs(dif))} ${dif > 0 ? "acima" : "abaixo"} do último treino deste tipo.`}</p>}
        <p className="aviso">{r.nota !== null ? "Nota de treino, feita com IA. Ela pode errar." : "A IA estava desligada, então o conteúdo não foi avaliado. Abaixo estão as medidas da sua fala."}</p></div>
    </section>

    {r.banca?.length > 0 && <Banca r={r} novo={novo} />}

    <section><h2>Quem falou quanto</h2>
      <div className="fita" role="img" aria-label={`Você falou ${m.participacao}% das palavras`}>{r.hist.map((h, i) =>
        <i key={i} style={{ flexGrow: palavras(h.texto) / total, background: h.quem === -1 ? "#113a33" : CORES[h.quem] }} />)}</div>
      <p className="legenda"><span style={{ "--cor": "#113a33" }}>Você, {m.participacao}% das palavras</span>{r.elenco.map((n, i) => r.hist.some((h) => h.quem === i) && <span key={n} style={{ "--cor": CORES[i] }}>{n}</span>)}</p></section>

    {r.criterios.length > 0 && <section><h2>Como a nota foi formada</h2><dl className="criterios">{r.criterios.map((c) => <div key={c.id}><dt>{c.nome}</dt>
      <dd className="pontos" aria-label={`${String(c.pontos).replace(".", ",")} de 4`}>{[1, 2, 3, 4].map((n) => <i key={n} style={{ "--parte": `${100 * Math.min(1, Math.max(0, c.pontos - n + 1))}%` }} />)}</dd><dd>{c.porque}</dd></div>)}
      {m.fluencia !== null && <div><dt>Fluência</dt><dd className="numero">{nota1(m.fluencia)}</dd><dd>{m.motivos.length ? `Descontos por: ${m.motivos.join(", ")}.` : "Ritmo, pausas e hesitações dentro do esperado."} Medida sem IA, vale 15% da nota.</dd></div>}</dl></section>}

    {(r.fortes.length > 0 || r.melhorar.length > 0) && <section className="trechos">
      {r.fortes.length > 0 && <div><h2>O que funcionou</h2>{r.fortes.map((x, i) => <blockquote key={i}><p lang={l}>“{x.trecho}”</p><cite>{x.porque}</cite></blockquote>)}</div>}
      {r.melhorar.length > 0 && <div><h2>O que dá para dizer melhor</h2>{r.melhorar.map((x, i) => <blockquote key={i} className="melhor"><p lang={l}>“{x.trecho}”</p><p className="sugestao" lang={l}>{x.sugestao}</p><cite>{x.porque}</cite></blockquote>)}</div>}
    </section>}
    {r.correcoes.length > 0 && <section><h2>Correções de {l === "en" ? "inglês" : "espanhol"}</h2>{r.correcoes.map((x, i) => <blockquote key={i} className="melhor"><p lang={l}>“{x.trecho}”</p><p className="sugestao" lang={l}>{x.certo}</p><cite>{x.porque}</cite></blockquote>)}</section>}

    {r.telas?.length > 0 && <section><h2>Seus slides</h2><div className="slides">{r.telas.map((t, i) => <figure key={i}>
      {t.img && <img src={t.img} alt="" />}<figcaption><b>Aos {Math.floor(t.segundos / 60)}:{String(t.segundos % 60).padStart(2, "0")}</b> {t.conteudo}{t.dica && <span className="dica">{t.dica}</span>}</figcaption></figure>)}</div></section>}

    <section><h2>Sua fala em números</h2>{m.segundos > 0 ? <ul className="numeros">
      <li><b>{tempo(m.segundos)}</b> de fala{m.tempo_fala !== null && `, com ${tempo(m.tempo_fala)} de ${tempo(m.alvo)} na apresentação`}</li>
      {m.ritmo && <li><b>{m.ritmo}</b> palavras por minuto</li>}<li><b>{m.pausas}</b> {m.pausas === 1 ? "pausa" : "pausas"} de mais de 1,5 s</li>
      <li>{hes.length ? <>Hesitações: {hes.map(([k, n]) => `“${k}” (${n})`).join(", ")}</> : "Nenhuma hesitação da lista na transcrição"}</li></ul>
      : <p>Você escreveu as suas falas, então não há ritmo nem pausas para medir.</p>}</section>

    {r.proximo && <section className="proximo"><h2>Para o próximo treino</h2><p>{r.proximo}</p></section>}
    <details><summary>Ver a conversa inteira</summary><ol className="conversa">{r.hist.map((h, i) => <li key={i} lang={l}><b>{h.quem === -1 ? "Você" : r.elenco[h.quem]}:</b> {h.texto}</li>)}</ol></details>
    <div className="botoes"><button className="principal" onClick={aoRepetir}>Treinar de novo</button><button onClick={aoVoltar}>Escolher outra situação</button><button onClick={() => window.print()}>Salvar em PDF</button></div>
  </main>;
}
