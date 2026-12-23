import { DEFAULT_BUS_MODEL_ID, getBusModel, getBusModelsList, TRIP_STATUS_BADGE } from '../config.js';
import { clientesService } from '../services/clientes.service.js';
import { reservasService } from '../services/reservas.service.js';
import { viagensService } from '../services/viagens.service.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatOnibusLabel,
  formatSeats,
  getReservaOnibusNumero,
  getReservaSeats,
  getReservaValorCobrado,
  getReservaValorPago
} from '../utils/formatters.js';
import {
  badgeDocPendente,
  badgePagamento,
  closeModal,
  openModal,
  showToast
} from './feedback.js';

let viagemFilter = 'Todas';
let passageirosViagemId = null;
let passageirosOnibusFilter = 'todos';
let modalOnibusDraft = [];
let editingViagemId = null;
let appCtx = null;

function badgeViagemStatus(status) {
  const cls = TRIP_STATUS_BADGE[status] || 'bg-slate-100 text-slate-600 border-slate-200';
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}">${escapeHtml(status)}</span>`;
}

function getNextBusNumber() {
  const nums = modalOnibusDraft.map((o) => Number(o.numero) || 0);
  return nums.length > 0 ? Math.max(...nums) + 1 : 1;
}

function clearViagemFormError() {
  const errBox = document.getElementById('viagemFormError');
  if (!errBox) return;
  errBox.textContent = '';
  errBox.classList.add('hidden');
}

function renderOnibusDraftList() {
  const container = document.getElementById('viagemOnibusList');
  const totalEl = document.getElementById('viagemTotalVagasAuto');
  if (!container || !totalEl) return;

  const models = getBusModelsList();
  const reservasExistentes = editingViagemId ? viagensService.getVagasInfo(editingViagemId).porOnibus : [];
  const usoMap = new Map(reservasExistentes.map((b) => [b.numero, b]));

  container.innerHTML = modalOnibusDraft.map((bus, idx) => {
    const model = getBusModel(bus.modelo_id);
    const uso = usoMap.get(bus.numero);
    const temReservas = uso && uso.reservasCount > 0;
    const canRemove = modalOnibusDraft.length > 1;

    return `
      <div data-bus-row="${idx}" class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-bold bg-slate-800 text-white shrink-0">Ônibus ${bus.numero}</span>
            <span class="text-xs font-semibold text-slate-600">${model.totalPadrao} vagas</span>
            ${temReservas ? `<span class="text-[11px] font-semibold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded-full">${uso.ocupadas} ocup.</span>` : ''}
          </div>
          <button
            type="button"
            data-action="remover-onibus"
            data-index="${idx}"
            ${!canRemove ? 'disabled title="A viagem precisa ter pelo menos 1 ônibus"' : ''}
            class="px-2 py-1 rounded-lg text-xs font-semibold transition-colors ${
              canRemove
                ? 'text-rose-700 bg-rose-50 hover:bg-rose-100'
                : 'text-slate-300 bg-slate-100 cursor-not-allowed'
            }"
          >Remover</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 mb-1">Modelo do ônibus</label>
            <select data-bus-field="modelo_id" data-index="${idx}" class="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">
              ${models.map((m) => `
                <option value="${escapeHtml(m.id)}" ${m.id === bus.modelo_id ? 'selected' : ''}>
                  ${escapeHtml(m.nome)} — ${m.totalPadrao} lugares
                </option>
              `).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-semibold text-slate-600 mb-1">Identificação <span class="text-slate-400 font-normal">(opcional: placa/apelido)</span></label>
            <input type="text" data-bus-field="identificacao" data-index="${idx}" value="${escapeHtml(bus.identificacao || '')}" placeholder="Ex: Leito Turismo / ABC-1234" class="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
          </div>
        </div>
      </div>
    `;
  }).join('');

  const totalVagas = modalOnibusDraft.reduce((acc, o) => acc + getBusModel(o.modelo_id).totalPadrao, 0);
  totalEl.textContent = `${modalOnibusDraft.length} ônibus • ${totalVagas} vagas no total`;
}

/**
 * Monta a view de Viagens, injeta os modais de CRUD e lista de passageiros e registra eventos.
 */
