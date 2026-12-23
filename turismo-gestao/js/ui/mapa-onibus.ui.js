import { BUS_DD54_CONFIG, getBusModel, getBusModelValidSeats } from '../config.js';
import { clientesService } from '../services/clientes.service.js';
import { reservasService } from '../services/reservas.service.js';
import { viagensService } from '../services/viagens.service.js';
import {
  escapeHtml,
  formatCurrency,
  formatOnibusLabel,
  formatSeat,
  formatSeats,
  getReservaOnibusNumero,
  getReservaSeats,
  getReservaValorCobrado,
  getReservaValorPago,
  getViagemOnibusByNumero
} from '../utils/formatters.js';
import {
  badgeDocPendente,
  badgePagamento,
  closeModal,
  openModal,
  showToast
} from './feedback.js';

// Estado interno do modal do Mapa de Ônibus
let appCtx = null;
let mapaViagemId = null;
let mapaOnibusNumero = 1;
let mapaSelectMode = false;
let mapaSelectedBus = null;
let mapaSelectedSeats = [];

/**
 * Lê as poltronas atualmente marcadas no campo oculto do formulário de reserva.
 * @returns {number[]}
 */
function getSelectedPoltronasFromForm() {
  const input = document.getElementById('reservaPoltronas');
  const raw = input ? input.value.trim() : '';
  if (!raw) return [];
  return [
    ...new Set(
      raw
        .split(',')
        .map((n) => parseInt(n, 10))
        .filter((n) => !Number.isNaN(n) && n > 0)
    )
  ].sort((a, b) => a - b);
}

/**
 * Atualiza o texto e o comportamento do botão principal no cabeçalho do mapa.
 */
function updateMapaActionButton() {
  const btn = document.getElementById('btnMapaNovaReserva');
  if (!btn) return;

  if (mapaSelectMode) {
    const qtd = mapaSelectedSeats.length;
    btn.textContent = qtd > 0
      ? `Concluir (${qtd} poltrona(s))`
      : 'Voltar para a Reserva';
  } else {
    btn.textContent = '+ Nova Reserva';
  }
}

/**
 * Retorna as reservas vinculadas ao ônibus selecionado, incluindo eventuais
 * registros legados (sem número de ônibus válido) no primeiro ônibus da viagem.
 *
 * @param {string} viagemId
 * @param {number} busNumero
 * @param {object} vagasInfo
 * @returns {Array<object>}
 */
function getReservasDoOnibusVisiveis(viagemId, busNumero, vagasInfo) {
  const reservasDoOnibus = reservasService.getByViagem(viagemId, busNumero);
  const firstBusNum = vagasInfo.porOnibus[0]?.numero;
  if (busNumero !== firstBusNum) {
    return reservasDoOnibus;
  }

  const validBusNums = new Set(vagasInfo.porOnibus.map((b) => b.numero));
  const idsSeen = new Set(reservasDoOnibus.map((r) => r.id));
  const legacyExtras = reservasService
    .getByViagem(viagemId)
    .filter((r) => !idsSeen.has(r.id) && !validBusNums.has(getReservaOnibusNumero(r)));

  return [...reservasDoOnibus, ...legacyExtras];
}

/**
 * Renderiza uma célula individual de poltrona em qualquer um dos 3 modelos oficiais.
 *
 * @param {number} num - Número da poltrona
 * @param {'left'|'right'} align - Alinhamento visual (lado janela/corredor)
 * @param {Set<number>} validSeatsSet - Conjunto de poltronas válidas para o modelo
 * @param {Map<number, object>} seatMap - Mapa de poltrona ocupada -> reserva
 * @param {string|null} currentResId - ID da reserva em edição (se aplicável)
 * @param {boolean} isEditingSameBus - Indica se a reserva em edição pertence ao ônibus exibido
 * @param {number|null} selectedSeat - Poltrona com detalhes abertos no modo visualização
 * @returns {string} HTML da célula
 */
