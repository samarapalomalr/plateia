import { CORES } from "./Planta.jsx";

export const nota1 = (n) => n.toFixed(1).replace(".", ",");
const tempo = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, "0")} s`);
const palavras = (t) => t.trim().split(/\s+/).length;

export default function Nota({ r, historico, aoRepetir, aoVoltar }) {
  const m = r.medidas, l = r.cena.idioma;
  const antes = historico.find((h) => h.data < r.data && h.nota !== null && h.cena.formato === r.cena.formato && h.cena.idioma === l);
  const dif = r.nota !== null && antes ? Math.round((r.nota - antes.nota) * 10) / 10 : null;
  const hes = Object.entries(m.hesitacoes).sort((a, b) => b[1] - a[1]);
  const total = r.hist.reduce((a, h) => a + palavras(h.texto), 0);

  return <main className="nota">
    <section className="placar">
      {r.nota !== null ? <p className="valor"><strong>{nota1(r.nota)}</strong><span>de 10</span></p> : <p className="valor sem"><strong>Sem nota</strong></p>}
      <div><h1>{r.cena.nome}</h1><p>{r.cena.contexto || "Conversa livre"}, em {{ pt: "português", en: "inglês", es: "espanhol" }[l]}</p>
        {r.resumo && <p className="resumo">{r.resumo}</p>}
        {dif !== null && <p>{dif === 0 ? "Mesma nota do último treino deste tipo." : `${nota1(Math.abs(dif))} ${dif > 0 ? "acima" : "abaixo"} do último treino deste tipo.`}</p>}
        <p className="aviso">{r.nota !== null ? "Nota de treino, feita com IA. Ela pode errar." : "A IA estava desligada, então o conteúdo não foi avaliado. Abaixo estão as medidas da sua fala."}</p></div>
    </section>

    <section><h2>Quem falou quanto</h2>
      <div className="fita" role="img" aria-label={`Você falou ${m.participacao}% das palavras`}>{r.hist.map((h, i) =>
        <i key={i} style={{ flexGrow: palavras(h.texto) / total, background: h.quem === -1 ? "#113a33" : CORES[h.quem] }} />)}</div>
      <p className="legenda"><span style={{ "--cor": "#113a33" }}>Você, {m.participacao}% das palavras</span>{r.elenco.map((n, i) => r.hist.some((h) => h.quem === i) && <span key={n} style={{ "--cor": CORES[i] }}>{n}</span>)}</p></section>

    {r.criterios.length > 0 && <section><h2>Como a nota foi formada</h2><dl className="criterios">{r.criterios.map((c) => <div key={c.id}><dt>{c.nome}</dt>
      <dd className="pontos" aria-label={`${c.pontos} de 4`}>{[1, 2, 3, 4].map((n) => <i key={n} className={n <= c.pontos ? "cheio" : ""} />)}</dd><dd>{c.porque}</dd></div>)}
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