export function initViagensUI(ctx) {
  appCtx = ctx;
  const sec = document.getElementById('view-viagens');
  const modalRoot = document.getElementById('modalRoot');
  if (!sec || !modalRoot) return;

  sec.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl self-start">
        <button type="button" data-vfilter="Todas" class="vfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition">Todas</button>
        <button type="button" data-vfilter="Ativa" class="vfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition">Ativas</button>
        <button type="button" data-vfilter="Finalizada" class="vfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition">Finalizadas</button>
        <button type="button" data-vfilter="Cancelada" class="vfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition">Canceladas</button>
      </div>
      <button id="btnNovaViagem" type="button" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium shadow-sm transition-colors">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
        Nova Viagem
      </button>
    </div>
    <div id="viagensGrid" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"></div>
  `;

  modalRoot.insertAdjacentHTML('beforeend', `
    <!-- Modal: Criar / Editar Viagem -->
    <div id="modalViagem" class="modal-backdrop modal-hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div class="modal-panel bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 id="modalViagemTitle" class="text-lg font-bold text-slate-900">Nova Viagem</h3>
          <button type="button" data-close-modal="modalViagem" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Fechar modal">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <form id="formViagem" class="p-6 space-y-4">
          <input type="hidden" id="viagemId" />
          <div>
            <label for="viagemTitulo" class="block text-xs font-semibold text-slate-700 mb-1.5">Título da viagem *</label>
            <input id="viagemTitulo" type="text" required placeholder="Ex: Feriado em Foz do Iguaçu" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
          </div>
          <div>
            <label for="viagemRota" class="block text-xs font-semibold text-slate-700 mb-1.5">Rota *</label>
            <input id="viagemRota" type="text" required placeholder="Ex: Londrina → Foz do Iguaçu → Cataratas" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="viagemSaida" class="block text-xs font-semibold text-slate-700 mb-1.5">Data de saída *</label>
              <input id="viagemSaida" type="date" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
            <div>
              <label for="viagemRetorno" class="block text-xs font-semibold text-slate-700 mb-1.5">Data de retorno *</label>
              <input id="viagemRetorno" type="date" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="viagemValor" class="block text-xs font-semibold text-slate-700 mb-1.5">Valor padrão por passageiro (R$) *</label>
              <input id="viagemValor" type="number" step="0.01" min="0" required placeholder="850.00" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
            <div>
              <label for="viagemStatus" class="block text-xs font-semibold text-slate-700 mb-1.5">Status</label>
              <select id="viagemStatus" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">
                <option value="Ativa">Ativa</option>
                <option value="Finalizada">Finalizada</option>
                <option value="Cancelada">Cancelada</option>
              </select>
            </div>
          </div>

          <!-- Configuração de Modelos e Quantidade de Ônibus -->
          <div class="border border-slate-200 rounded-2xl p-4 space-y-3 bg-white">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 class="text-xs font-bold text-slate-800 uppercase tracking-wider">Ônibus da Viagem</h4>
                <p id="viagemTotalVagasAuto" class="text-xs font-semibold text-brand-700 mt-0.5">1 ônibus • 54 vagas no total</p>
              </div>
              <button id="btnAddOnibusViagem" type="button" class="px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-slate-800 hover:bg-slate-900 transition-colors">
                + Adicionar Ônibus
              </button>
            </div>
            <div id="viagemOnibusList" class="space-y-2.5"></div>
            <p class="text-[11px] text-slate-500">
              Todos os 3 modelos estão configurados com as planilhas oficiais: <strong>DD 54</strong>, <strong>Carro Leito 43 (2300/2301)</strong> e <strong>LD – Starline 44</strong>.
            </p>
          </div>

          <div>
            <label for="viagemDescricao" class="block text-xs font-semibold text-slate-700 mb-1.5">Descrição e o que está incluso</label>
            <textarea id="viagemDescricao" rows="2" placeholder="Ônibus leito, hotel com café da manhã, guia credenciado..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"></textarea>
          </div>
          <div id="viagemFormError" role="alert" class="hidden text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"></div>
          <div class="pt-2 flex items-center justify-end gap-2.5">
            <button type="button" data-close-modal="modalViagem" class="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
            <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm">Salvar Viagem</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Lista de Passageiros da Viagem -->
    <div id="modalPassageiros" class="modal-backdrop modal-hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div class="modal-panel bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <h3 id="passageirosTitulo" class="text-lg font-bold text-slate-900 truncate">Lista de Passageiros</h3>
            <p id="passageirosSub" class="text-xs text-slate-500 mt-0.5"></p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button id="btnOpenMapaFromPassageiros" type="button" class="px-3.5 py-2 rounded-xl text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 transition-colors">Mapa do Ônibus</button>
            <button id="btnAddPassageiro" type="button" class="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm">+ Adicionar Passageiro</button>
            <button type="button" data-close-modal="modalPassageiros" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Fechar passageiros">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
        </div>
        <div id="passageirosOnibusTabs" class="hidden px-6 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-2"></div>
        <div id="passageirosBody" class="p-6 overflow-y-auto"></div>
      </div>
    </div>
  `);

  document.getElementById('btnNovaViagem').addEventListener('click', () => openViagemModal());

  const formViagem = document.getElementById('formViagem');
  formViagem.addEventListener('submit', saveViagem);
  formViagem.addEventListener('input', clearViagemFormError);
  formViagem.addEventListener('change', clearViagemFormError);

  document.getElementById('btnAddOnibusViagem').addEventListener('click', () => {
    modalOnibusDraft.push({
      numero: getNextBusNumber(),
      modelo_id: DEFAULT_BUS_MODEL_ID,
      identificacao: ''
    });
    clearViagemFormError();
    renderOnibusDraftList();
  });

  const busListEl = document.getElementById('viagemOnibusList');
  busListEl.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('[data-action="remover-onibus"]');
    if (!removeBtn || removeBtn.disabled) return;
    const idx = parseInt(removeBtn.dataset.index, 10);
    if (modalOnibusDraft.length <= 1 || Number.isNaN(idx)) return;
    modalOnibusDraft.splice(idx, 1);
    clearViagemFormError();
    renderOnibusDraftList();
  });
  busListEl.addEventListener('change', (e) => {
    const el = e.target.closest('[data-bus-field]');
    if (!el) return;
    const idx = parseInt(el.dataset.index, 10);
    const field = el.dataset.busField;
    if (modalOnibusDraft[idx]) {
      modalOnibusDraft[idx][field] = el.value;
      if (field === 'modelo_id') renderOnibusDraftList();
    }
  });
  busListEl.addEventListener('input', (e) => {
    const el = e.target.closest('[data-bus-field="identificacao"]');
    if (!el) return;
    const idx = parseInt(el.dataset.index, 10);
    if (modalOnibusDraft[idx]) {
      modalOnibusDraft[idx].identificacao = el.value;
    }
  });

  sec.addEventListener('click', (e) => {
    const filterBtn = e.target.closest('[data-vfilter]');
    if (filterBtn) {
      viagemFilter = filterBtn.dataset.vfilter;
      renderViagens();
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'mapa') {
      if (appCtx && typeof appCtx.openMapaOnibusModal === 'function') {
        appCtx.openMapaOnibusModal(id, null, false);
      }
    }
    if (action === 'passageiros') openPassageirosModal(id);
    if (action === 'editar') openViagemModal(id);
  });

  document.getElementById('passageirosOnibusTabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-pass-bus]');
    if (!tab || !passageirosViagemId) return;
    passageirosOnibusFilter = tab.dataset.passBus;
    openPassageirosModal(passageirosViagemId, passageirosOnibusFilter);
  });

  document.getElementById('passageirosBody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="editar-reserva"]');
    if (!btn) return;
    closeModal('modalPassageiros');
    if (appCtx && typeof appCtx.openReservaModal === 'function') {
      appCtx.openReservaModal(btn.dataset.id);
    }
  });
}

/**
 * Renderiza a grade de viagens com quantidade e resumo por ônibus.
 */
export function renderViagens() {
  document.querySelectorAll('.vfilter-btn').forEach((btn) => {
    const active = btn.dataset.vfilter === viagemFilter;
    btn.className = `vfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
      active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
    }`;
  });

  let list = viagensService.getAll();
  if (viagemFilter !== 'Todas') list = list.filter((v) => v.status === viagemFilter);

  const grid = document.getElementById('viagensGrid');
  if (!grid) return;

  if (list.length === 0) {
    grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">Nenhuma viagem encontrada para este filtro.</div>`;
    return;
  }

  grid.innerHTML = list.map((v) => {
    const info = viagensService.getVagasInfo(v.id);
    const busLabel = info.qtdOnibus === 1 ? '1 ônibus' : `${info.qtdOnibus} ônibus`;

    return `
      <article class="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden hover:shadow-md transition-shadow">
        <div class="p-5 flex-1 flex flex-col">
          <div class="flex items-start justify-between gap-2 mb-2">
            <h3 class="font-bold text-slate-900 text-base leading-snug">${escapeHtml(v.titulo)}</h3>
            <div class="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
              ${badgeViagemStatus(v.status)}
              <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">${escapeHtml(busLabel)}</span>
            </div>
          </div>

          <p class="text-xs text-slate-500 mb-3 flex items-start gap-1.5">
            <svg class="w-4 h-4 text-slate-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
            <span>${escapeHtml(v.rota)}</span>
          </p>

          <p class="text-xs text-slate-600 line-clamp-2 mb-3">${escapeHtml(v.descricao || 'Sem descrição adicional.')}</p>

          <!-- Resumo dos ônibus da viagem -->
          <div class="flex flex-wrap gap-1.5 mb-4">
            ${info.porOnibus.map((b) => `
              <span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-slate-50 text-slate-700 border border-slate-200">
                <strong class="text-slate-900">Ônibus ${b.numero}:</strong>
                ${escapeHtml(b.modelo_curto)}${b.identificacao ? ` (${escapeHtml(b.identificacao)})` : ''}
                <span class="text-brand-700 font-semibold">${b.ocupadas}/${b.vagas_totais}</span>
              </span>
            `).join('')}
          </div>

          <div class="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs mb-4 mt-auto">
            <div>
              <span class="text-slate-400 block">Período</span>
              <span class="font-semibold text-slate-800">${formatDate(v.data_saida)} – ${formatDate(v.data_retorno)}</span>
            </div>
            <div class="text-right">
              <span class="text-slate-400 block">Valor padrão</span>
              <span class="font-bold text-slate-900 text-sm">${formatCurrency(v.valor_padrao)}</span>
            </div>
          </div>

          <div>
            <div class="flex justify-between text-xs mb-1.5">
              <span class="font-medium text-slate-600">Vagas ocupadas (total)</span>
              <span class="font-bold ${info.disponiveis === 0 ? 'text-rose-600' : 'text-slate-900'}">${info.ocupadas} / ${info.totais} <span class="font-normal text-slate-500">(${info.disponiveis} livres)</span></span>
            </div>
            <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full rounded-full ${info.disponiveis === 0 ? 'bg-rose-500' : 'bg-brand-600'}" style="width:${info.pct}%"></div>
            </div>
          </div>
        </div>
        <div class="px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <button type="button" data-action="mapa" data-id="${escapeHtml(v.id)}" class="py-2 px-3 rounded-xl text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm transition-colors">Mapa do Ônibus</button>
          <button type="button" data-action="passageiros" data-id="${escapeHtml(v.id)}" class="flex-1 py-2 px-3 rounded-xl text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 transition-colors">Passageiros</button>
          <button type="button" data-action="editar" data-id="${escapeHtml(v.id)}" class="py-2 px-3 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors">Editar</button>
        </div>
      </article>
    `;
  }).join('');
}