function renderSeatCell(
  num,
  align = 'left',
  validSeatsSet,
  seatMap,
  currentResId,
  isEditingSameBus,
  selectedSeat
) {
  if (!num || !validSeatsSet.has(num)) {
    return '<div class="h-10 bg-slate-50 border border-slate-200"></div>';
  }

  const r = seatMap.get(num);
  const isCurrentEditingSeat = Boolean(
    mapaSelectMode && r && currentResId && isEditingSameBus && r.id === currentResId
  );
  const isPicked = Boolean(
    mapaSelectMode && mapaSelectedBus === mapaOnibusNumero && mapaSelectedSeats.includes(num)
  );
  const isSelected = !mapaSelectMode && selectedSeat === num;

  if (isPicked) {
    return `
      <button type="button" data-seat="${num}"
        class="w-full h-10 px-2 flex items-center justify-between gap-1.5 bg-emerald-600 text-white border border-emerald-700 hover:bg-emerald-700 transition-colors ${align === 'right' ? 'flex-row-reverse' : ''}">
        <span class="font-bold text-xs px-1.5 py-0.5 rounded bg-emerald-800/60 text-white shrink-0">${num}</span>
        <span class="text-[10px] font-semibold truncate">Selecionada</span>
      </button>
    `;
  }

  if (r && !isCurrentEditingSeat) {
    const cli = clientesService.getById(r.cliente_id);
    const firstName = cli && cli.nome ? cli.nome.split(' ')[0] : 'Ocupado';
    const bgClass =
      r.status_pagamento === 'Pago'
        ? 'bg-brand-600 hover:bg-brand-700 text-white border-brand-700'
        : r.status_pagamento === 'Sinal'
          ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600'
          : 'bg-rose-500 hover:bg-rose-600 text-white border-rose-600';

    return `
      <button type="button" data-seat="${num}"
        class="w-full h-10 px-2 flex items-center justify-between gap-1.5 border transition-colors ${bgClass} ${isSelected ? 'ring-2 ring-slate-900 ring-inset' : ''} ${align === 'right' ? 'flex-row-reverse' : ''}">
        <span class="font-bold text-xs px-1.5 py-0.5 rounded bg-black/20 text-white shrink-0">${num}</span>
        <span class="text-[10px] font-semibold truncate">${escapeHtml(firstName)}</span>
      </button>
    `;
  }

  return `
    <button type="button" data-seat="${num}"
      class="w-full h-10 px-2 flex items-center justify-between gap-1.5 bg-white hover:bg-emerald-50 border border-slate-200 text-slate-700 transition-colors ${align === 'right' ? 'flex-row-reverse' : ''}">
      <span class="font-bold text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 shrink-0">${num}</span>
      <span class="text-[10px] font-medium text-emerald-700 truncate">Livre</span>
    </button>
  `;
}

/**
 * Monta a grade HTML oficial da Planilha DD 54 Lugares.
 * Piso superior (1–46 com ESCADA, BAR e WC) + Parte de baixo (47–54 com ENTRADA)
 * + rodapé (BAGAGEIRO e Geladeira).
 */
