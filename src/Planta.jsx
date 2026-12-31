// Planta da sala vista de cima: cada formato tem a sua disposição de cadeiras.
export const CORES = ["#e3a008", "#d9482b", "#2a6fbf"];

const roda = (g) => [200 + 104 * Math.sin((g * Math.PI) / 180), 142 - 96 * Math.cos((g * Math.PI) / 180), g + 180];
const PLANTAS = {
  roda: { eu: roda(180), outros: [roda(-90), roda(0), roda(90)], vazias: [roda(-45), roda(45), roda(-135), roda(135)] },
  apresentacao: { eu: [200, 52, 180], outros: [[118, 176, 0], [200, 176, 0], [282, 176, 0]], vazias: [[77, 236, 0], [159, 236, 0], [241, 236, 0], [323, 236, 0]], palco: [110, 14, 180, 76] },
  seminario: { eu: [200, 48, 180], outros: [[72, 150, 90], [200, 244, 0], [328, 150, 270]], vazias: [[132, 244, 0], [268, 244, 0]], mesa: [112, 92, 176, 112] },
  tcc: { eu: [200, 48, 180], outros: [[106, 196, 0], [200, 196, 0], [294, 196, 0]], vazias: [[106, 258, 0], [169, 258, 0], [231, 258, 0], [294, 258, 0]], palco: [110, 12, 180, 72], mesa: [62, 132, 276, 38] },
  debate: { eu: [84, 172, 90], outros: [[200, 58, 180], [316, 172, 270]], vazias: [], mesa: [130, 146, 36, 52], mesa2: [234, 146, 36, 52] },
  dupla: { eu: [112, 142, 90], outros: [[288, 142, 270]], vazias: [], mesa: [165, 107, 70, 70, 35] },
  livre: { eu: [200, 206, 0], outros: [[118, 86, 150], [282, 86, 210]], vazias: [] },
};

function Cadeira({ p: [x, y, g], cor, vazia }) {
  return <g transform={`translate(${x} ${y}) rotate(${g})`} className={vazia ? "vazia" : ""}>
    <rect x="-20" y="-18" width="40" height="36" rx="9" style={vazia ? undefined : { fill: cor }} />
    <path d="M-20 24h40" style={vazia ? undefined : { stroke: cor }} />
  </g>;
}

export default function Planta({ formato, elenco, falando, volume = 0, grande = false }) {
  const d = PLANTAS[formato];
  const mesa = (m) => m && <rect className="mesa" x={m[0]} y={m[1]} width={m[2]} height={m[3]} rx={m[4] ?? 10} />;
  return <svg className={"planta" + (grande ? " grande" : "")} viewBox="0 0 400 290" aria-hidden="true">
    {d.palco && <rect className="mesa" x={d.palco[0]} y={d.palco[1]} width={d.palco[2]} height={d.palco[3]} rx="10" />}
    {mesa(d.mesa)}{mesa(d.mesa2)}
    {d.vazias.map((p, i) => <Cadeira key={i} p={p} vazia />)}
    {d.outros.map((p, i) => <g key={i} className={falando === i ? "falando" : ""}>
      {falando === i && <circle className="onda" cx={p[0]} cy={p[1]} r="38" style={{ stroke: CORES[i] }} />}
      <Cadeira p={p} cor={CORES[i]} />
      {grande && elenco[i] && <text x={p[0]} y={p[1] + 5}>{elenco[i].nome}</text>}
    </g>)}
    {volume > 0 && <circle className="meu-som" cx={d.eu[0]} cy={d.eu[1]} r={30 + volume * 34} />}
    <Cadeira p={d.eu} cor="#113a33" />
    <text className="voce" x={d.eu[0]} y={d.eu[1] + 5}>você</text>
  </svg>;
}
