import { OBR, buildEffect, PADRAO, ler, lerLuzes, MAX_LUZES, minutoAtual } from "./comum.js?v=1.1.0";

const MARCA = "br.iagocardoso.tempo/item";
// Alterar a chave remove o céu antigo se ainda existir na cena local.
const CEU = "ceu-v3";
let estado = PADRAO, luzes = [], mestre = false, ocupado = false, pendente = false;

// hora, vermelho, verde, azul, escuridão
const CORES = [
  [0, .02, .04, .14, .78], [5, .02, .04, .14, .76], [6, .40, .18, .30, .45],
  [7, 1, .60, .30, .14], [9, 1, .90, .70, 0], [15, 1, .90, .70, 0],
  [17, 1, .55, .20, .16], [18, .60, .20, .25, .38], [19.5, .04, .06, .20, .68],
  [24, .02, .04, .14, .78]
];

function ceu(min) {
  const h = min / 60;
  const i = CORES.findIndex((c) => c[0] > h);
  const a = CORES[i - 1], b = CORES[i];
  const [r, g, bl, alfa] = [1, 2, 3, 4].map((k) => a[k] + (b[k] - a[k]) * (h - a[0]) / (b[0] - a[0]));
  return [
    { name: "cor", value: { x: r, y: g, z: bl } },
    { name: "alfa", value: mestre ? alfa * .75 : alfa } // o mestre enxerga um pouco melhor
  ];
}

// Cada luz usa coordenadas do mundo, como `coord` no efeito VIEWPORT.
// Fontes ausentes recebem raio zero; nunca substituem a cena por preto.
const SKSL_CEU = `
uniform vec3 cor;
uniform float alfa;
${Array.from({ length: MAX_LUZES }, (_, i) => `uniform vec3 luz${i}; uniform vec3 tom${i};`).join("\n")}
half4 main(float2 coord) {
  float mascara = 0.0;
  vec3 tonalidade = vec3(0.0);
  ${Array.from({ length: MAX_LUZES }, (_, i) => `
  if (luz${i}.z > 0.0) {
    float m = 1.0 - smoothstep(luz${i}.z * 0.25, luz${i}.z, distance(coord, luz${i}.xy));
    if (m > mascara) { mascara = m; tonalidade = tom${i}; }
  }`).join("\n")}
  float sombra = clamp(alfa, 0.0, 0.60) * (1.0 - mascara);
  float brilho = mascara * 0.12;
  float a = brilho + sombra * (1.0 - brilho);
  vec3 rgb = tonalidade * brilho + cor * sombra * (1.0 - brilho);
  return half4(half3(rgb), half(a));
}`;

async function uniformsLuzes() {
  const ids = luzes.map((l) => l.itemId);
  const itens = ids.length ? await OBR.scene.items.getItems(ids) : [];
  const porId = new Map(itens.filter((i) => i.visible).map((i) => [i.id, i]));
  const dpiAtual = ids.length ? await OBR.scene.grid.getDpi() : 1;
  const dpi = Number.isFinite(dpiAtual) && dpiAtual > 0 ? dpiAtual : 150;
  const dados = await Promise.all(luzes.map(async (luz) => {
    if (!porId.has(luz.itemId)) return null;
    try {
      const caixa = await OBR.scene.items.getItemBounds([luz.itemId]);
      if (!Number.isFinite(caixa.center.x) || !Number.isFinite(caixa.center.y)) return null;
      return { ...luz, centro: caixa.center, pixels: luz.raio * dpi };
    } catch (e) { console.warn("Luz sem item válido:", luz.itemId, e); return null; }
  }));
  return Array.from({ length: MAX_LUZES }, (_, i) => {
    const l = dados[i];
    const cor = l ? [1, 3, 5].map((j) => parseInt(l.cor.slice(j, j + 2), 16) / 255) : [0, 0, 0];
    return [
      { name: `luz${i}`, value: { x: l?.centro.x ?? 0, y: l?.centro.y ?? 0, z: l?.pixels ?? 0 } },
      { name: `tom${i}`, value: { x: cor[0], y: cor[1], z: cor[2] } }
    ];
  }).flat();
}

const SKSL_SOMBRA = `
uniform vec2 size;
uniform vec2 dir;
uniform float lado;
uniform float raio;
uniform float comp;
uniform float alfa;
half4 main(float2 coord) {
  vec2 p = (coord / size - 0.5) * lado;
  float t = clamp(dot(p, dir) / comp, 0.0, 1.0);
  float d = length(p - dir * comp * t);
  float a = alfa * (1.0 - smoothstep(raio * 0.6, raio, d)) * (1.0 - t * 0.55);
  return half4(0.0, 0.0, 0.0, a);
}`;

