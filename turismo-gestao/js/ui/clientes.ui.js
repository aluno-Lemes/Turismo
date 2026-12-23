import { clientesService } from '../services/clientes.service.js';
import { reservasService } from '../services/reservas.service.js';
import { viagensService } from '../services/viagens.service.js';
import {
  calcAge,
  escapeHtml,
  formatCurrency,
  formatDate,
  formatSeats,
  getReservaSaldo,
  getReservaSeats,
  getReservaValorCobrado,
  getReservaValorPago
} from '../utils/formatters.js';
import {
  attachMask,
  formatCpfValue,
  formatPhoneValue,
  formatRgValue,
  onlyDigits
} from '../utils/masks.js';
import {
  badgeClienteStatus,
  badgeDocPendente,
  badgePagamento,
  closeModal,
  openConfirm,
  openModal,
  showToast
} from './feedback.js';

// Estado local da aba de Clientes e referência ao contexto global do app.js
let clienteFilter = 'ativos';
let appCtx = null;

/**
 * Monta a view de Clientes, injeta os modais de cadastro/histórico e registra eventos.
 * @param {object} ctx - Contexto compartilhado criado em js/app.js
 */
export function initClientesUI(ctx) {
  appCtx = ctx;

  const sec = document.getElementById('view-clientes');
  const modalRoot = document.getElementById('modalRoot');
  if (!sec || !modalRoot) return;

  // Estrutura principal da seção Clientes
  sec.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="flex flex-col sm:flex-row gap-3 flex-1">
          <div class="relative flex-1 max-w-md">
            <svg class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"/>
            </svg>
            <input id="clienteSearch" type="text" placeholder="Buscar por nome, RG ou CPF..." class="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 text-sm transition" />
          </div>
          <div class="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl self-start">
            <button type="button" data-cfilter="ativos" class="cfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition">Ativos</button>
            <button type="button" data-cfilter="todos" class="cfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition">Todos</button>
            <button type="button" data-cfilter="inativos" class="cfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition">Inativos</button>
            <button type="button" data-cfilter="pendentes" class="cfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition">Pendência doc.</button>
          </div>
        </div>
        <button id="btnNovoCliente" type="button" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium shadow-sm transition-colors shrink-0">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/>
          </svg>
          Novo Cliente
        </button>
      </div>
      <p class="mt-3 text-xs text-slate-500">Para preservar o histórico financeiro, clientes nunca são excluídos definitivamente — use <strong>Desativar</strong> ou <strong>Reativar</strong>.</p>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th class="px-5 py-3.5">Cliente</th>
              <th class="px-4 py-3.5">RG / CPF</th>
              <th class="px-4 py-3.5">Nascimento</th>
              <th class="px-4 py-3.5">Telefone</th>
              <th class="px-4 py-3.5">Status</th>
              <th class="px-4 py-3.5 text-center">Viagens</th>
              <th class="px-4 py-3.5 text-right">Total Pago</th>
              <th class="px-5 py-3.5 text-right">Ações</th>
            </tr>
          </thead>
          <tbody id="clientesTableBody" class="divide-y divide-slate-100 text-sm"></tbody>
        </table>
      </div>
    </div>
  `;

  // Modais de Cadastro/Edição e Histórico de Cliente
  modalRoot.insertAdjacentHTML('beforeend', `
    <!-- Modal: Cadastrar / Editar Cliente -->
    <div id="modalCliente" class="modal-backdrop modal-hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div class="modal-panel bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 id="modalClienteTitle" class="text-lg font-bold text-slate-900">Novo Cliente</h3>
          <button type="button" data-close-modal="modalCliente" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Fechar modal">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <form id="formCliente" class="p-6 space-y-4">
          <input type="hidden" id="clienteId" />
          <div>
            <label for="clienteNome" class="block text-xs font-semibold text-slate-700 mb-1.5">Nome completo *</label>
            <input id="clienteNome" type="text" required placeholder="Ex: Maria Aparecida Silva" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="clienteRg" class="block text-xs font-semibold text-slate-700 mb-1.5">RG <span class="text-slate-400 font-normal">(00.000.000-0)</span></label>
              <input id="clienteRg" type="text" inputmode="numeric" maxlength="12" placeholder="00.000.000-0" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
            <div>
              <label for="clienteCpf" class="block text-xs font-semibold text-slate-700 mb-1.5">CPF <span class="text-slate-400 font-normal">(000.000.000-00)</span></label>
              <input id="clienteCpf" type="text" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="clienteNascimento" class="block text-xs font-semibold text-slate-700 mb-1.5">Data de nascimento <span class="text-slate-400 font-normal">(opcional)</span></label>
              <input id="clienteNascimento" type="date" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
            <div>
              <label for="clienteTelefone" class="block text-xs font-semibold text-slate-700 mb-1.5">Telefone / WhatsApp</label>
              <input id="clienteTelefone" type="text" inputmode="numeric" placeholder="(43) 99999-0000" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
          </div>
          <div>
            <label for="clienteEmail" class="block text-xs font-semibold text-slate-700 mb-1.5">E-mail (opcional)</label>
            <input id="clienteEmail" type="email" placeholder="maria@email.com" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
          </div>
          <div>
            <label for="clienteObs" class="block text-xs font-semibold text-slate-700 mb-1.5">Observações do cliente</label>
            <textarea id="clienteObs" rows="2" placeholder="Preferência de poltrona, restrição alimentar, contato de emergência..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"></textarea>
          </div>
          <div id="clienteFormError" role="alert" class="hidden text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"></div>
          <div class="pt-2 flex items-center justify-end gap-2.5">
            <button type="button" data-close-modal="modalCliente" class="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
            <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm">Salvar Cliente</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Histórico do Cliente -->
    <div id="modalHistorico" class="modal-backdrop modal-hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div class="modal-panel bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div class="min-w-0">
            <h3 id="historicoNome" class="text-lg font-bold text-slate-900 truncate">Histórico do Cliente</h3>
            <p id="historicoSub" class="text-xs text-slate-500 mt-0.5"></p>
          </div>
          <button type="button" data-close-modal="modalHistorico" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 shrink-0" aria-label="Fechar histórico">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div id="historicoBody" class="p-6 overflow-y-auto space-y-5"></div>
      </div>
    </div>
  `);

  // Máscaras de entrada (sempre ativas antes da limpeza da mensagem de erro)
  attachMask(document.getElementById('clienteRg'), formatRgValue);
  attachMask(document.getElementById('clienteCpf'), formatCpfValue);
  attachMask(document.getElementById('clienteTelefone'), formatPhoneValue);

  // Busca, botão Novo Cliente e eventos do formulário
  document.getElementById('clienteSearch').addEventListener('input', renderClientes);
  document.getElementById('btnNovoCliente').addEventListener('click', () => openClienteModal());

  const formCliente = document.getElementById('formCliente');
  formCliente.addEventListener('submit', saveCliente);
  // Remove a mensagem de erro assim que o usuário volta a alterar qualquer campo
  formCliente.addEventListener('input', clearClienteFormError);
  formCliente.addEventListener('change', clearClienteFormError);

  // Delegação de cliques da tabela e dos filtros de Clientes
  sec.addEventListener('click', (e) => {
    const filterBtn = e.target.closest('[data-cfilter]');
    if (filterBtn) {
      clienteFilter = filterBtn.dataset.cfilter;
      renderClientes();
      return;
    }

    const actionBtn = e.target.closest('[data-action]');
    if (!actionBtn) return;

    const { action, id } = actionBtn.dataset;
    if (action === 'historico') openHistoricoModal(id);
    if (action === 'editar') openClienteModal(id);
    if (action === 'desativar') toggleClienteAtivoConfirm(id, false);
    if (action === 'reativar') toggleClienteAtivoConfirm(id, true);
  });

  // Delegação de cliques dentro do modal de Histórico
  document.getElementById('historicoBody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const { action, id } = btn.dataset;
    if (action === 'completar-cadastro') {
      closeModal('modalHistorico');
      openClienteModal(id);
    }
    if (action === 'editar-reserva') {
      closeModal('modalHistorico');
      if (appCtx && typeof appCtx.openReservaModal === 'function') {
        appCtx.openReservaModal(id);
      }
    }
  });
}

/**
 * Renderiza a tabela de clientes aplicando filtro de status e busca por nome, RG ou CPF.
 */
export function renderClientes() {
  document.querySelectorAll('.cfilter-btn').forEach((btn) => {
    const active = btn.dataset.cfilter === clienteFilter;
    btn.className = `cfilter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
      active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
    }`;
  });

  const searchInput = document.getElementById('clienteSearch');
  const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
  const queryDigits = onlyDigits(query);
  let list = clientesService.getAll();

  if (clienteFilter === 'ativos') list = list.filter((c) => c.ativo);
  if (clienteFilter === 'inativos') list = list.filter((c) => !c.ativo);
  if (clienteFilter === 'pendentes') list = list.filter((c) => clientesService.hasDocPending(c));

  if (query) {
    list = list.filter((c) => {
      const matchText =
        c.nome.toLowerCase().includes(query) ||
        (c.rg && c.rg.toLowerCase().includes(query)) ||
        (c.cpf && c.cpf.toLowerCase().includes(query));
      const matchDigits = queryDigits.length > 0 && (
        onlyDigits(c.rg).includes(queryDigits) ||
        onlyDigits(c.cpf).includes(queryDigits)
      );
      return matchText || matchDigits;
    });
  }

  const tbody = document.getElementById('clientesTableBody');
  if (!tbody) return;

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="px-5 py-10 text-center text-slate-500">Nenhum cliente encontrado com os filtros atuais.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((c) => {
    const reservas = reservasService.getByCliente(c.id);
    const totalPago = reservas.reduce((acc, r) => acc + getReservaValorPago(r), 0);
    const age = calcAge(c.data_nascimento);

    return `
      <tr class="hover:bg-slate-50/70 transition-colors ${!c.ativo ? 'opacity-75' : ''}">
        <td class="px-5 py-3.5">
          <p class="font-semibold text-slate-900">${escapeHtml(c.nome)}</p>
          ${c.email ? `<p class="text-xs text-slate-500">${escapeHtml(c.email)}</p>` : ''}
        </td>
        <td class="px-4 py-3.5 text-slate-700 whitespace-nowrap space-y-1">
          <div>${c.rg ? `<span class="font-medium text-xs">RG: ${escapeHtml(c.rg)}</span>` : badgeDocPendente('RG pendente')}</div>
          <div>${c.cpf ? `<span class="text-xs text-slate-500">CPF: ${escapeHtml(c.cpf)}</span>` : badgeDocPendente('CPF pendente')}</div>
        </td>
        <td class="px-4 py-3.5 text-slate-600 whitespace-nowrap">
          ${c.data_nascimento
            ? `<p class="text-xs font-medium text-slate-700">${formatDate(c.data_nascimento)}</p>${age !== null ? `<p class="text-[11px] text-slate-400">${age} anos</p>` : ''}`
            : `<span class="text-xs text-slate-400">-</span>`
          }
        </td>
        <td class="px-4 py-3.5 text-slate-600 whitespace-nowrap">${escapeHtml(c.telefone || '-')}</td>
        <td class="px-4 py-3.5">${badgeClienteStatus(c.ativo)}</td>
        <td class="px-4 py-3.5 text-center font-semibold text-slate-700">${reservas.length}</td>
        <td class="px-4 py-3.5 text-right font-semibold text-slate-900 whitespace-nowrap">${formatCurrency(totalPago)}</td>
        <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
          <button type="button" data-action="historico" data-id="${escapeHtml(c.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 transition-colors">Histórico</button>
          <button type="button" data-action="editar" data-id="${escapeHtml(c.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors">Editar</button>
          ${c.ativo
            ? `<button type="button" data-action="desativar" data-id="${escapeHtml(c.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors">Desativar</button>`
            : `<button type="button" data-action="reativar" data-id="${escapeHtml(c.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors">Reativar</button>`
          }
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Abre o modal de cliente em modo criação (id = null) ou edição.
 * @param {string|null} id - Identificador do cliente a editar
 */
