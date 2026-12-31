import { useCallback, useEffect, useRef, useState } from "react";
import { tique } from "./tique.js";

export const podeCompartilhar = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;

export const POR_PEDIDO = 10; // imagens enviadas por vez
const MAX_QUADROS = 10, LARGURA = 1100, W = 192, H = 108;
// trocar só o texto em um slide branco muda poucos pontos; o cursor do mouse muda menos ainda
const TROCOU = 0.006, PAROU = 0.002;

/** Fração dos pontos que mudaram de forma visível entre duas miniaturas em cinza. */
export function mudou(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 18) n++;
  return n / a.length;
}

/** Acima do limite, sai o quadro que ficou menos tempo na tela. */
export function enxugar(quadros, maximo = MAX_QUADROS) {
  const q = [...quadros];
  while (q.length > maximo) {
    let menor = 1;
    for (let i = 1; i < q.length - 1; i++) if (q[i + 1].segundos - q[i].segundos < q[menor + 1].segundos - q[menor].segundos) menor = i;
    q.splice(menor, 1);
  }
  return q;
}

/** Compartilha a tela e, durante a apresentação, guarda uma imagem a cada troca de slide. */
export function useTela({ aoFalhar }) {
  const [fluxo, setFluxo] = useState(null);
  const s = useRef({ quadros: [] });
  const falhou = useRef(aoFalhar);
  falhou.current = aoFalhar;

  const parar = useCallback(() => {
    s.current.pararTique?.();
    s.current.fluxo?.getTracks().forEach((t) => t.stop());
    s.current = { quadros: s.current.quadros };
    setFluxo(null);
  }, []);
  useEffect(() => parar, [parar]);

  const iniciar = useCallback(async () => {
    let f;
    try { f = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false, selfBrowserSurface: "exclude" }); }
    catch (e) { if (e.name !== "NotAllowedError" && e.name !== "AbortError") falhou.current("Não foi possível compartilhar a tela neste navegador."); return; }
    const antes = s.current.fluxo;
    const video = Object.assign(document.createElement("video"), { muted: true, srcObject: f });
    await video.play().catch(() => {});
    s.current.fluxo = f; s.current.video = video;
    antes?.getTracks().forEach((t) => t.stop()); // trocou de tela
    f.getVideoTracks()[0].addEventListener("ended", () => { if (s.current.fluxo === f) { s.current.fluxo = s.current.video = null; setFluxo(null); } });
    setFluxo(f);
  }, []);

  const miniatura = () => {
    const c = (s.current.mini ??= Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d", { willReadFrequently: true }));
    c.drawImage(s.current.video, 0, 0, W, H);
    const d = c.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H);
    for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
    return g;
  };
  const guardar = (segundos, mini) => {
    const v = s.current.video, escala = Math.min(1, LARGURA / v.videoWidth);
    const c = Object.assign(document.createElement("canvas"), { width: Math.round(v.videoWidth * escala), height: Math.round(v.videoHeight * escala) });
    c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    let img = c.toDataURL("image/jpeg", 0.65);
    if (img.length > 300_000) img = c.toDataURL("image/jpeg", 0.35);
    s.current.quadros.push({ segundos: Math.round(segundos), img });
    s.current.ultima = mini;
  };
  const olhar = (segundos) => {
    const x = s.current;
    if (!x.video?.videoWidth) return;
    const mini = miniatura();
    // espera a transição do slide terminar: só guarda quando a imagem está parada
    const parada = x.anterior && mudou(mini, x.anterior) < PAROU;
    const nova = !x.ultima || mudou(mini, x.ultima) > TROCOU;
    x.desde = nova ? (x.desde ?? segundos) : null;
    // slide com vídeo ou animação nunca para: depois de 6 s, guarda assim mesmo
    if (nova && (!x.ultima || parada || segundos - x.desde > 6)) { guardar(segundos, mini); x.desde = null; }
    x.anterior = mini;
  };

  const capturar = useCallback(() => {
    const x = s.current;
    x.pararTique?.();
    x.quadros = []; x.ultima = x.anterior = x.desde = null;
    const t0 = performance.now();
    x.pararTique = tique(1000, () => olhar((performance.now() - t0) / 1000));
  }, []); // eslint-disable-line

  /** Encerra a captura e devolve os quadros. Quem só escreveu a fala manda a tela atual. */
  const colher = useCallback((maximo) => {
    const x = s.current;
    x.pararTique?.(); x.pararTique = null;
    if (!x.quadros.length && x.video?.videoWidth) guardar(0, miniatura());
    return enxugar(x.quadros, maximo);
  }, []); // eslint-disable-line

  return { fluxo, iniciar, parar, capturar, colher };
}