export function openViagemModal(id = null) {
  const form = document.getElementById('formViagem');
  if (!form) return;

  form.reset();
  editingViagemId = id || null;
  document.getElementById('viagemId').value = id || '';
  clearViagemFormError();

  if (id) {
    const v = viagensService.getById(id);
    if (!v) {
      showToast('Viagem não encontrada.', 'error');
      return;
    }
    document.getElementById('modalViagemTitle').textContent = 'Editar Viagem';
    document.getElementById('viagemTitulo').value = v.titulo || '';
    document.getElementById('viagemRota').value = v.rota || '';
    document.getElementById('viagemSaida').value = v.data_saida || '';
    document.getElementById('viagemRetorno').value = v.data_retorno || '';
    document.getElementById('viagemValor').value = v.valor_padrao;
    document.getElementById('viagemStatus').value = v.status || 'Ativa';
    document.getElementById('viagemDescricao').value = v.descricao || '';
    modalOnibusDraft = viagensService.getOnibusList(id).map((o) => ({
      numero: o.numero,
      modelo_id: o.modelo_id,
      identificacao: o.identificacao || ''
    }));
  } else {
    document.getElementById('modalViagemTitle').textContent = 'Nova Viagem';
    document.getElementById('viagemStatus').value = 'Ativa';
    modalOnibusDraft = [
      { numero: 1, modelo_id: DEFAULT_BUS_MODEL_ID, identificacao: '' }
    ];
  }

  renderOnibusDraftList();
  openModal('modalViagem');
}