export function openClienteModal(id = null) {
  const form = document.getElementById('formCliente');
  if (!form) return;

  form.reset();
  document.getElementById('clienteId').value = id || '';
  clearClienteFormError();

  if (id) {
    const c = clientesService.getById(id);
    if (!c) {
      showToast('Cliente não encontrado.', 'error');
      return;
    }
    document.getElementById('modalClienteTitle').textContent = 'Editar Cliente';
    document.getElementById('clienteNome').value = c.nome || '';
    document.getElementById('clienteRg').value = formatRgValue(c.rg || '');
    document.getElementById('clienteCpf').value = formatCpfValue(c.cpf || '');
    document.getElementById('clienteNascimento').value = c.data_nascimento || '';
    document.getElementById('clienteTelefone').value = formatPhoneValue(c.telefone || '');
    document.getElementById('clienteEmail').value = c.email || '';
    document.getElementById('clienteObs').value = c.observacoes || '';
  } else {
    document.getElementById('modalClienteTitle').textContent = 'Novo Cliente';
  }

  openModal('modalCliente');
}

/**
 * Limpa e oculta o alerta de erro do formulário de cliente.
 */
function clearClienteFormError() {
  const errBox = document.getElementById('clienteFormError');
  if (!errBox) return;
  errBox.textContent = '';
  errBox.classList.add('hidden');
}

