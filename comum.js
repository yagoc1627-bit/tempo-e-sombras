import OBR, { buildEffect } from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
export { OBR, buildEffect };
export const CHAVE = "br.iagocardoso.tempo/estado";
export const CHAVE_LUZES = "br.iagocardoso.tempo/luzes";
export const MAX_LUZES = 8;
export const PADRAO = { min: 720, ativo: false, iniciadoEm: null };
const normalizar = n => ((Math.floor(n) % 1440) + 1440) % 1440;
export function ler(meta) {
  const dados = meta?.[CHAVE] || {};
  return { min: Number.isFinite(dados.min) ? normalizar(dados.min) : 720,
    ativo: dados.ativo === true, iniciadoEm: Number.isFinite(dados.iniciadoEm) ? dados.iniciadoEm : null };
}
export function lerLuzes(meta) {
  const dados = meta?.[CHAVE_LUZES];
  if (!Array.isArray(dados)) return [];

  const luzes = [];
  const ids = new Set();
  for (const luz of dados) {
    if (luzes.length >= MAX_LUZES) break;
    if (!luz || typeof luz.itemId !== "string" || luz.itemId.trim() === "" ||
        !Number.isFinite(luz.raio) || typeof luz.cor !== "string" ||
        !/^#[0-9a-f]{6}$/i.test(luz.cor)) continue;
    if (ids.has(luz.itemId)) continue;

    ids.add(luz.itemId);
    const angulo = [360, 180, 90, 45].includes(luz.angulo) ? luz.angulo : 360;
    const direcao = Number.isFinite(luz.direcao) ? ((luz.direcao % 360) + 360) % 360 : 0;
    const efeito = ["fixa", "pulsar", "chama", "piscar"].includes(luz.efeito) ? luz.efeito : "fixa";
    luzes.push({
      itemId: luz.itemId,
      raio: Math.min(12, Math.max(1, luz.raio)),
      cor: luz.cor.toLowerCase(),
      angulo,
      direcao,
      efeito
    });
  }
  return luzes;
}

export function minutoAtual(estado, agora = Date.now()) {
  const passado = estado.ativo && estado.iniciadoEm != null ? Math.max(0, Math.floor((agora - estado.iniciadoEm) / 1000)) : 0;
  return normalizar(estado.min + passado);
}
export function salvar(estado) { return OBR.scene.setMetadata({ [CHAVE]: estado }); }
