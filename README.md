# Tempo e Sombras

Extensão comunitária para Owlbear Rodeo, criada por Iago Cardoso. Controle de horário da mesa, ciclo de dia e noite, sombras dinâmicas, timer e até oito fontes de luz coloridas por cena.

## Instalação

Adicione a URL `https://yagoc1627-bit.github.io/tempo-e-sombras/manifest.json` como extensão personalizada no Owlbear Rodeo, depois de habilitar o GitHub Pages para a branch `main`. Ative a extensão na sala e abra uma cena. O mestre controla a hora e o timer; os jogadores precisam ter a extensão ativa para enxergar os efeitos.

O timer avança um minuto de jogo por segundo real e usa o relógio dos dispositivos; diferenças nos relógios podem causar diferenças visuais. O SDK é carregado do jsDelivr. O efeito visual não altera a visão ou o mapa.

Se hospedar em outro endereço, ajuste os caminhos do manifesto à pasta usada.

## Luzes alternativas

1. Com a extensão ativa e uma cena aberta, selecione um único item visível no mapa, como um poste, uma televisão ou um token de lanterna.
2. Abra Tempo e Sombras e, em Luzes da cena, escolha a cor e o raio em quadrados e selecione Criar / atualizar luz.
3. Mova o item para mover a luz. Para remover a luz, selecione o item e escolha Remover luz do item. A luz desaparece enquanto o item estiver oculto ou for removido.

O mestre pode configurar até oito luzes por cena. São efeitos visuais que reduzem o escurecimento ao redor do item e tingem a área. Não respeitam paredes e não substituem névoa ou visão dinâmica; cada participante precisa ter a extensão ativa. As luzes ficam guardadas nos metadados da cena.

Escolha a abertura de 360°, 180°, 90° ou 45°. Para fachos, ajuste a direção: 0° aponta à direita e 90° para baixo; o facho também acompanha a rotação do objeto. Os efeitos disponíveis são luz fixa, pulsar, chama e piscar. Luzes salvas antes desta atualização continuam como 360° e fixas até serem editadas.