function saveViagem(e) {
  e.preventDefault();
  clearViagemFormError();

  const id = document.getElementById('viagemId').value;
  const payload = {
    titulo: document.getElementById('viagemTitulo').value,
    rota: document.getElementById('viagemRota').value,
    data_saida: document.getElementById('viagemSaida').value,
    data_retorno: document.getElementById('viagemRetorno').value,
    valor_padrao: document.getElementById('viagemValor').value,
    status: document.getElementById('viagemStatus').value,
    descricao: document.getElementById('viagemDescricao').value,
    onibus_lista: modalOnibusDraft
  };

  const errBox = document.getElementById('viagemFormError');
  try {
    if (id) {
      viagensService.update(id, payload);
      showToast('Viagem atualizada com sucesso!');
    } else {
      viagensService.create(payload);
      showToast('Nova viagem criada!');
    }
    closeModal('modalViagem');
    if (appCtx && typeof appCtx.renderCurrentView === 'function') {
      appCtx.renderCurrentView();
    } else {
      renderViagens();
    }
  } catch (err) {
    if (errBox) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  }
}

export function openPassageirosModal(viagemId, onibusFilter = 'todos') {
  passageirosViagemId = viagemId;
  passageirosOnibusFilter = onibusFilter || 'todos';
  const v = viagensService.getById(viagemId);
  if (!v) return;

  const info = viagensService.getVagasInfo(viagemId);
  const todasReservas = reservasService.getByViagem(viagemId);
  const reservas = passageirosOnibusFilter === 'todos'
    ? todasReservas
    : todasReservas.filter((r) => String(getReservaOnibusNumero(r)) === String(passageirosOnibusFilter));

  document.getElementById('passageirosTitulo').textContent = v.titulo;
  document.getElementById('passageirosSub').textContent =
    `${info.qtdOnibus} ônibus • ${info.ocupadas}/${info.totais} vagas ocupadas • ${info.disponiveis} disponíveis • Valor padrão: ${formatCurrency(v.valor_padrao)}`;

  const tabsEl = document.getElementById('passageirosOnibusTabs');
  if (info.porOnibus.length > 1) {
    tabsEl.classList.remove('hidden');
    tabsEl.innerHTML = [
      `<button type="button" data-pass-bus="todos" class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
        passageirosOnibusFilter === 'todos'
          ? 'bg-slate-900 text-white border-slate-900'
          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
      }">Todos os ônibus (${todasReservas.length})</button>`,
      ...info.porOnibus.map((b) => {
        const active = String(passageirosOnibusFilter) === String(b.numero);
        return `
          <button type="button" data-pass-bus="${b.numero}" class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
            active
              ? 'bg-brand-600 text-white border-brand-600'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
          }">
            Ônibus ${b.numero} • ${escapeHtml(b.modelo_curto)} (${b.ocupadas}/${b.vagas_totais})
          </button>
        `;
      })
    ].join('');
  } else {
    tabsEl.classList.add('hidden');
    tabsEl.innerHTML = '';
  }

  document.getElementById('btnAddPassageiro').onclick = () => {
    closeModal('modalPassageiros');
    if (appCtx && typeof appCtx.openReservaModal === 'function') {
      appCtx.openReservaModal(null, viagemId);
    }
    if (passageirosOnibusFilter !== 'todos') {
      document.dispatchEvent(new CustomEvent('turismo:reservaPreselectBus', {
        detail: { viagemId, onibusNumero: Number(passageirosOnibusFilter), seats: [] }
      }));
    }
  };

  document.getElementById('btnOpenMapaFromPassageiros').onclick = () => {
    closeModal('modalPassageiros');
    if (appCtx && typeof appCtx.openMapaOnibusModal === 'function') {
      appCtx.openMapaOnibusModal(viagemId, null, false);
    }
    if (passageirosOnibusFilter !== 'todos') {
      document.dispatchEvent(new CustomEvent('turismo:mapaSelectBus', {
        detail: { viagemId, onibusNumero: Number(passageirosOnibusFilter) }
      }));
    }
  };

  const body = document.getElementById('passageirosBody');
  if (reservas.length === 0) {
    body.innerHTML = `<div class="text-center py-8 text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">Nenhum passageiro vinculado ${passageirosOnibusFilter === 'todos' ? 'a esta viagem' : `ao Ônibus ${escapeHtml(passageirosOnibusFilter)}`} ainda.</div>`;
  } else {
    body.innerHTML = `
      <div class="border border-slate-200 rounded-xl overflow-x-auto">
        <table class="w-full text-left text-sm border-collapse">
          <thead class="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
            <tr>
              <th class="px-4 py-2.5">Ônibus / Poltrona</th>
              <th class="px-4 py-2.5">Passageiro</th>
              <th class="px-4 py-2.5">RG / CPF</th>
              <th class="px-4 py-2.5">Cobrado / Pago</th>
              <th class="px-4 py-2.5">Pagamento</th>
              <th class="px-4 py-2.5">Nota</th>
              <th class="px-4 py-2.5 text-right">Ação</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${reservas.map((r) => {
              const cli = clientesService.getById(r.cliente_id);
              const seats = getReservaSeats(r);
              const busNum = getReservaOnibusNumero(r);
              const cobrado = getReservaValorCobrado(r);
              const pago = getReservaValorPago(r);
              return `
                <tr>
                  <td class="px-4 py-3 whitespace-nowrap space-y-1">
                    <div class="text-[11px] font-semibold text-slate-700">${escapeHtml(formatOnibusLabel(busNum, v))}</div>
                    ${seats.length > 0
                      ? `<span class="inline-flex px-2 py-0.5 rounded-md text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200/70">Polt. ${formatSeats(seats)}</span>`
                      : '<span class="text-xs text-slate-400">Sem poltrona</span>'
                    }
                  </td>
                  <td class="px-4 py-3 font-medium text-slate-900">
                    ${escapeHtml(cli ? cli.nome : 'Cliente')}
                    ${cli && !cli.ativo ? '<span class="ml-1.5 text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">Inativo</span>' : ''}
                  </td>
                  <td class="px-4 py-3 text-slate-600 whitespace-nowrap text-xs space-y-0.5">
                    <div>${cli && cli.rg ? `RG: ${escapeHtml(cli.rg)}` : badgeDocPendente('RG pendente')}</div>
                    <div>${cli && cli.cpf ? `<span class="text-slate-400">CPF: ${escapeHtml(cli.cpf)}</span>` : badgeDocPendente('CPF pendente')}</div>
                  </td>
                  <td class="px-4 py-3 whitespace-nowrap">
                    <span class="font-semibold text-slate-900 block">${formatCurrency(pago)}</span>
                    <span class="text-[11px] text-slate-500">de ${formatCurrency(cobrado)}</span>
                  </td>
                  <td class="px-4 py-3">${badgePagamento(r.status_pagamento)}</td>
                  <td class="px-4 py-3 text-xs text-slate-600 max-w-[180px]">${escapeHtml(r.descricao_reserva || '-')}</td>
                  <td class="px-4 py-3 text-right">
                    <button type="button" data-action="editar-reserva" data-id="${escapeHtml(r.id)}" class="text-xs font-semibold text-brand-600 hover:underline">Editar</button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  openModal('modalPassageiros');
}