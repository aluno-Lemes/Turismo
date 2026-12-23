import { clientesService } from '../services/clientes.service.js';
import { reservasService } from '../services/reservas.service.js';
import { viagensService } from '../services/viagens.service.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatOnibusLabel,
  formatSeat,
  formatSeats,
  getReservaOnibusNumero,
  getReservaSaldo,
  getReservaSeats,
  getReservaValorCobrado,
  getReservaValorPago,
  getViagemOnibusByNumero
} from '../utils/formatters.js';
import { onlyDigits } from '../utils/masks.js';
import {
  badgeDocPendente,
  badgePagamento,
  closeModal,
  openModal,
  showToast
} from './feedback.js';

let appCtx = null;

function clearReservaFormError() {
  const errBox = document.getElementById('reservaFormError');
  if (!errBox) return;
  errBox.textContent = '';
  errBox.classList.add('hidden');
}

function getSelectedPoltronas() {
  const el = document.getElementById('reservaPoltronas');
  const raw = el ? el.value.trim() : '';
  if (!raw) return [];
  return [...new Set(raw.split(',').map((n) => parseInt(n, 10)).filter((n) => !Number.isNaN(n) && n > 0))].sort((a, b) => a - b);
}

function updatePoltronaUI() {
  const seats = getSelectedPoltronas();
  const badge = document.getElementById('reservaPoltronaBadge');
  const btnClear = document.getElementById('btnLimparPoltrona');
  const busSelect = document.getElementById('reservaOnibusNumero');
  const viaId = document.getElementById('reservaViagemId')?.value;
  const via = viaId ? viagensService.getById(viaId) : null;
  const busNum = busSelect && busSelect.value ? Number(busSelect.value) : 1;

  if (!badge || !btnClear) return;

  if (seats.length > 0) {
    const label = seats.length === 1
      ? `Poltrona ${formatSeat(seats[0])}`
      : `Poltronas ${formatSeats(seats)} (${seats.length})`;
    const busPrefix = via ? `${formatOnibusLabel(busNum, via)} • ` : '';
    badge.innerHTML = `<span class="font-bold text-brand-700">${escapeHtml(busPrefix)}${escapeHtml(label)}</span> <span class="text-xs text-slate-500">selecionada(s)</span>`;
    badge.className = 'flex-1 min-w-[160px] px-3.5 py-2.5 rounded-xl border border-brand-200 bg-brand-50 text-sm text-brand-800';
    btnClear.classList.remove('hidden');
  } else {
    badge.textContent = 'Sem poltrona definida';
    badge.className = 'flex-1 min-w-[160px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600';
    btnClear.classList.add('hidden');
  }
}

function setSelectedPoltronas(seatsArr) {
  const clean = [...new Set((seatsArr || []).map((n) => parseInt(n, 10)).filter((n) => !Number.isNaN(n) && n > 0))].sort((a, b) => a - b);
  const input = document.getElementById('reservaPoltronas');
  if (input) input.value = clean.join(',');
  updatePoltronaUI();
}

function syncPaymentFieldsByStatus() {
  const statusEl = document.getElementById('reservaStatus');
  const cobradoEl = document.getElementById('reservaValorCobrado');
  const pagoEl = document.getElementById('reservaValorPago');
  const pagoWrap = document.getElementById('reservaValorPagoWrap');
  const pagoHint = document.getElementById('reservaValorPagoHint');
  if (!statusEl || !cobradoEl || !pagoEl || !pagoWrap || !pagoHint) return;

  const status = statusEl.value;
  if (status === 'Pago') {
    pagoEl.value = cobradoEl.value || '0';
    pagoEl.readOnly = true;
    pagoEl.classList.add('bg-slate-50', 'text-slate-600');
    pagoHint.textContent = 'Definido automaticamente igual ao valor cobrado.';
  } else if (status === 'Pendente') {
    pagoEl.value = '0';
    pagoEl.readOnly = true;
    pagoEl.classList.add('bg-slate-50', 'text-slate-600');
    pagoHint.textContent = 'Nenhum valor recebido ainda.';
  } else {
    pagoEl.readOnly = false;
    pagoEl.classList.remove('bg-slate-50', 'text-slate-600');
    pagoHint.textContent = 'Informe o valor do sinal já pago pelo cliente.';
  }
}