/**
 * Salva novo cliente ou atualiza existente mantendo o histórico preservado.
 */
function saveCliente(e) {
  e.preventDefault();
  clearClienteFormError();

  const id = document.getElementById('clienteId').value;
  const payload = {
    nome: document.getElementById('clienteNome').value,
    rg: document.getElementById('clienteRg').value,
    cpf: document.getElementById('clienteCpf').value,
    data_nascimento: document.getElementById('clienteNascimento').value,
    telefone: document.getElementById('clienteTelefone').value,
    email: document.getElementById('clienteEmail').value,
    observacoes: document.getElementById('clienteObs').value
  };

  const errBox = document.getElementById('clienteFormError');
  try {
    if (id) {
      clientesService.update(id, payload);
      showToast('Cliente atualizado com sucesso!');
    } else {
      clientesService.create(payload);
      showToast('Cliente cadastrado com sucesso!');
    }
    closeModal('modalCliente');
    if (appCtx && typeof appCtx.renderCurrentView === 'function') {
      appCtx.renderCurrentView();
    } else {
      renderClientes();
    }
  } catch (err) {
    if (errBox) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  }
}

/**
 * Solicita confirmação para desativar ou reativar um cliente (soft-delete).
 */
function toggleClienteAtivoConfirm(id, ativar) {
  const cli = clientesService.getById(id);
  if (!cli) return;

  openConfirm({
    title: ativar ? 'Reativar cliente?' : 'Desativar cliente?',
    message: ativar
      ? `Deseja reativar "${cli.nome}"? Ele voltará a aparecer como ativo e poderá ser vinculado a novas viagens.`
      : `Deseja desativar "${cli.nome}"? Ele não será excluído do banco — todo o histórico de viagens e valores pagos permanecerá salvo.`,
    confirmLabel: ativar ? 'Reativar' : 'Desativar',
    variant: ativar ? 'success' : 'danger',
    onConfirm: () => {
      try {
        clientesService.setAtivo(id, ativar);
        showToast(ativar ? 'Cliente reativado!' : 'Cliente desativado (histórico preservado).');
        if (appCtx && typeof appCtx.renderCurrentView === 'function') {
          appCtx.renderCurrentView();
        } else {
          renderClientes();
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });
}

/**
 * Abre o modal de histórico completo do cliente com resumo financeiro e reservas.
 * @param {string} clienteId - Identificador do cliente
 */
export function openHistoricoModal(clienteId) {
  const c = clientesService.getById(clienteId);
  if (!c) return;

  const reservas = reservasService.getByCliente(clienteId);
  const totalPago = reservas.reduce((acc, r) => acc + getReservaValorPago(r), 0);
  const totalSaldo = reservas.reduce((acc, r) => acc + getReservaSaldo(r), 0);
  const age = calcAge(c.data_nascimento);
  const docPendente = clientesService.hasDocPending(c);

  document.getElementById('historicoNome').textContent = c.nome;
  document.getElementById('historicoSub').textContent =
    `RG: ${c.rg || 'Pendente'} • CPF: ${c.cpf || 'Pendente'}${
      c.data_nascimento ? ` • Nasc.: ${formatDate(c.data_nascimento)}${age !== null ? ` (${age} anos)` : ''}` : ''
    } • Tel: ${c.telefone || 'Não informado'}`;

  const body = document.getElementById('historicoBody');
  body.innerHTML = `
    ${docPendente ? `
      <div class="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800 flex flex-wrap items-center justify-between gap-2">
        <span><strong>Documentação pendente:</strong> ${!c.rg ? 'RG não informado' : ''}${!c.rg && !c.cpf ? ' e ' : ''}${!c.cpf ? 'CPF não informado' : ''}.</span>
        <button type="button" data-action="completar-cadastro" data-id="${escapeHtml(c.id)}" class="font-semibold underline hover:text-amber-900">Completar cadastro</button>
      </div>` : ''
    }
    <div class="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-xl p-4 border border-slate-200">
      <div class="flex items-center gap-3">
        ${badgeClienteStatus(c.ativo)}
        <span class="text-sm text-slate-600">${reservas.length} viagem(ns) registrada(s)</span>
      </div>
      <div class="flex flex-wrap items-center gap-5 text-right">
        ${totalSaldo > 0 ? `
          <div>
            <span class="text-xs text-slate-500 block">Em aberto</span>
            <span class="text-base font-bold text-amber-600">${formatCurrency(totalSaldo)}</span>
          </div>` : ''
        }
        <div>
          <span class="text-xs text-slate-500 block">Total pago no histórico</span>
          <span class="text-lg font-bold text-emerald-700">${formatCurrency(totalPago)}</span>
        </div>
      </div>
    </div>
    ${c.observacoes ? `
      <div class="bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 text-sm text-slate-700">
        <strong class="text-xs uppercase text-amber-800 block mb-1">Observações do cliente</strong>
        ${escapeHtml(c.observacoes)}
      </div>` : ''
    }
    <div>
      <h4 class="text-sm font-bold text-slate-900 mb-3">Viagens realizadas / reservadas</h4>
      ${reservas.length === 0
        ? `<p class="text-sm text-slate-500 bg-slate-50 rounded-xl p-6 text-center border border-dashed border-slate-200">Este cliente ainda não possui reservas registradas.</p>`
        : `<div class="border border-slate-200 rounded-xl overflow-x-auto">
            <table class="w-full text-left text-sm border-collapse">
              <thead class="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th class="px-4 py-2.5">Viagem</th>
                  <th class="px-4 py-2.5">Poltrona</th>
                  <th class="px-4 py-2.5">Cobrado / Pago</th>
                  <th class="px-4 py-2.5">Status</th>
                  <th class="px-4 py-2.5">Descrição</th>
                  <th class="px-4 py-2.5 text-right">Ação</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${reservas.map((r) => {
                  const via = viagensService.getById(r.viagem_id);
                  const seats = getReservaSeats(r);
                  const cobrado = getReservaValorCobrado(r);
                  const pago = getReservaValorPago(r);
                  return `
                    <tr>
                      <td class="px-4 py-3 font-medium text-slate-900">${escapeHtml(via ? via.titulo : 'Viagem')}</td>
                      <td class="px-4 py-3 whitespace-nowrap">
                        ${seats.length > 0
                          ? `<span class="inline-flex px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">Polt. ${formatSeats(seats)}</span>`
                          : '<span class="text-xs text-slate-400">-</span>'
                        }
                      </td>
                      <td class="px-4 py-3 whitespace-nowrap">
                        <span class="font-semibold text-slate-900 block">${formatCurrency(pago)}</span>
                        <span class="text-[11px] text-slate-500">de ${formatCurrency(cobrado)}</span>
                      </td>
                      <td class="px-4 py-3">${badgePagamento(r.status_pagamento)}</td>
                      <td class="px-4 py-3 text-slate-600 text-xs max-w-[200px]">${escapeHtml(r.descricao_reserva || '-')}</td>
                      <td class="px-4 py-3 text-right">
                        <button type="button" data-action="editar-reserva" data-id="${escapeHtml(r.id)}" class="text-xs font-semibold text-brand-600 hover:underline">Editar</button>
                      </td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>`
      }
    </div>
  `;

  openModal('modalHistorico');
}