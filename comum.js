import OBR, { buildEffect } from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
export { OBR, buildEffect };
export const CHAVE = "br.iagocardoso.tempo/estado";
export const PADRAO = { min: 720, ativo: false, iniciadoEm: null };
const normalizar = n => ((Math.floor(n) % 1440) + 1440) % 1440;
export function ler(meta) {
  const dados = meta?.[CHAVE] || {};
  return { min: Number.isFinite(dados.min) ? normalizar(dados.min) : 720,
    ativo: dados.ativo === true, iniciadoEm: Number.isFinite(dados.iniciadoEm) ? dados.iniciadoEm : null };
}
export function minutoAtual(estado, agora = Date.now()) {
  const passado = estado.ativo && estado.iniciadoEm != null ? Math.max(0, Math.floor((agora - estado.iniciadoEm) / 1000)) : 0;
  return normalizar(estado.min + passado);
}
export function salvar(estado) { return OBR.scene.setMetadata({ [CHAVE]: estado }); }
