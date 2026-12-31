import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";
import Planta, { CORES } from "./Planta.jsx";
import { podeCompartilhar, POR_PEDIDO, useTela } from "./tela.js";
import { podeFalar, useFala, useMicrofone } from "./voz.js";

const relogio = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Previa({ fluxo }) {
  return <video className="previa" muted autoPlay playsInline aria-label="Prévia da tela compartilhada" ref={(v) => { if (v && v.srcObject !== fluxo) v.srcObject = fluxo; }} />;
}

export default function Cena({ cena, config, aoTerminar, aoSair }) {
  const elenco = config.elenco[cena.idioma][cena.formato];
  const tcc = cena.formato === "tcc";
  const publico = tcc ? "A banca" : "O público";
  const [hist, setHist] = useState([]);
  const [fase, setFase] = useState(cena.comecaEu ? "vez" : "pensando"); // pensando, ouvindo, vez, transcrevendo, revisar, avaliando
  const [erro, setErro] = useState(null); // { msg, repetir }
  const [texto, setTexto] = useState("");
  const [escrever, setEscrever] = useState(false);
  const [semIa, setSemIa] = useState(!config.ia);
  const [silencio, setSilencio] = useState(true);
  const medida = useRef({ segundos: 0, pausas: 0 });
  const fim = useRef(null);
  const telas = useRef([]); // o que o público viu: { segundos, conteudo, dica, img }
  const leitura = useRef(null); // { quadros, pedido }
  const [aviso, setAviso] = useState("");
  const fala = useFala(cena.idioma);
  const minhas = hist.filter((h) => h.quem === -1).length;
  const longa = cena.longa && minhas === 0;
  const porVoz = podeFalar(config.ia);
  const pacote = (h, fixo = semIa) => ({ formato: cena.formato, idioma: cena.idioma, contexto: cena.contexto, material: cena.material, alvo: cena.alvo, historico: h, sem_ia: fixo,
    telas: telas.current.map(({ segundos, conteudo }) => ({ segundos, conteudo })) });

  const vezDeles = async (h, fixo) => {
    setErro(null); setFase("pensando");
    let falas;
    try { ({ falas } = await api.turno(pacote(h, fixo))); }
    catch (e) { setErro({ msg: e.message, repetir: () => vezDeles(h), seguir: () => { setSemIa(true); vezDeles(h, true); } }); return; }
    setHist([...h, ...falas.map((f) => ({ ...f, segundos: 0, pausas: 0 }))]);
    setFase("ouvindo");
    if (await fala.falar(falas, elenco)) setFase("vez");
  };
  const avaliar = async (h) => {
    fala.calar(); setErro(null); setFase("avaliando");
    try { aoTerminar({ ...(await api.nota(pacote(h))), hist: h, elenco: elenco.map((p) => p.nome), telas: telas.current, cena, data: Date.now() }); }
    catch (e) { setErro({ msg: e.message, repetir: () => avaliar(h) }); }
  };
  // a leitura dos slides começa junto com a transcrição, para não somar espera
  const lerTelas = () => {
    const quadros = tela.colher(tcc ? 2 * POR_PEDIDO : POR_PEDIDO); // a defesa é mais longa e costuma ter mais slides
    const partes = [];
    for (let i = 0; i < quadros.length; i += POR_PEDIDO) partes.push(i);
    const ler = (i) => api.telas(quadros.slice(i, i + POR_PEDIDO).map((q) => ({ segundos: q.segundos, jpeg: q.img.split(",")[1] })))
      .then((r) => r.telas.map((t) => ({ ...t, indice: t.indice + i })));
    const pedido = config.ia && quadros.length ? Promise.all(partes.map(ler)).then((r) => ({ telas: r.flat() })) : null;
    pedido?.catch(() => {});
    leitura.current = { quadros, pedido };
  };
  const dizer = async (t) => {
    const h = [...hist, { quem: -1, texto: t.trim(), segundos: Math.round(medida.current.segundos * 10) / 10, pausas: medida.current.pausas }];
    medida.current = { segundos: 0, pausas: 0 };
    setHist(h); setTexto(""); setEscrever(false);
    if (longa) {
      if (!leitura.current) lerTelas();
      const { quadros, pedido } = leitura.current;
      tela.parar();
      if (pedido) {
        setErro(null); setFase("olhando");
        try { telas.current = (await pedido).telas.map((x) => ({ ...x, img: quadros[x.indice]?.img })); }
        catch { setAviso("Não consegui ler os slides, então as perguntas e a nota vão considerar só a sua fala."); }
      }
    }
    if (h.filter((x) => x.quem === -1).length >= cena.total) avaliar(h); else vezDeles(h);
  };

  const receber = async (g) => {
    setErro(null);
    if (!g.segundos) { setFase("vez"); setErro({ msg: "Não ouvi a sua voz. Confira o microfone e tente de novo." }); return; }
    medida.current = { segundos: g.segundos, pausas: g.pausas };
    if (longa && !leitura.current) lerTelas();
    let t = g.texto;
    if (config.ia) {
      setFase("transcrevendo");
      try { t = (await api.transcrever(g.blob, cena.idioma)).texto; }
      catch (e) { setFase("vez"); setErro({ msg: e.message, repetir: () => receber(g) }); return; }
    }
    if (!t) { setFase("vez"); setErro({ msg: "Não entendi a sua fala. Grave de novo ou escreva." }); return; }
    // na apresentação, a pessoa confere o texto; na conversa, ele segue direto
    if (longa) { setTexto(t); setFase("revisar"); } else dizer(t);
  };
  const mic = useMicrofone({ idioma: cena.idioma, ditar: !config.ia, aoTerminar: receber, aoFalhar: (msg) => { setErro({ msg }); setEscrever(true); } });
  const tela = useTela({ aoFalhar: (msg) => setErro({ msg }) });
  const gravar = async () => { fala.calar(); if (longa) leitura.current = null; setErro(null); setFase("vez"); await mic.iniciar({ maximo: longa ? cena.alvo + 30 : 120, pararNoSilencio: silencio && !longa }); if (longa) tela.capturar(); };

  const iniciou = useRef(false);
  useEffect(() => { if (!iniciou.current) { iniciou.current = true; if (!cena.comecaEu) vezDeles([]); } }, []); // eslint-disable-line
  useEffect(() => { fim.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [hist.length]);

  // quem apresenta em outra janela vê o tempo no título da aba
  const tempoNaAba = mic.gravando && longa ? relogio(mic.segundos) : "";
  useEffect(() => {
    if (!tempoNaAba) return;
    const antes = document.title;
    document.title = `${tempoNaAba} de ${relogio(cena.alvo)} | Plateia`;
    return () => { document.title = antes; };
  }, [tempoNaAba, cena.alvo]);

  const minhaVez = fase === "vez" || fase === "ouvindo" || fase === "revisar";
  const estado = mic.gravando ? (longa ? "Sua apresentação está sendo gravada" : "Ouvindo você")
    : { pensando: tcc ? "A banca prepara a próxima pergunta…" : "Eles estão pensando…", olhando: `${publico} está olhando os seus slides…`, ouvindo: fala.quem !== null ? `${elenco[fala.quem].nome} está falando` : "Preparando a voz…", transcrevendo: "Transcrevendo a sua fala…",
      revisar: "Confira o texto antes de seguir", avaliando: tcc ? "A banca está deliberando…" : "Preparando a sua nota…",
      vez: longa ? `Você tem ${cena.alvo / 60} minutos` : !hist.length ? "Você começa. Diga o que quiser para abrir a conversa" : "Sua vez de falar" }[fase];

  return <main className="cena">
    <section className="sala">
      {longa && tela.fluxo && <Previa fluxo={tela.fluxo} />}
      <div className={longa && tela.fluxo ? "planta-menor" : ""}><Planta formato={cena.formato} elenco={elenco} falando={fala.quem} volume={mic.gravando ? Math.max(.05, mic.volume) : 0} grande /></div>
      <p className="estado" role="status">{erro && fase !== "vez" ? "A conversa parou aqui" : estado}</p>
      {mic.gravando && <p className="tempo">{relogio(mic.segundos)}{longa && <small> de {relogio(cena.alvo)}</small>}</p>}

      {aviso && <p className="aviso">{aviso}</p>}
      {erro && <div className="erro" role="alert"><p>{erro.msg}</p><div className="botoes">{erro.repetir && <button onClick={erro.repetir}>Tentar de novo</button>}
        {erro.seguir && <button onClick={erro.seguir}>Seguir com falas prontas</button>}</div></div>}

      {minhaVez && <div className="acoes">
        {porVoz && fase !== "revisar" && !escrever && (mic.gravando
          ? <button className="principal parar" onClick={mic.parar}>Terminei</button>
          : <button className="principal" onClick={gravar}>{longa ? tcc ? "Começar a defesa" : "Começar a apresentar" : fase === "ouvindo" ? "Interromper e falar" : "Falar"}</button>)}
        {(!porVoz || escrever || fase === "revisar") && <div className="campo">
          <label htmlFor="fala">{fase === "revisar" ? "O que você disse" : "Escreva a sua fala"}</label>
          <textarea id="fala" rows={longa ? 9 : 4} maxLength="20000" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="botoes"><button className="principal" disabled={!texto.trim()} onClick={() => { fala.calar(); dizer(texto); }}>Dizer</button>
            {porVoz && <button onClick={() => { setTexto(""); setEscrever(false); medida.current = { segundos: 0, pausas: 0 }; setFase("vez"); }}>{fase === "revisar" ? "Gravar de novo" : "Voltar ao microfone"}</button>}</div></div>}
        {longa && fase === "vez" && podeCompartilhar && <div className="compartilhar">
          <div className="botoes"><button onClick={tela.iniciar}>{tela.fluxo ? "Trocar de tela" : "Compartilhar tela"}</button>
            {tela.fluxo && <button className="discreto" onClick={tela.parar}>Parar de compartilhar</button>}</div>
          {!mic.gravando && <p className="aviso">{!tela.fluxo ? `Mostre seus slides ${tcc ? "à banca" : "ao público"}. Escolha só a janela ou a aba da apresentação.`
            : config.ia ? `${publico} vai ver esta tela. Uma imagem é guardada a cada troca de slide e enviada ao Google Gemini.` : `Sem a IA, ${publico.toLowerCase()} não consegue ler esta tela.`}</p>}
        </div>}
        {!mic.gravando && fase !== "revisar" && <div className="extras">
          {porVoz && !escrever && <button className="discreto" onClick={() => setEscrever(true)}>Escrever em vez de falar</button>}
          {porVoz && !longa && !escrever && <label className="marcar"><input type="checkbox" checked={silencio} onChange={(e) => setSilencio(e.target.checked)} /> Parar quando eu fizer silêncio</label>}
        </div>}
      </div>}
      {!mic.gravando && <div className="botoes rodape">
        {minhas > 0 && minhaVez && <button onClick={() => (!tcc || minhas > 1 || confirm("Encerrar antes das perguntas? A nota vai considerar só a apresentação.")) && avaliar(hist)}>Encerrar e ver a nota</button>}
        <button className="discreto" onClick={() => confirm("Sair da cena? A conversa será perdida.") && aoSair()}>Sair</button></div>}
    </section>

    <section className="falas"><div className="titulo"><h1>{cena.nome}</h1><p>{cena.contexto || "Conversa livre"}</p><p className="conta">{cena.longa && minhas === 0 ? `Depois da sua fala, vêm ${cena.total - 1} perguntas` : `Suas falas: ${minhas} de ${cena.total}`}</p></div>
      <ol>{hist.map((h, i) => <li key={i} className={h.quem === -1 ? "eu" : ""} style={h.quem === -1 ? undefined : { "--cor": CORES[h.quem] }} lang={cena.idioma}>
        <b>{h.quem === -1 ? "Você" : elenco[h.quem].nome}{h.quem !== -1 && elenco[h.quem].cargo && <small>{elenco[h.quem].cargo}</small>}</b><p>{h.texto}</p></li>)}</ol><div ref={fim} /></section>
  </main>;
}