function populateOnibusSelect(viagemId, selectedBusNum = null) {
  const select = document.getElementById('reservaOnibusNumero');
  if (!select) return;

  if (!viagemId) {
    select.innerHTML = `<option value="">Selecione uma viagem primeiro...</option>`;
    select.disabled = true;
    return;
  }

  const info = viagensService.getVagasInfo(viagemId);
  const v = viagensService.getById(viagemId);
  const targetBus = getViagemOnibusByNumero(v, selectedBusNum || 1).numero;

  select.disabled = false;
  select.innerHTML = info.porOnibus.map((b) => `
    <option value="${b.numero}" ${b.numero === targetBus ? 'selected' : ''}>
      Ônibus ${b.numero}${b.identificacao ? ` (${escapeHtml(b.identificacao)})` : ''} — ${escapeHtml(b.modelo_curto)} (${b.disponiveis} livres de ${b.vagas_totais})
    </option>
  `).join('');
  select.value = String(targetBus);
}

function updateReservaVagasInfo() {
  const viaId = document.getElementById('reservaViagemId')?.value;
  const busSelect = document.getElementById('reservaOnibusNumero');
  const infoEl = document.getElementById('reservaVagasInfo');
  if (!infoEl) return;

  if (!viaId) {
    infoEl.textContent = '';
    return;
  }

  const v = viagensService.getById(viaId);
  const info = viagensService.getVagasInfo(viaId);
  const busNum = busSelect && busSelect.value ? Number(busSelect.value) : 1;
  const busInfo = info.porOnibus.find((b) => b.numero === busNum);

  if (busInfo) {
    infoEl.textContent = `Valor padrão: ${formatCurrency(v.valor_padrao)} • Ônibus ${busInfo.numero}: ${busInfo.disponiveis} de ${busInfo.vagas_totais} livre(s) • Total da viagem: ${info.disponiveis}/${info.totais}`;
  } else {
    infoEl.textContent = `Valor padrão: ${formatCurrency(v.valor_padrao)} • Vagas disponíveis: ${info.disponiveis} de ${info.totais}`;
  }
}

function onReservaViagemChange(preselectedSeats = null, preselectedBusNum = null) {
  const viaId = document.getElementById('reservaViagemId').value;
  const resId = document.getElementById('reservaId').value || null;

  if (!viaId) {
    populateOnibusSelect('');
    setSelectedPoltronas([]);
    updateReservaVagasInfo();
    return;
  }

  const v = viagensService.getById(viaId);
  populateOnibusSelect(viaId, preselectedBusNum);

  if (preselectedSeats && preselectedSeats.length > 0) {
    setSelectedPoltronas(preselectedSeats);
  } else {
    setSelectedPoltronas([]);
  }

  updateReservaVagasInfo();

  if (!resId && v) {
    document.getElementById('reservaValorCobrado').value = v.valor_padrao;
    syncPaymentFieldsByStatus();
  }
}

/**
 * Monta a view de Reservas, injeta o modal de vínculo (cliente ↔ viagem ↔ ônibus ↔ poltronas)
 * e registra os ouvintes de eventos.
 */
