import { useCallback, useEffect, useRef, useState } from "react";
import { tique } from "./tique.js";

const BCP = { pt: "pt-BR", en: "en-US", es: "es-ES" };

// ---------------------------------------------------------------- participantes
/** Divide em frases, para a primeira tocar enquanto as outras são geradas. */
export function pedacos(texto) {
  const saida = [];
  for (const p of texto.replace(/\s+/g, " ").trim().split(/(?<=[.!?…]["”’)]?)\s+(?=["“¿¡\p{Lu}\d])/u)) {
    if (saida.length && /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Dra|Sr|Sra|Prof|Profa|vs)\.$/.test(saida.at(-1))) saida[saida.length - 1] += " " + p;
    else if (p) saida.push(p);
  }
  const palavras = (s) => s.trim().split(" ").length;
  if (saida[0] && palavras(saida[0]) > 12) {
    const corte = [...saida[0].matchAll(/[,;:]\s/g)].map((m) => m.index + 1).find((i) => palavras(saida[0].slice(0, i)) >= 4 && palavras(saida[0].slice(i)) >= 3);
    if (corte) saida.splice(0, 1, saida[0].slice(0, corte), saida[0].slice(corte).trim());
  }
  return saida.filter((p) => /[\p{L}\p{N}]/u.test(p));
}

export function useFala(idioma) {
  const vez = useRef(0);
  const tocador = useRef(null);
  const soltar = useRef(null);
  const [quem, setQuem] = useState(null); // participante falando agora
  if (!tocador.current && typeof Audio !== "undefined") tocador.current = new Audio();

  const calar = useCallback(() => {
    vez.current++;
    tocador.current.pause();
    soltar.current?.();
    if (window.speechSynthesis) speechSynthesis.cancel();
    setQuem(null);
  }, []);

  const buscar = (t, voz) => fetch("/api/voz", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t, voz }), signal: AbortSignal.timeout(40000) })
    .then((r) => { if (!r.ok) throw new Error("voz"); return r.blob(); }).then((b) => URL.createObjectURL(b));

  const tocar = (url) => new Promise((ok, falha) => {
    const a = tocador.current;
    soltar.current = ok;
    a.onended = ok; a.onerror = falha; a.src = url;
    a.play().catch(falha);
  });
  const pelaVozDoNavegador = (texto) => new Promise((ok) => {
    if (!window.speechSynthesis) return ok();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = BCP[idioma];
    u.voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(idioma)) || null;
    soltar.current = ok; u.onend = u.onerror = ok;
    speechSynthesis.speak(u);
  });

  /** Lê as falas em ordem. Devolve true se chegou ao fim sem ser interrompida. */
  const falar = useCallback(async (falas, elenco) => {
    calar();
    const minha = vez.current;
    const lista = falas.flatMap((f) => pedacos(f.texto).map((t) => ({ quem: f.quem, t, voz: elenco[f.quem].voz })));
    let proximo = lista.length ? buscar(lista[0].t, lista[0].voz) : null;
    for (let i = 0; i < lista.length; i++) {
      proximo.catch(() => {});
      let url = null;
      try { url = await proximo; } catch { /* usa a voz do navegador nesta frase */ }
      if (vez.current !== minha) return false;
      if (i + 1 < lista.length) { proximo = buscar(lista[i + 1].t, lista[i + 1].voz); proximo.catch(() => {}); }
      setQuem(lista[i].quem);
      if (url) { try { await tocar(url); } catch { /* som bloqueado: segue só com o texto */ } URL.revokeObjectURL(url); }
      else await pelaVozDoNavegador(lista[i].t);
      if (vez.current !== minha) return false;
    }
    setQuem(null);
    return true;
  }, [calar, idioma]);

  useEffect(() => calar, [calar]);
  return { quem, falar, calar };
}

// ---------------------------------------------------------------- microfone
const Reconhecedor = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
const temGravacao = typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
export const podeFalar = (ia) => temGravacao && (ia || !!Reconhecedor);

const PAUSA = 1500, SILENCIO = 3000;

