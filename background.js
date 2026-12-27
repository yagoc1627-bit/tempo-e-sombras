import { OBR, buildEffect, PADRAO, ler, minutoAtual } from "./comum.js";

const MARCA = "br.iagocardoso.tempo/item";
// Alterar a chave remove o céu antigo se ainda existir na cena local.
const CEU = "ceu-v2";
let estado = PADRAO, mestre = false, ocupado = false, pendente = false;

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

const SKSL_CEU = `
uniform vec3 cor;
uniform float alfa;
half4 main(float2 coord) {
  // Uma película translúcida é composta sobre o mapa, sem substituir a cena.
  half a = half(clamp(alfa, 0.0, 0.60));
  return half4(half3(cor) * a, a);
}`;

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
  desejados.set(CEU, { uniforms: ceu(minuto) });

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
  estado = ler(await OBR.scene.getMetadata());
  atualizar();
}

OBR.onReady(async () => {
  mestre = (await OBR.player.getRole()) === "GM";
  OBR.scene.onMetadataChange((m) => { estado = ler(m); atualizar(); });
  OBR.scene.items.onChange(atualizar);
  OBR.scene.onReadyChange(carregar);
  OBR.player.onChange((p) => { mestre = p.role === "GM"; atualizar(); });
  carregar(await OBR.scene.isReady());

  // O relógio é calculado a partir da hora de início, sem gravar a cena a cada segundo.
  setInterval(() => { if (estado.ativo) atualizar(); }, 2000);
});