export function initReservasUI(ctx) {
  appCtx = ctx;
  const sec = document.getElementById('view-reservas');
  const modalRoot = document.getElementById('modalRoot');
  if (!sec || !modalRoot) return;

  sec.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="flex flex-col sm:flex-row gap-3 flex-1">
        <div class="relative flex-1 max-w-md">
          <svg class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"/></svg>
          <input id="reservaSearch" type="text" placeholder="Buscar por cliente, RG, CPF ou viagem..." class="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 text-sm transition" />
        </div>
        <select id="reservaStatusFilter" class="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30">
          <option value="Todos">Todos os pagamentos</option>
          <option value="Pago">Pago</option>
          <option value="Sinal">Sinal</option>
          <option value="Pendente">Pendente</option>
        </select>
      </div>
      <button id="btnNovaReserva" type="button" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium shadow-sm transition-colors">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
        Vincular Cliente à Viagem
      </button>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th class="px-5 py-3.5">Cliente</th>
              <th class="px-4 py-3.5">Viagem / Ônibus / Poltrona</th>
              <th class="px-4 py-3.5">Cobrado / Pago</th>
              <th class="px-4 py-3.5">Pagamento</th>
              <th class="px-4 py-3.5">Descrição / Nota</th>
              <th class="px-4 py-3.5">Data</th>
              <th class="px-5 py-3.5 text-right">Ações</th>
            </tr>
          </thead>
          <tbody id="reservasTableBody" class="divide-y divide-slate-100 text-sm"></tbody>
        </table>
      </div>
    </div>
  `;

  modalRoot.insertAdjacentHTML('beforeend', `
    <!-- Modal: Nova / Editar Reserva -->
    <div id="modalReserva" class="modal-backdrop modal-hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div class="modal-panel bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 id="modalReservaTitle" class="text-lg font-bold text-slate-900">Nova Reserva</h3>
          <button type="button" data-close-modal="modalReserva" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Fechar reserva">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <form id="formReserva" class="p-6 space-y-4">
          <input type="hidden" id="reservaId" />
          <div>
            <label for="reservaClienteId" class="block text-xs font-semibold text-slate-700 mb-1.5">Cliente (apenas ativos para novas reservas) *</label>
            <select id="reservaClienteId" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"></select>
          </div>
          <div>
            <label for="reservaViagemId" class="block text-xs font-semibold text-slate-700 mb-1.5">Viagem *</label>
            <select id="reservaViagemId" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"></select>
          </div>
          <div>
            <label for="reservaOnibusNumero" class="block text-xs font-semibold text-slate-700 mb-1.5">Ônibus *</label>
            <select id="reservaOnibusNumero" required disabled class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"></select>
            <p id="reservaVagasInfo" class="text-[11px] text-slate-500 mt-1"></p>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">Poltrona(s) no ônibus <span class="text-slate-400 font-normal">(opcional — você pode escolher mais de uma)</span></label>
            <input type="hidden" id="reservaPoltronas" />
            <div class="flex flex-wrap items-center gap-2">
              <div id="reservaPoltronaBadge" class="flex-1 min-w-[160px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600">
                Sem poltrona definida
              </div>
              <button type="button" id="btnEscolherPoltronaMapa" class="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm transition-colors shrink-0">
                Escolher no Mapa
              </button>
              <button type="button" id="btnLimparPoltrona" class="hidden px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors shrink-0">
                Limpar
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="reservaValorCobrado" class="block text-xs font-semibold text-slate-700 mb-1.5">Valor cobrado / total (R$) *</label>
              <input id="reservaValorCobrado" type="number" step="0.01" min="0" required placeholder="0.00" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
            <div>
              <label for="reservaStatus" class="block text-xs font-semibold text-slate-700 mb-1.5">Status do pagamento *</label>
              <select id="reservaStatus" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">
                <option value="Pago">Pago</option>
                <option value="Sinal">Sinal (Parcial)</option>
                <option value="Pendente">Pendente</option>
              </select>
            </div>
          </div>
          <div id="reservaValorPagoWrap">
            <label for="reservaValorPago" class="block text-xs font-semibold text-slate-700 mb-1.5">Valor já pago (R$)</label>
            <input id="reservaValorPago" type="number" step="0.01" min="0" placeholder="0.00" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            <p id="reservaValorPagoHint" class="text-[11px] text-slate-500 mt-1"></p>
          </div>

          <div>
            <label for="reservaDescricao" class="block text-xs font-semibold text-slate-700 mb-1.5">Descrição / observação da reserva</label>
            <textarea id="reservaDescricao" rows="2" placeholder="Ex: Pagou via Pix, embarque no ponto B..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"></textarea>
          </div>
          <div id="reservaFormError" role="alert" class="hidden text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"></div>
          <div class="pt-2 flex items-center justify-end gap-2.5">
            <button type="button" data-close-modal="modalReserva" class="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
            <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm">Salvar Reserva</button>
          </div>
        </form>
      </div>
    </div>
  `);

  document.getElementById('reservaSearch').addEventListener('input', renderReservas);
  document.getElementById('reservaStatusFilter').addEventListener('change', renderReservas);
  document.getElementById('btnNovaReserva').addEventListener('click', () => openReservaModal());

  document.getElementById('reservaViagemId').addEventListener('change', () => {
    onReservaViagemChange();
  });

  document.getElementById('reservaOnibusNumero').addEventListener('change', () => {
    // Ao trocar manualmente de ônibus no formulário, limpa poltronas antigas para evitar conflito de layout
    setSelectedPoltronas([]);
    updateReservaVagasInfo();
  });

  document.getElementById('btnLimparPoltrona').addEventListener('click', () => setSelectedPoltronas([]));
  document.getElementById('btnEscolherPoltronaMapa').addEventListener('click', () => {
    const viaId = document.getElementById('reservaViagemId').value;
    if (!viaId) {
      showToast('Selecione uma viagem primeiro para abrir o mapa.', 'error');
      return;
    }
    if (appCtx && typeof appCtx.openMapaOnibusModal === 'function') {
      appCtx.openMapaOnibusModal(viaId, null, true);
    }
  });

  document.getElementById('reservaStatus').addEventListener('change', syncPaymentFieldsByStatus);
  document.getElementById('reservaValorCobrado').addEventListener('input', () => {
    if (document.getElementById('reservaStatus').value === 'Pago') {
      syncPaymentFieldsByStatus();
    }
  });

  const formReserva = document.getElementById('formReserva');
  formReserva.addEventListener('submit', saveReserva);
  formReserva.addEventListener('input', clearReservaFormError);
  formReserva.addEventListener('change', clearReservaFormError);

  sec.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="editar-reserva"]');
    if (!btn) return;
    openReservaModal(btn.dataset.id);
  });

  // Sincronização limpa vindas do mapa de poltronas (troca de aba ou clique em assento livre)
  document.addEventListener('turismo:mapaSelectionApplied', (e) => {
    const { onibusNumero, seats } = e.detail || {};
    const busSelect = document.getElementById('reservaOnibusNumero');
    if (busSelect && onibusNumero) {
      busSelect.value = String(onibusNumero);
    }
    setSelectedPoltronas(seats || []);
    updateReservaVagasInfo();
  });

  document.addEventListener('turismo:reservaPreselectBus', (e) => {
    const { viagemId, onibusNumero, seats } = e.detail || {};
    if (!viagemId) return;
    populateOnibusSelect(viagemId, onibusNumero);
    if (Array.isArray(seats) && seats.length > 0) {
      setSelectedPoltronas(seats);
    }
    updateReservaVagasInfo();
    updatePoltronaUI();
  });
}

export function renderReservas() {
  const q = (document.getElementById('reservaSearch')?.value || '').trim().toLowerCase();
  const qDigits = onlyDigits(q);
  const statusFilter = document.getElementById('reservaStatusFilter')?.value || 'Todos';

  let list = reservasService.getAll();
  if (statusFilter !== 'Todos') list = list.filter((r) => r.status_pagamento === statusFilter);

  if (q) {
    list = list.filter((r) => {
      const cli = clientesService.getById(r.cliente_id);
      const via = viagensService.getById(r.viagem_id);
      const textMatch =
        (cli && (
          cli.nome.toLowerCase().includes(q) ||
          (cli.rg && cli.rg.toLowerCase().includes(q)) ||
          (cli.cpf && cli.cpf.toLowerCase().includes(q))
        )) ||
        (via && via.titulo.toLowerCase().includes(q));
      const digitsMatch = qDigits.length > 0 && cli && (
        onlyDigits(cli.rg).includes(qDigits) ||
        onlyDigits(cli.cpf).includes(qDigits)
      );
      return textMatch || digitsMatch;
    });
  }

  const tbody = document.getElementById('reservasTableBody');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="px-5 py-10 text-center text-slate-500">Nenhuma reserva encontrada.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((r) => {
    const cli = clientesService.getById(r.cliente_id);
    const via = viagensService.getById(r.viagem_id);
    const seats = getReservaSeats(r);
    const busNum = getReservaOnibusNumero(r);
    const cobrado = getReservaValorCobrado(r);
    const pago = getReservaValorPago(r);
    const saldo = getReservaSaldo(r);

    return `
      <tr class="hover:bg-slate-50/70 transition-colors">
        <td class="px-5 py-3.5">
          <p class="font-semibold text-slate-900">${escapeHtml(cli ? cli.nome : 'Cliente')}</p>
          <div class="flex flex-wrap gap-1 mt-1">
            ${cli && cli.rg ? `<span class="text-xs text-slate-500">RG: ${escapeHtml(cli.rg)}</span>` : badgeDocPendente('RG pendente')}
            ${cli && cli.cpf ? `<span class="text-xs text-slate-500">• CPF: ${escapeHtml(cli.cpf)}</span>` : badgeDocPendente('CPF pendente')}
          </div>
        </td>
        <td class="px-4 py-3.5">
          <p class="font-medium text-slate-700">${escapeHtml(via ? via.titulo : 'Viagem')}</p>
          <div class="flex flex-wrap items-center gap-1.5 mt-1">
            <span class="inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">${escapeHtml(formatOnibusLabel(busNum, via))}</span>
            ${seats.length > 0 ? `<span class="inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200/70">Polt. ${formatSeats(seats)}</span>` : ''}
          </div>
        </td>
        <td class="px-4 py-3.5 whitespace-nowrap">
          <span class="font-semibold text-slate-900 block">${formatCurrency(pago)}</span>
          <span class="text-[11px] text-slate-500">de ${formatCurrency(cobrado)}</span>
          ${saldo > 0 ? `<span class="block text-[11px] font-semibold text-amber-600">Falta ${formatCurrency(saldo)}</span>` : ''}
        </td>
        <td class="px-4 py-3.5">${badgePagamento(r.status_pagamento)}</td>
        <td class="px-4 py-3.5 text-xs text-slate-600 max-w-[240px]">${escapeHtml(r.descricao_reserva || '-')}</td>
        <td class="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">${formatDate(r.data_reserva)}</td>
        <td class="px-5 py-3.5 text-right">
          <button type="button" data-action="editar-reserva" data-id="${escapeHtml(r.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors">Editar</button>
        </td>
      </tr>
    `;
  }).join('');
}

export function openReservaModal(reservaId = null, preselectedViagemId = null, preselectedSeat = null) {
  const form = document.getElementById('formReserva');
  if (!form) return;

  form.reset();
  document.getElementById('reservaId').value = reservaId || '';
  clearReservaFormError();

  const cliSelect = document.getElementById('reservaClienteId');
  const viaSelect = document.getElementById('reservaViagemId');

  const clientesList = reservaId
    ? clientesService.getAll()
    : clientesService.getAll().filter((c) => c.ativo);

  cliSelect.innerHTML = `<option value="">Selecione um cliente...</option>` +
    clientesList.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.nome)} — ${c.cpf ? `CPF ${escapeHtml(c.cpf)}` : 'Doc. pendente'}${!c.ativo ? ' (Inativo)' : ''}</option>`).join('');

  const viagensList = viagensService.getAll();
  viaSelect.innerHTML = `<option value="">Selecione uma viagem...</option>` +
    viagensList.map((v) => {
      const info = viagensService.getVagasInfo(v.id);
      return `<option value="${escapeHtml(v.id)}">${escapeHtml(v.titulo)} (${info.qtdOnibus} ônibus • ${info.disponiveis} livres)</option>`;
    }).join('');

  const initialSeats = Array.isArray(preselectedSeat)
    ? preselectedSeat
    : (preselectedSeat ? [preselectedSeat] : null);

  if (reservaId) {
    const r = reservasService.getById(reservaId);
    if (!r) {
      showToast('Reserva não encontrada.', 'error');
      return;
    }
    const busNum = getReservaOnibusNumero(r);
    document.getElementById('modalReservaTitle').textContent = 'Editar Reserva';
    cliSelect.value = r.cliente_id;
    cliSelect.disabled = true;
    viaSelect.value = r.viagem_id;
    populateOnibusSelect(r.viagem_id, busNum);
    setSelectedPoltronas(getReservaSeats(r));
    updateReservaVagasInfo();

    document.getElementById('reservaValorCobrado').value = getReservaValorCobrado(r);
    document.getElementById('reservaStatus').value = r.status_pagamento || 'Pendente';
    document.getElementById('reservaValorPago').value = getReservaValorPago(r);
    syncPaymentFieldsByStatus();
    document.getElementById('reservaDescricao').value = r.descricao_reserva || '';
  } else {
    document.getElementById('modalReservaTitle').textContent = 'Nova Reserva (Vínculo)';
    cliSelect.disabled = false;
    document.getElementById('reservaStatus').value = 'Pago';
    if (preselectedViagemId) {
      viaSelect.value = preselectedViagemId;
      onReservaViagemChange(initialSeats, 1);
    } else {
      populateOnibusSelect('');
      setSelectedPoltronas([]);
      document.getElementById('reservaVagasInfo').textContent = '';
      syncPaymentFieldsByStatus();
    }
  }

  openModal('modalReserva');
}

function saveReserva(e) {
  e.preventDefault();
  clearReservaFormError();

  const id = document.getElementById('reservaId').value;
  const payload = {
    cliente_id: document.getElementById('reservaClienteId').value,
    viagem_id: document.getElementById('reservaViagemId').value,
    onibus_numero: document.getElementById('reservaOnibusNumero').value,
    poltronas: getSelectedPoltronas(),
    valor_cobrado: document.getElementById('reservaValorCobrado').value,
    valor_pago: document.getElementById('reservaValorPago').value,
    status_pagamento: document.getElementById('reservaStatus').value,
    descricao_reserva: document.getElementById('reservaDescricao').value
  };

  const errBox = document.getElementById('reservaFormError');
  try {
    if (id) {
      reservasService.update(id, payload);
      showToast('Reserva atualizada com sucesso!');
    } else {
      reservasService.create(payload);
      showToast('Reserva criada com sucesso!');
    }
    closeModal('modalReserva');
    if (appCtx && typeof appCtx.renderCurrentView === 'function') {
      appCtx.renderCurrentView();
    } else {
      renderReservas();
    }
  } catch (err) {
    if (errBox) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  }
}