function buildDd54Html(model, seatMap, currentResId, isEditingSameBus, selectedSeat) {
  const cfg = model && Array.isArray(model.upperTopRows) ? model : BUS_DD54_CONFIG;
  const validSeatsSet = new Set(getBusModelValidSeats(cfg));
  const cell = (n, align = 'left') =>
    renderSeatCell(n, align, validSeatsSet, seatMap, currentResId, isEditingSameBus, selectedSeat);

  const upperTopHtml = cfg.upperTopRows.map(([a, b, c, d]) => `
    <div class="grid grid-cols-12 border-b border-slate-300">
      <div class="col-span-3">${cell(a, 'left')}</div>
      <div class="col-span-2">${cell(b, 'right')}</div>
      <div class="col-span-1 bg-red-600"></div>
      <div class="col-span-3">${cell(c, 'left')}</div>
      <div class="col-span-3">${cell(d, 'right')}</div>
    </div>
  `).join('');

  const escadaLeftHtml = cfg.escadaLeftRows.map(([a, b]) => `
    <div class="grid grid-cols-5">
      <div class="col-span-3">${cell(a, 'left')}</div>
      <div class="col-span-2">${cell(b, 'right')}</div>
    </div>
  `).join('');

  const upperBottomHtml = cfg.upperBottomRows.map(([a, b, c, d]) => `
    <div class="grid grid-cols-12 border-b border-slate-300">
      <div class="col-span-3">${cell(a, 'left')}</div>
      <div class="col-span-2">${cell(b, 'right')}</div>
      <div class="col-span-1 bg-red-600"></div>
      <div class="col-span-3">${cell(c, 'left')}</div>
      <div class="col-span-3">${cell(d, 'right')}</div>
    </div>
  `).join('');

  const lowerRowsHtml = cfg.lowerRows.map((row) => `
    <div class="grid grid-cols-12">
      <div class="col-span-3">${cell(row.left[0], 'left')}</div>
      <div class="col-span-2">${cell(row.left[1], 'right')}</div>
      <div class="col-span-1 bg-red-600"></div>
      ${row.rightType === 'label'
        ? `<div class="col-span-6 bg-red-600 text-white font-bold text-xs tracking-widest flex items-center justify-center border-l border-red-700">${escapeHtml(row.rightLabel)}</div>`
        : `<div class="col-span-6">${cell(row.rightSeat, 'right')}</div>`
      }
    </div>
  `).join('');

  return `
    <div class="overflow-x-auto">
      <div class="min-w-[520px]">
        <!-- Cabeçalho -->
        <div class="bg-slate-900 text-white text-center py-2 font-bold text-sm tracking-wide border-b border-slate-800">
          ${escapeHtml((cfg.nome || 'PLANILHA DD 54 LUGARES').toUpperCase())}
        </div>
        <div class="bg-slate-100 text-slate-900 text-center py-1.5 font-bold text-xs tracking-wider border-b-2 border-slate-800">
          ${escapeHtml(cfg.upperTitle)}
        </div>

        <!-- Grade Piso de Cima -->
        <div>
          ${upperTopHtml}
          <!-- Bloco ESCADA ocupando exatamente 2 linhas -->
          <div class="grid grid-cols-12 border-b border-slate-300">
            <div class="col-span-5 divide-y divide-slate-300">${escadaLeftHtml}</div>
            <div class="col-span-1 bg-red-600"></div>
            <div class="col-span-6 bg-red-600 text-white font-bold text-xl tracking-widest flex items-center justify-center border-l border-red-700">
              ESCADA
            </div>
          </div>
          ${upperBottomHtml}
          <!-- Última fileira: 45, 46, BAR e WC -->
          <div class="grid grid-cols-12">
            <div class="col-span-3">${cell(cfg.upperLastLeft[0], 'left')}</div>
            <div class="col-span-2">${cell(cfg.upperLastLeft[1], 'right')}</div>
            <div class="col-span-2 bg-white border-r border-slate-300 text-red-600 font-bold text-xs flex items-center justify-center">BAR</div>
            <div class="col-span-5 bg-white text-red-600 font-bold text-sm flex items-center justify-center">WC</div>
          </div>
        </div>

        <!-- Separador Piso de Baixo -->
        <div class="bg-slate-100 text-slate-900 text-center py-1.5 font-bold text-xs tracking-wider border-y-2 border-slate-800">
          ${escapeHtml(cfg.lowerTitle)}
        </div>

        <!-- Parte Debaixo (47 a 54) -->
        <div class="divide-y divide-slate-300">${lowerRowsHtml}</div>

        <!-- Rodapé Bagageiro e Geladeira -->
        <div class="grid grid-cols-12 border-t-2 border-slate-800 text-xs font-bold text-slate-900">
          <div class="col-span-6 bg-amber-400 text-center py-2 border-r border-slate-800 tracking-wide">BAGAGEIRO</div>
          <div class="col-span-6 bg-amber-400 text-center py-2 tracking-wide">Geladeira</div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Monta a grade HTML oficial do Carro Leito 43 Lugares (2300/2301).
 */
function buildLeito43Html(model, seatMap, currentResId, isEditingSameBus, selectedSeat) {
  const validSeatsSet = new Set(getBusModelValidSeats(model));
  const cell = (n, align = 'left') =>
    renderSeatCell(n, align, validSeatsSet, seatMap, currentResId, isEditingSameBus, selectedSeat);

  // Lado esquerdo do piso superior (11 linhas, 2 poltronas por linha + selos de TV opcionais)
  const upperLeftHtml = (model.upperRows || []).map((row) => `
    <div class="relative grid grid-cols-2 border-b border-slate-300 last:border-b-0">
      <div>${cell(row.left[0], 'left')}</div>
      <div>${cell(row.left[1], 'right')}</div>
      ${row.tv ? `
        <span class="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-1 py-0.5 rounded bg-white border border-orange-400 text-[8px] font-bold text-slate-800 leading-none shadow-sm">
          TV
        </span>
      ` : ''}
    </div>
  `).join('');

  // Lado direito do piso superior (1 poltrona individual, ESCADA E PORTA e GELADEIRA)
  const upperRightHtml = (model.upperRows || []).map((row) => {
    if (row.rightType === 'label') {
      const cls = row.rightVariant === 'fridge'
        ? 'bg-slate-300 text-red-600'
        : 'bg-red-600 text-white';
      return `
        <div class="border-b border-slate-300 last:border-b-0">
          <div class="h-10 ${cls} font-bold text-[10px] sm:text-xs tracking-wide flex items-center justify-center text-center px-1">
            ${escapeHtml(row.rightLabel)}
          </div>
        </div>
      `;
    }
    return `
      <div class="border-b border-slate-300 last:border-b-0">
        ${cell(row.rightSeat, 'right')}
      </div>
    `;
  }).join('');

  // Piso inferior (4 linhas: 41–43, 45–47, 49–51 e 53–55)
  const lowerLeftHtml = (model.lowerRows || []).map((row) => `
    <div class="grid grid-cols-2 border-b border-slate-300 last:border-b-0">
      <div>${cell(row.left[0], 'left')}</div>
      <div>${cell(row.left[1], 'right')}</div>
    </div>
  `).join('');

  const lowerRightHtml = (model.lowerRows || []).map((row) => `
    <div class="border-b border-slate-300 last:border-b-0">
      ${cell(row.rightSeat, 'right')}
    </div>
  `).join('');

  const verticalCorredor = (compact = false) =>
    ['C', 'O', 'R', 'R', 'E', 'D', 'O', 'R']
      .map((l) => `<span class="${compact ? 'text-[9px] leading-[1.2]' : 'text-xs sm:text-sm leading-relaxed'}">${l}</span>`)
      .join('');

  return `
    <div class="overflow-x-auto">
      <div class="min-w-[520px]">
        <!-- Cabeçalho Principal -->
        <div class="bg-slate-900 text-white text-center py-2 font-bold text-sm tracking-wide border-b border-slate-800">
          ${escapeHtml(model.titulo)} — ${escapeHtml(model.codigo)}
        </div>
        <div class="grid grid-cols-12 bg-slate-100 text-slate-900 text-xs font-bold border-b-2 border-slate-800 text-center">
          <div class="col-span-6 py-1.5 border-r border-slate-300">PISO SUPERIOR</div>
          <div class="col-span-2 py-1.5 border-r border-slate-300 text-[10px] flex items-center justify-center">31 POLTRONAS</div>
          <div class="col-span-4 py-1.5 text-sm tracking-wide">${escapeHtml(model.codigo)}</div>
        </div>

        <!-- Piso Superior (31 Poltronas) -->
        <div class="grid grid-cols-12 items-stretch">
          <div class="col-span-6 flex flex-col">${upperLeftHtml}</div>
          <div class="col-span-2 bg-red-600 text-white font-bold flex flex-col items-center justify-center border-x border-red-700 select-none">
            ${verticalCorredor(false)}
          </div>
          <div class="col-span-4 flex flex-col">${upperRightHtml}</div>
        </div>

        <!-- Separador Piso Inferior -->
        <div class="bg-slate-100 text-slate-900 text-center py-1.5 font-bold text-xs tracking-wider border-y-2 border-slate-800">
          PISO INFERIOR
        </div>
        <div class="grid grid-cols-12 bg-white text-slate-900 text-[11px] font-bold border-b border-slate-300 text-center">
          <div class="col-span-3 py-1 border-r border-slate-300">MOTORISTA</div>
          <div class="col-span-9 py-1">PISO INFERIOR - 12 POLTRONAS</div>
        </div>

        <!-- Faixa Banheiro / TV / Porta -->
        <div class="grid grid-cols-12 border-b border-slate-300 text-xs font-bold">
          <div class="col-span-3 h-10 bg-amber-400 text-red-600 flex items-center justify-center border-r border-slate-300">
            BANHEIRO
          </div>
          <div class="col-span-3 h-10 bg-red-600 flex items-center justify-center">
            <span class="px-1.5 py-0.5 rounded bg-white border border-orange-400 text-[9px] font-bold text-slate-800">TV</span>
          </div>
          <div class="col-span-2 h-10 bg-red-600"></div>
          <div class="col-span-4 h-10 bg-red-600 text-white flex items-center justify-center tracking-widest border-l border-red-700">
            PORTA
          </div>
        </div>

        <!-- Piso Inferior (12 Poltronas: 41–55) -->
        <div class="grid grid-cols-12 items-stretch">
          <div class="col-span-6 flex flex-col">${lowerLeftHtml}</div>
          <div class="col-span-2 bg-red-600 text-white font-bold flex flex-col items-center justify-center border-x border-red-700 select-none">
            ${verticalCorredor(true)}
          </div>
          <div class="col-span-4 flex flex-col">${lowerRightHtml}</div>
        </div>

        <!-- Rodapé Bagageiro / Geladeira / Motor -->
        <div class="grid grid-cols-12 border-t-2 border-slate-800 text-xs font-bold items-stretch">
          <div class="col-span-6 bg-amber-400 text-red-600 flex items-center justify-center py-5 tracking-wider">
            BAGAGEIRO
          </div>
          <div class="col-span-2 flex flex-col bg-amber-400">
            <div class="bg-slate-300 text-red-600 text-[9px] text-center py-1 border-b border-slate-400">GELADEIRA</div>
            <div class="flex-1"></div>
          </div>
          <div class="col-span-4 bg-amber-400 text-slate-900 flex items-center justify-center py-5 tracking-wide">
            BAGAGEIRO
          </div>
        </div>
        <div class="grid grid-cols-12 border-t border-slate-800 text-xs font-bold text-slate-900">
          <div class="col-span-8 bg-orange-300 text-center py-1.5 border-r border-slate-800 tracking-wide">MOTOR</div>
          <div class="col-span-4 bg-amber-400 text-center py-1.5 text-[10px] tracking-wide flex items-center justify-center">ESCADA DO BAGAGEIRO</div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Monta a grade HTML oficial do Ônibus LD – Starline (44 Lugares).
 */
function buildStarline44Html(model, seatMap, currentResId, isEditingSameBus, selectedSeat) {
  const validSeatsSet = new Set(getBusModelValidSeats(model));
  const cell = (n, align = 'left') =>
    renderSeatCell(n, align, validSeatsSet, seatMap, currentResId, isEditingSameBus, selectedSeat);

  // Lado esquerdo: 12 linhas (01–44)
  const leftHtml = (model.rows || []).map((row) => `
    <div class="grid grid-cols-2 border-b border-slate-300 last:border-b-0">
      <div>${cell(row.left[0], 'left')}</div>
      <div>${cell(row.left[1], 'right')}</div>
    </div>
  `).join('');

  // Lado direito: 10 fileiras de poltronas + ESCADA/PORTA (linha 2) + BANHEIRO (linha 12)
  const rightHtml = (model.rows || []).map((row) => {
    if (row.rightType === 'escada_porta') {
      return `
        <div class="border-b border-slate-300 last:border-b-0">
          <div class="grid grid-cols-12 h-10 bg-yellow-300 text-slate-900 font-bold text-[11px] tracking-wide">
            <div class="col-span-8 flex items-center justify-center border-r border-slate-400">ESCADA</div>
            <div class="col-span-4 flex items-center justify-center">PORTA</div>
          </div>
        </div>
      `;
    }
    if (row.rightType === 'label') {
      return `
        <div class="border-b border-slate-300 last:border-b-0">
          <div class="h-10 bg-yellow-300 text-slate-900 font-bold text-xs tracking-wider flex items-center justify-center">
            ${escapeHtml(row.rightLabel)}
          </div>
        </div>
      `;
    }
    return `
      <div class="grid grid-cols-2 border-b border-slate-300 last:border-b-0">
        <div>${cell(row.rightSeats[0], 'left')}</div>
        <div>${cell(row.rightSeats[1], 'right')}</div>
      </div>
    `;
  }).join('');

  const verticalCorredor = ['C', 'O', 'R', 'R', 'E', 'D', 'O', 'R']
    .map((l) => `<span class="text-xs leading-relaxed">${l}</span>`)
    .join('');

  return `
    <div class="overflow-x-auto">
      <div class="min-w-[500px]">
        <div class="bg-slate-900 text-white text-center py-2 font-bold text-sm tracking-wide border-b-2 border-slate-800">
          ${escapeHtml(model.titulo)} (44 LUGARES)
        </div>
        <div class="grid grid-cols-[1fr_42px_1fr] items-stretch">
          <div class="flex flex-col">${leftHtml}</div>
          <div class="bg-yellow-300 text-slate-900 font-bold flex flex-col items-center justify-center border-x border-slate-400 select-none">
            ${verticalCorredor}
          </div>
          <div class="flex flex-col">${rightHtml}</div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Renderiza o painel lateral com os dados da poltrona ocupada clicada (modo visualização).
 */
function renderMapaSeatDetail(selectedSeat, seatMap, viagem) {
  const wrapper = document.getElementById('mapaSeatDetailWrapper');
  const busCol = document.getElementById('busCol');
  const panel = document.getElementById('mapaSeatDetail');
  if (!wrapper || !busCol || !panel) return;

  if (!selectedSeat || !seatMap.has(selectedSeat)) {
    wrapper.classList.add('hidden');
    busCol.classList.remove('lg:col-span-8');
    busCol.classList.add('lg:col-span-12');
    panel.innerHTML = '';
    return;
  }

  wrapper.classList.remove('hidden');
  busCol.classList.remove('lg:col-span-12');
  busCol.classList.add('lg:col-span-8');

  const r = seatMap.get(selectedSeat);
  const cli = clientesService.getById(r.cliente_id);
  const cobrado = getReservaValorCobrado(r);
  const pago = getReservaValorPago(r);
  const busNum = getReservaOnibusNumero(r);

  panel.innerHTML = `
    <div class="space-y-4">
      <div class="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
        <div>
          <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">${escapeHtml(formatOnibusLabel(busNum, viagem))}</span>
          <h4 class="text-2xl font-bold text-slate-900">Poltrona ${formatSeat(selectedSeat)}</h4>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          ${badgePagamento(r.status_pagamento)}
          <button type="button" data-action="fechar-detalhe" title="Fechar detalhes" aria-label="Fechar detalhes" class="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
      </div>

      <div>
        <p class="text-xs text-slate-500 font-medium">Passageiro</p>
        <p class="text-base font-bold text-slate-900">${escapeHtml(cli ? cli.nome : 'Cliente')}</p>
        <div class="flex flex-wrap gap-1.5 mt-2">
          ${cli && cli.rg ? `<span class="text-xs text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-lg">RG: ${escapeHtml(cli.rg)}</span>` : badgeDocPendente('RG pendente')}
          ${cli && cli.cpf ? `<span class="text-xs text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-lg">CPF: ${escapeHtml(cli.cpf)}</span>` : badgeDocPendente('CPF pendente')}
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3 bg-white rounded-xl p-3 border border-slate-200">
        <div>
          <span class="text-[11px] text-slate-500 block">Pago / Cobrado</span>
          <span class="text-sm font-bold text-slate-900 block">${formatCurrency(pago)}</span>
          <span class="text-[11px] text-slate-500">de ${formatCurrency(cobrado)}</span>
        </div>
        <div>
          <span class="text-[11px] text-slate-500 block">Poltronas do cliente</span>
          <span class="text-sm font-semibold text-brand-700">${formatSeats(r)}</span>
        </div>
      </div>

      ${r.descricao_reserva ? `
        <div class="text-xs text-slate-600 bg-white rounded-xl p-3 border border-slate-200">
          <strong class="text-slate-700 block mb-0.5">Descrição / Nota</strong>
          ${escapeHtml(r.descricao_reserva)}
        </div>` : ''
      }

      <div class="pt-1 flex flex-col gap-2">
        <button type="button" data-action="editar-reserva" data-id="${escapeHtml(r.id)}" class="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm transition-colors">
          Editar Reserva / Trocar Poltrona
        </button>
      </div>
    </div>
  `;
}

/**
 * Redesenha o cabeçalho, abas de ônibus, grade do modelo ativo e painel lateral.
 */
function renderMapaOnibus(selectedSeat = null) {
  const v = viagensService.getById(mapaViagemId);
  if (!v) return;

  const vagasInfo = viagensService.getVagasInfo(mapaViagemId);
  const busObj = getViagemOnibusByNumero(v, mapaOnibusNumero);
  mapaOnibusNumero = busObj.numero;
  const model = getBusModel(busObj.modelo_id);
  const busInfo = vagasInfo.porOnibus.find((b) => b.numero === busObj.numero);

  const currentResIdEl = document.getElementById('reservaId');
  const currentResId = mapaSelectMode && currentResIdEl ? (currentResIdEl.value || null) : null;
  const editingReserva = currentResId ? reservasService.getById(currentResId) : null;
  const isEditingSameBus = Boolean(
    editingReserva && getReservaOnibusNumero(editingReserva) === busObj.numero
  );

  const reservasDoOnibus = getReservasDoOnibusVisiveis(mapaViagemId, busObj.numero, vagasInfo);
  const seatMap = new Map();
  reservasDoOnibus.forEach((r) => {
    getReservaSeats(r).forEach((s) => seatMap.set(s, r));
  });

  // Atualiza título, subtítulo e botão de ação
  const tituloEl = document.getElementById('mapaTitulo');
  const subEl = document.getElementById('mapaSub');
  if (tituloEl) {
    tituloEl.textContent = mapaSelectMode
      ? `Selecionar Poltrona(s) — ${v.titulo}`
      : `${model.nome} — ${v.titulo}`;
  }
  if (subEl) {
    const ocupadasNoBus = busInfo ? busInfo.ocupadas : seatMap.size;
    const totalNoBus = busInfo ? busInfo.vagas_totais : model.totalPadrao;
    subEl.textContent = mapaSelectMode
      ? `${formatOnibusLabel(busObj.numero, v, true)} • Clique nas poltronas livres para marcar ou desmarcar (${mapaSelectedSeats.length} selecionada(s)).`
      : `${formatOnibusLabel(busObj.numero, v, true)} • ${ocupadasNoBus}/${totalNoBus} vagas ocupadas (${seatMap.size} poltronas atribuídas) • Valor padrão: ${formatCurrency(v.valor_padrao)}`;
  }
  updateMapaActionButton();

  // Renderiza abas quando a viagem possui mais de 1 ônibus
  const tabsEl = document.getElementById('mapaOnibusTabs');
  if (tabsEl) {
    if (vagasInfo.porOnibus.length > 1) {
      tabsEl.classList.remove('hidden');
      tabsEl.innerHTML = vagasInfo.porOnibus.map((b) => {
        const active = b.numero === busObj.numero;
        const hasPicked = mapaSelectMode && mapaSelectedBus === b.numero && mapaSelectedSeats.length > 0;
        return `
          <button
            type="button"
            data-mapa-bus="${b.numero}"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              active
                ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }"
          >
            Ônibus ${b.numero}${b.identificacao ? ` (${escapeHtml(b.identificacao)})` : ''} • ${escapeHtml(b.modelo_curto)} (${b.ocupadas}/${b.vagas_totais})${hasPicked ? ' ✓' : ''}
          </button>
        `;
      }).join('');
    } else {
      tabsEl.classList.add('hidden');
      tabsEl.innerHTML = '';
    }
  }

  // Renderiza o layout correspondente ao modelo oficial do ônibus
  const busContainer = document.getElementById('busContainer');
  if (!busContainer) return;

  if (model.layoutType === 'dd_54') {
    busContainer.innerHTML = buildDd54Html(model, seatMap, currentResId, isEditingSameBus, selectedSeat);
  } else if (model.layoutType === 'leito_43') {
    busContainer.innerHTML = buildLeito43Html(model, seatMap, currentResId, isEditingSameBus, selectedSeat);
  } else {
    busContainer.innerHTML = buildStarline44Html(model, seatMap, currentResId, isEditingSameBus, selectedSeat);
  }

  renderMapaSeatDetail(mapaSelectMode ? null : selectedSeat, seatMap, v);
}

/**
 * Trata o clique em qualquer poltrona do mapa (modo visualização ou seleção múltipla).
 * @param {number} seatNum - Número da poltrona clicada
 */
function onSeatClick(seatNum) {
  const v = viagensService.getById(mapaViagemId);
  if (!v) return;

  const vagasInfo = viagensService.getVagasInfo(mapaViagemId);
  const currentResIdEl = document.getElementById('reservaId');
  const currentResId = mapaSelectMode && currentResIdEl ? (currentResIdEl.value || null) : null;
  const editingReserva = currentResId ? reservasService.getById(currentResId) : null;
  const isEditingSameBus = Boolean(
    editingReserva && getReservaOnibusNumero(editingReserva) === mapaOnibusNumero
  );

  const reservasDoOnibus = getReservasDoOnibusVisiveis(mapaViagemId, mapaOnibusNumero, vagasInfo);
  const occupied = reservasDoOnibus.find((r) => {
    const isOwnSeat = Boolean(currentResId && isEditingSameBus && r.id === currentResId);
    return !isOwnSeat && getReservaSeats(r).includes(seatNum);
  });

  if (mapaSelectMode) {
    if (occupied) {
      showToast(`A poltrona ${formatSeat(seatNum)} do Ônibus ${mapaOnibusNumero} já está ocupada.`, 'error');
      return;
    }

    // Se havia seleção em outro ônibus e o usuário clicou em uma livre neste, troca o ônibus selecionado
    const baseSeats = mapaSelectedBus === mapaOnibusNumero ? mapaSelectedSeats : [];
    const exists = baseSeats.includes(seatNum);
    const nextSeats = exists
      ? baseSeats.filter((n) => n !== seatNum)
      : [...baseSeats, seatNum].sort((a, b) => a - b);

    mapaSelectedBus = mapaOnibusNumero;
    mapaSelectedSeats = nextSeats;

    document.dispatchEvent(new CustomEvent('turismo:mapaSelectionApplied', {
      detail: { onibusNumero: mapaOnibusNumero, seats: nextSeats }
    }));

    renderMapaOnibus(null);
    return;
  }

  // Modo visualização: poltrona livre abre modal de nova reserva já com ônibus e poltrona definidos
  if (!occupied) {
    closeModal('modalMapaOnibus');
    if (appCtx && typeof appCtx.openReservaModal === 'function') {
      appCtx.openReservaModal(null, mapaViagemId, [seatNum]);
    }
    document.dispatchEvent(new CustomEvent('turismo:reservaPreselectBus', {
      detail: { viagemId: mapaViagemId, onibusNumero: mapaOnibusNumero, seats: [seatNum] }
    }));
    return;
  }

  // Modo visualização: poltrona ocupada abre o painel lateral com detalhes
  renderMapaOnibus(seatNum);
}

/**
 * Inicializa o modal do Mapa de Ônibus e registra todos os ouvintes de eventos.
 * @param {object} ctx - Contexto compartilhado vindo de js/app.js
 */
export function initMapaOnibusUI(ctx) {
  appCtx = ctx;
  const modalRoot = document.getElementById('modalRoot');
  if (!modalRoot) return;

  modalRoot.insertAdjacentHTML('beforeend', `
    <!-- Modal: Mapa de Poltronas do Ônibus (DD 54 / Leito 43 / Starline 44) -->
    <div id="modalMapaOnibus" class="modal-backdrop modal-hidden fixed inset-0 z-[55] bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-4">
      <div class="modal-panel bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <h3 id="mapaTitulo" class="text-base sm:text-lg font-bold text-slate-900 truncate">Planilha DD 54 Lugares</h3>
            <p id="mapaSub" class="text-xs text-slate-500 mt-0.5"></p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button id="btnMapaNovaReserva" type="button" class="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm">+ Nova Reserva</button>
            <button type="button" data-close-modal="modalMapaOnibus" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Fechar mapa">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
        </div>

        <div id="mapaOnibusTabs" class="hidden px-5 py-2.5 bg-slate-50/90 border-b border-slate-100 flex flex-wrap gap-2"></div>

        <div class="px-5 py-2.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded bg-white border border-slate-300"></span> Livre</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded bg-emerald-600"></span> Selecionada</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded bg-brand-600"></span> Ocupada (Pago)</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded bg-amber-500"></span> Ocupada (Sinal)</span>
          <span class="inline-flex items-center gap-1.5"><span class="w-3.5 h-3.5 rounded bg-rose-500"></span> Ocupada (Pendente)</span>
        </div>

        <div class="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div id="busCol" class="lg:col-span-12">
            <div id="busContainer" class="border-2 border-slate-800 rounded-xl overflow-hidden bg-white shadow-sm"></div>
          </div>
          <div id="mapaSeatDetailWrapper" class="hidden lg:col-span-4 bg-slate-50 rounded-2xl border border-slate-200 p-4">
            <div id="mapaSeatDetail"></div>
          </div>
        </div>
      </div>
    </div>
  `);

  // Botão principal do cabeçalho do mapa
  document.getElementById('btnMapaNovaReserva').addEventListener('click', () => {
    if (mapaSelectMode) {
      mapaSelectMode = false;
      closeModal('modalMapaOnibus');
      return;
    }
    const viaId = mapaViagemId;
    const busNum = mapaOnibusNumero;
    closeModal('modalMapaOnibus');
    if (viaId && appCtx && typeof appCtx.openReservaModal === 'function') {
      appCtx.openReservaModal(null, viaId);
      document.dispatchEvent(new CustomEvent('turismo:reservaPreselectBus', {
        detail: { viagemId: viaId, onibusNumero: busNum, seats: [] }
      }));
    }
  });

  // Troca entre abas de ônibus da viagem
  document.getElementById('mapaOnibusTabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-mapa-bus]');
    if (!tab) return;
    const targetBus = parseInt(tab.dataset.mapaBus, 10);
    if (Number.isNaN(targetBus)) return;
    mapaOnibusNumero = targetBus;
    renderMapaOnibus(null);
  });

  // Clique em qualquer poltrona do mapa
  document.getElementById('busContainer').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-seat]');
    if (!btn) return;
    const seatNum = parseInt(btn.dataset.seat, 10);
    if (Number.isNaN(seatNum)) return;
    onSeatClick(seatNum);
  });

  // Ações dentro do painel lateral de detalhes da poltrona
  document.getElementById('mapaSeatDetail').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'fechar-detalhe') {
      renderMapaOnibus(null);
    }
    if (action === 'editar-reserva' && id) {
      closeModal('modalMapaOnibus');
      if (appCtx && typeof appCtx.openReservaModal === 'function') {
        appCtx.openReservaModal(id);
      }
    }
  });

  // Evento vindo do modal de Passageiros para abrir diretamente em uma aba específica
  document.addEventListener('turismo:mapaSelectBus', (e) => {
    const { viagemId, onibusNumero } = e.detail || {};
    if (!viagemId || mapaViagemId !== viagemId) return;
    const targetBus = parseInt(onibusNumero, 10);
    if (!Number.isNaN(targetBus) && targetBus > 0) {
      mapaOnibusNumero = targetBus;
      renderMapaOnibus(null);
    }
  });
}

/**
 * Abre o modal do Mapa de Ônibus para uma viagem específica.
 *
 * @param {string} viagemId - ID da viagem
 * @param {number|null} selectedSeat - Poltrona a destacar no painel lateral (modo visualização)
 * @param {boolean} selectMode - true para seleção múltipla a partir do formulário de Reserva
 * @param {number|null} initialBusNum - Ônibus inicial opcional
 */
export function openMapaOnibusModal(
  viagemId,
  selectedSeat = null,
  selectMode = false,
  initialBusNum = null
) {
  const v = viagensService.getById(viagemId);
  if (!v) {
    showToast('Viagem não encontrada.', 'error');
    return;
  }

  mapaViagemId = viagemId;
  mapaSelectMode = Boolean(selectMode);

  if (mapaSelectMode) {
    const formBusEl = document.getElementById('reservaOnibusNumero');
    const busFromForm = formBusEl && formBusEl.value ? parseInt(formBusEl.value, 10) : null;
    const chosenBus = getViagemOnibusByNumero(v, initialBusNum || busFromForm || 1);
    mapaOnibusNumero = chosenBus.numero;
    mapaSelectedBus = chosenBus.numero;
    mapaSelectedSeats = getSelectedPoltronasFromForm();
  } else {
    const chosenBus = getViagemOnibusByNumero(v, initialBusNum || 1);
    mapaOnibusNumero = chosenBus.numero;
    mapaSelectedBus = null;
    mapaSelectedSeats = [];
  }

  renderMapaOnibus(selectedSeat);
  openModal('modalMapaOnibus');
}