/** Grava, mede o volume e conta pausas longas. Sem IA, dita pelo navegador. */
export function useMicrofone({ idioma, ditar, aoTerminar, aoFalhar }) {
  const [gravando, setGravando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [volume, setVolume] = useState(0);
  const s = useRef({});
  const cb = useRef({});
  cb.current = { aoTerminar, aoFalhar };

  const fechar = (x) => {
    x.relogio?.();
    x.fluxo?.getTracks().forEach((t) => t.stop());
    x.ctx?.close().catch(() => {});
    try { x.ditado?.abort(); } catch { /* já encerrado */ }
  };
  useEffect(() => () => { s.current.descartar = true; fechar(s.current); }, []);

  const parar = useCallback(() => {
    const x = s.current;
    if (x.rec?.state !== "recording" || x.fim) return;
    x.fim = performance.now();
    x.relogio?.();
    setGravando(false); setVolume(0);
    if (x.ditado) { x.ditado.stop(); setTimeout(() => x.rec.state === "recording" && x.rec.stop(), 800); }
    else x.rec.stop();
  }, []);

  const iniciar = useCallback(async ({ maximo, pararNoSilencio }) => {
    if (s.current.abrindo || s.current.rec?.state === "recording") return;
    const x = (s.current = { abrindo: true, pedacos: [], pausas: 0, texto: "" });
    try { x.fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) {
      x.abrindo = false;
      cb.current.aoFalhar(e.name === "NotFoundError" ? "Nenhum microfone encontrado. Conecte um ou escreva a sua fala."
        : "O navegador bloqueou o microfone. Libere no cadeado ao lado do endereço ou escreva a sua fala.");
      return;
    }
    if (x.descartar) return fechar(x);
    const tipo = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
    x.rec = new MediaRecorder(x.fluxo, { ...(tipo && { mimeType: tipo }), audioBitsPerSecond: maximo > 660 ? 20000 : 32000 });
    x.rec.ondataavailable = (e) => e.data.size && x.pedacos.push(e.data);
    x.rec.onstop = () => {
      fechar(x);
      if (x.descartar) return;
      // o silêncio do fim não conta como tempo de fala
      const seg = x.falou ? Math.max(1, (Math.min(x.fim, x.ultima + 500) - x.primeira) / 1000) : 0;
      cb.current.aoTerminar({ blob: new Blob(x.pedacos, { type: x.rec.mimeType }), segundos: seg, pausas: x.pausas, texto: x.texto.trim() });
    };
    x.ctx = new AudioContext();
    const an = x.ctx.createAnalyser();
    an.fftSize = 1024;
    x.ctx.createMediaStreamSource(x.fluxo).connect(an);
    if (ditar && Reconhecedor) {
      const d = (x.ditado = new Reconhecedor());
      d.lang = BCP[idioma]; d.continuous = true;
      d.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) x.texto += e.results[i][0].transcript.trim() + ". "; };
      d.onend = () => { if (!x.fim && x.rec.state === "recording") try { d.start(); } catch { /* já reiniciou */ } };
      try { d.start(); } catch { /* segue só com a gravação */ }
    }
    const buf = new Float32Array(an.fftSize), t0 = performance.now();
    let ruido = 0.01, seguidos = 0;
    x.rec.start(1000);
    x.abrindo = false;
    setSegundos(0); setGravando(true);
    x.relogio = tique(80, () => {
      if (x.fim) return;
      an.getFloatTimeDomainData(buf);
      const nivel = Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length), agora = performance.now();
      const alto = nivel > Math.max(0.012, ruido * 3);
      if (alto) {
        if (++seguidos >= 2) {
          if (x.falou && agora - x.ultima > PAUSA) x.pausas++;
          if (!x.falou) { x.falou = true; x.primeira = agora; }
          x.ultima = agora;
        }
      } else { seguidos = 0; ruido = ruido * 0.95 + nivel * 0.05; }
      setVolume(Math.min(1, nivel * 7));
      setSegundos((agora - t0) / 1000);
      if (agora - t0 > maximo * 1000 || (pararNoSilencio && x.falou && agora - x.ultima > SILENCIO)) parar();
    });
  }, [ditar, idioma, parar]);

  return { gravando, segundos, volume, iniciar, parar };
}
