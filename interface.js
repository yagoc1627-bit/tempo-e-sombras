    import { OBR, PADRAO, ler, salvar, minutoAtual, lerLuzes, CHAVE_LUZES, MAX_LUZES } from "./comum.js?v=1.2.0";
    const $ = (id) => document.getElementById(id);
    let estado = PADRAO, mestre = false, espera = null;
    let cenaPronta = false, itemSelecionado = null, luzes = [];
    let ultimaLuzMostrada = null, sequenciaSelecao = 0;

    function mostrar() {
      const min = minutoAtual(estado), { ativo } = estado, h = min / 60;
      $("hora").textContent = [Math.floor(h), min % 60].map((n) => String(n).padStart(2, "0")).join(":");
      $("periodo").textContent = h < 5 ? "Madrugada" : h < 7 ? "Amanhecer" : h < 17 ? "Dia" : h < 19.5 ? "Entardecer" : "Noite";
      $("astro").textContent = h >= 6 && h < 18 ? "☀️" : "🌙";
      $("barra").value = min;
      $("botao").textContent = ativo ? "Desativar timer" : "Ativar timer";
      $("botao").setAttribute("aria-pressed", ativo);
    }
    function lerListaLuzes(meta) {
      try { luzes = lerLuzes(meta); }
      catch (erro) { console.error("Não foi possível ler as luzes da cena:", erro); luzes = []; }
      if (!Array.isArray(luzes)) luzes = [];
      renderizarLuzes();
    }
    function luzDoItem() { return itemSelecionado ? luzes.find((l) => l.itemId === itemSelecionado.id) : null; }
    function atualizarCampoDirecao(podeEditar = cenaPronta && mestre && !!itemSelecionado) {
      const cone = Number($("angulo-luz").value) !== 360;
      $("campo-direcao-luz").hidden = !cone;
      $("direcao-luz").disabled = !podeEditar || !cone;
    }
    function renderizarLuzes() {
      const item = itemSelecionado, existente = luzDoItem();
      const podeEditar = cenaPronta && mestre && !!item;
      $("raio-luz").disabled = !podeEditar;
      $("cor-luz").disabled = !podeEditar;
      $("angulo-luz").disabled = !podeEditar;
      $("efeito-luz").disabled = !podeEditar;
      $("salvar-luz").disabled = !podeEditar;
      $("remover-luz").disabled = !podeEditar || !existente;
      const assinatura = item ? JSON.stringify([item.id, existente]) : null;
      if (item) {
        const nome = item.name || item.label || "Item selecionado";
        $("luz-selecao").textContent = `${nome}${existente ? " — já tem luz" : " — sem luz"}`;
        if (assinatura !== ultimaLuzMostrada) {
          $("raio-luz").value = existente ? String(existente.raio) : "4";
          $("cor-luz").value = existente ? existente.cor : "#ffd36a";
          $("angulo-luz").value = String(existente ? existente.angulo : 360);
          $("direcao-luz").value = String(existente ? existente.direcao : 0);
          $("efeito-luz").value = existente ? existente.efeito : "fixa";
        }
      } else {
        $("luz-selecao").textContent = cenaPronta ? "Selecione exatamente um item visível." : "Abra uma cena no Owlbear Rodeo.";
      }
      atualizarCampoDirecao(podeEditar);
      ultimaLuzMostrada = assinatura;
      if (!mestre) $("luz-aviso").textContent = "Só o mestre pode configurar luzes.";
      else if (!cenaPronta) $("luz-aviso").textContent = "Abra uma cena para configurar as luzes.";
      else if (!item) $("luz-aviso").textContent = "Selecione exatamente um item visível no mapa.";
      else if (luzes.length >= MAX_LUZES && !existente) $("luz-aviso").textContent = `Limite de ${MAX_LUZES} luzes atingido. Remova uma luz antes de criar outra.`;
      else $("luz-aviso").textContent = existente ? "Ajuste os valores e salve para atualizar." : `Você pode criar até ${MAX_LUZES} luzes na cena.`;
    }
    async function atualizarSelecao() {
      const sequencia = ++sequenciaSelecao;
      if (!cenaPronta) { itemSelecionado = null; renderizarLuzes(); return; }
      try {
        const ids = await OBR.player.getSelection();
        if (sequencia !== sequenciaSelecao) return;
        if (!Array.isArray(ids) || ids.length !== 1) { itemSelecionado = null; renderizarLuzes(); return; }
        const encontrados = await OBR.scene.items.getItems(ids);
        if (sequencia !== sequenciaSelecao) return;
        itemSelecionado = Array.isArray(encontrados) && encontrados.length === 1 && encontrados[0].visible ? encontrados[0] : null;
        renderizarLuzes();
      } catch (erro) {
        if (sequencia !== sequenciaSelecao) return;
        console.error("Falha ao obter o item selecionado:", erro);
        itemSelecionado = null;
        renderizarLuzes();
        $("luz-aviso").textContent = "Não foi possível ler a seleção. Tente selecionar o item novamente.";
      }
    }
    async function carregar(pronta) {
      cenaPronta = !!pronta;
      $("barra").disabled = $("botao").disabled = !(cenaPronta && mestre);
      $("aviso").textContent = !cenaPronta ? "Abra uma cena no Owlbear Rodeo."
        : mestre ? "Com o timer ativo, 1 segundo vale 1 minuto na mesa." : "Só o mestre controla o tempo.";
      if (cenaPronta) {
        try { const meta = await OBR.scene.getMetadata(); estado = ler(meta); lerListaLuzes(meta); }
        catch (erro) { console.error("Falha ao carregar dados da cena:", erro); $("luz-aviso").textContent = "Não foi possível carregar os dados da cena."; }
        mostrar();
      } else { itemSelecionado = null; renderizarLuzes(); }
      await atualizarSelecao();
    }
    async function gravarLuz(remover = false) {
      if (!cenaPronta || !mestre || !itemSelecionado) return;
      const itemId = itemSelecionado.id;
      const raio = Number($("raio-luz").value);
      const angulo = Number($("angulo-luz").value);
      const direcaoTexto = $("direcao-luz").value;
      const direcaoInformada = Number(direcaoTexto);
      const direcao = Number.isFinite(direcaoInformada) ? ((direcaoInformada % 360) + 360) % 360 : 0;
      const efeito = $("efeito-luz").value;
      if (!remover && (!Number.isInteger(raio) || raio < 1 || raio > 12)) {
        $("luz-aviso").textContent = "O raio deve ser um número inteiro entre 1 e 12 quadrados.";
        return;
      }
      if (!remover && ![360, 180, 90, 45].includes(angulo)) {
        $("luz-aviso").textContent = "Escolha um formato de feixe válido.";
        return;
      }
      if (!remover && angulo !== 360 && (!direcaoTexto.trim() || !Number.isFinite(direcaoInformada) || direcaoInformada < 0 || direcaoInformada > 359)) {
        $("luz-aviso").textContent = "A direção do cone deve ser um número entre 0° e 359°.";
        return;
      }
      if (!remover && !["fixa", "pulsar", "chama", "piscar"].includes(efeito)) {
        $("luz-aviso").textContent = "Escolha um efeito de luz válido.";
        return;
      }
      try {
        const metaAtual = await OBR.scene.getMetadata();
        const listaAtual = lerLuzes(metaAtual);
        const lista = Array.isArray(listaAtual) ? [...listaAtual] : [];
        const indice = lista.findIndex((l) => l.itemId === itemId);
        if (remover) {
          if (indice < 0) { luzes = lista; renderizarLuzes(); $("luz-aviso").textContent = "Este item não tem uma luz para remover."; return; }
          lista.splice(indice, 1);
        } else {
          if (indice < 0 && lista.length >= MAX_LUZES) {
            luzes = lista; renderizarLuzes(); $("luz-aviso").textContent = `Limite de ${MAX_LUZES} luzes atingido. Remova uma luz antes de criar outra.`; return;
          }
          const nova = { itemId, raio, cor: $("cor-luz").value, angulo, direcao, efeito };
          if (indice < 0) lista.push(nova); else lista[indice] = nova;
        }
        await OBR.scene.setMetadata({ [CHAVE_LUZES]: lista });
        luzes = lista;
        renderizarLuzes();
        $("luz-aviso").textContent = remover ? "Luz removida do item." : "Luz salva para este item.";
      } catch (erro) {
        console.error("Falha ao salvar luzes:", erro);
        $("luz-aviso").textContent = "Não foi possível salvar. Verifique se a cena ainda está aberta e tente novamente.";
      }
    }
    $("barra").oninput = (e) => {
      estado = { ...estado, min: Number(e.target.value), iniciadoEm: estado.ativo ? Date.now() : null };
      mostrar();
      espera ??= setTimeout(() => { espera = null; salvar(estado).catch(console.error); }, 150);
    };
    $("botao").onclick = () => {
      if (espera) { clearTimeout(espera); espera = null; }
      const min = minutoAtual(estado), ativo = !estado.ativo;
      estado = { min, ativo, iniciadoEm: ativo ? Date.now() : null };
      mostrar(); salvar(estado).catch(console.error);
    };
    $("angulo-luz").onchange = () => atualizarCampoDirecao();
    $("salvar-luz").onclick = () => gravarLuz(false);
    $("remover-luz").onclick = () => gravarLuz(true);

    OBR.onReady(async () => {
      mestre = (await OBR.player.getRole()) === "GM";
      OBR.scene.onMetadataChange((m) => {
        if (!espera) { estado = ler(m); mostrar(); }
        lerListaLuzes(m);
      });
      OBR.scene.onReadyChange(carregar);
      OBR.player.onChange((p) => { mestre = p.role === "GM"; $("barra").disabled = $("botao").disabled = !(cenaPronta && mestre); renderizarLuzes(); atualizarSelecao(); });
      setInterval(() => { if (estado.ativo && !espera) mostrar(); }, 1000);
      carregar(await OBR.scene.isReady());
    });