function astro(min) {
  const dia = min >= 360 && min < 1080;
  const t = ((min - (dia ? 360 : 1080) + 1440) % 1440) / 720; // 0 = nasce, 1 = se põe
  const altura = Math.sin(Math.PI * t);
  const x = -Math.cos(Math.PI * t), y = .5 * altura + .05;
  const n = Math.hypot(x, y);
  return {
    dir: { x: x / n, y: y / n },
    alongar: .3 + 2.4 * (1 - altura) ** 2,
    alfa: (dia ? .5 : .2) * Math.min(1, altura * 5)
  };
}

async function desenhar() {
  if (!(await OBR.scene.isReady())) return;
  const minuto = minutoAtual(estado);
  const tokens = await OBR.scene.items.getItems(
    (i) => i.type === "IMAGE" && ["CHARACTER", "MOUNT", "PROP"].includes(i.layer) && (i.visible || mestre)
  );
  const sol = astro(minuto);
  const desejados = new Map();
  desejados.set(CEU, { uniforms: [...ceu(minuto), ...await uniformsLuzes()] });

  await Promise.all(tokens.map(async (token) => {
    const caixa = await OBR.scene.items.getItemBounds([token.id]);
    const raio = Math.min(caixa.width, caixa.height) * .4;
    if (!Number.isFinite(raio) || raio <= 0) return;
    const comp = raio * sol.alongar;
    const lado = 2 * (comp + raio);
    desejados.set("tempo-sombra-" + token.id, {
      token: token.id,
      width: lado, height: lado,
      position: { x: caixa.center.x - lado / 2, y: caixa.center.y - lado / 2 },
      uniforms: [
        { name: "dir", value: sol.dir }, { name: "lado", value: lado },
        { name: "raio", value: raio }, { name: "comp", value: comp },
        { name: "alfa", value: sol.alfa }
      ]
    });
  }));

  const atuais = await OBR.scene.local.getItems((i) => !!i.metadata?.[MARCA]);
  const ids = new Set(atuais.map((i) => i.metadata[MARCA]));
  const sobrando = atuais.filter((i) => !desejados.has(i.metadata[MARCA])).map((i) => i.id);
  if (sobrando.length) await OBR.scene.local.deleteItems(sobrando);

  const novos = [...desejados].filter(([id]) => !ids.has(id)).map(([id, d]) => {
    const b = buildEffect().metadata({ [MARCA]: id })
      .uniforms(d.uniforms).locked(true).disableHit(true);
    // A camada RULER fica acima do mapa e dos tokens, mas abaixo da névoa.
    // SRC_OVER preserva os pixels da cena por trás da película.
    if (!d.token) return b.effectType("VIEWPORT").layer("RULER").blendMode("SRC_OVER").sksl(SKSL_CEU).build();
    return b.effectType("STANDALONE").layer("DRAWING").sksl(SKSL_SOMBRA)
      .width(d.width).height(d.height).position(d.position)
      .attachedTo(d.token).disableAttachmentBehavior(["ROTATION", "SCALE"]).build();
  });
  if (novos.length) await OBR.scene.local.addItems(novos);

  const mudar = atuais.filter((i) => desejados.has(i.metadata[MARCA]));
  if (mudar.length) await OBR.scene.local.updateItems(mudar, (itens) => {
    for (const item of itens) {
      const { token, ...dados } = desejados.get(item.metadata[MARCA]);
      Object.assign(item, dados);
    }
  });
}

// evita dois desenhos ao mesmo tempo
async function atualizar() {
  pendente = true;
  if (ocupado) return;
  ocupado = true;
  while (pendente) {
    pendente = false;
    try { await desenhar(); } catch (e) { console.error("Tempo e Sombras:", e); }
  }
  ocupado = false;
}

async function carregar(pronta) {
  if (!pronta) return;
  const meta = await OBR.scene.getMetadata();
  estado = ler(meta); luzes = lerLuzes(meta);
  atualizar();
}

OBR.onReady(async () => {
  mestre = (await OBR.player.getRole()) === "GM";
  OBR.scene.onMetadataChange((m) => { estado = ler(m); luzes = lerLuzes(m); atualizar(); });
  OBR.scene.items.onChange(atualizar);
  OBR.scene.grid.onChange(atualizar);
  OBR.scene.onReadyChange(carregar);
  OBR.player.onChange((p) => { mestre = p.role === "GM"; atualizar(); });
  carregar(await OBR.scene.isReady());

  // O relógio é calculado a partir da hora de início, sem gravar a cena a cada segundo.
  setInterval(() => { if (estado.ativo) atualizar(); }, 2000);
});
