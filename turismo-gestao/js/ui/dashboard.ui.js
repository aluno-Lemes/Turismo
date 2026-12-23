import { clientesService } from '../services/clientes.service.js';
import { reservasService } from '../services/reservas.service.js';
import { viagensService } from '../services/viagens.service.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  getReservaSaldo,
  getReservaValorCobrado,
  getReservaValorPago
} from '../utils/formatters.js';
import { badgePagamento, badgeViagemStatus } from './feedback.js';

export function initDashboardUI(ctx) {
  const sec = document.getElementById('view-dashboard');
  if (!sec) return;

  sec.innerHTML = `
    <div id="dashboardKpis" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"></div>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 class="font-semibold text-slate-900">Próximas Viagens Ativas</h2>
          <button type="button" data-goto="viagens" class="text-xs font-semibold text-brand-600 hover:text-brand-700">Ver todas →</button>
        </div>
        <div id="dashboardTrips" class="divide-y divide-slate-100"></div>
      </div>
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 class="font-semibold text-slate-900">Reservas Recentes</h2>
          <button type="button" data-goto="reservas" class="text-xs font-semibold text-brand-600 hover:text-brand-700">Ver todas →</button>
        </div>
        <div id="dashboardReservations" class="divide-y divide-slate-100"></div>
      </div>
    </div>
  `;

  sec.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-goto]');
    if (btn) ctx.navigate(btn.dataset.goto);
  });
}

export function renderDashboard() {
  const allClientes = clientesService.getAll();
  const clientesAtivos = allClientes.filter(c => c.ativo).length;
  const allViagens = viagensService.getAll();
  const viagensAtivasList = allViagens.filter(v => v.status === 'Ativa');
  const vagasDisponiveis = viagensAtivasList.reduce(
    (acc, v) => acc + viagensService.getVagasInfo(v.id).disponiveis,
    0
  );

  const allReservas = reservasService.getAll();
  const totalRecebido = allReservas.reduce((acc, r) => acc + getReservaValorPago(r), 0);
  const totalContratado = allReservas.reduce((acc, r) => acc + getReservaValorCobrado(r), 0);
  const totalAReceber = allReservas.reduce((acc, r) => acc + getReservaSaldo(r), 0);

  document.getElementById('dashboardKpis').innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Clientes Ativos</p>
      <p class="text-2xl font-bold text-slate-900 mt-2">${clientesAtivos}</p>
      <p class="text-xs text-slate-500 mt-1">Total com histórico: ${allClientes.length}</p>
    </div>
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Viagens Ativas</p>
      <p class="text-2xl font-bold text-slate-900 mt-2">${viagensAtivasList.length}</p>
      <p class="text-xs text-slate-500 mt-1">Total cadastradas: ${allViagens.length}</p>
    </div>
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Vagas Disponíveis</p>
      <p class="text-2xl font-bold text-brand-600 mt-2">${vagasDisponiveis}</p>
      <p class="text-xs text-slate-500 mt-1">Somando viagens ativas</p>
    </div>
    <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <p class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Valor Recebido</p>
      <p class="text-2xl font-bold text-emerald-600 mt-2">${formatCurrency(totalRecebido)}</p>
      <p class="text-xs text-slate-500 mt-1">
        A receber: <strong class="text-amber-700">${formatCurrency(totalAReceber)}</strong> • Total: ${formatCurrency(totalContratado)}
      </p>
    </div>
  `;

  const tripsEl = document.getElementById('dashboardTrips');
  if (viagensAtivasList.length === 0) {
    tripsEl.innerHTML = `<div class="p-8 text-center text-sm text-slate-500">Nenhuma viagem ativa no momento.</div>`;
  } else {
    tripsEl.innerHTML = viagensAtivasList.slice(0, 4).map(v => {
      const info = viagensService.getVagasInfo(v.id);
      return `
        <div class="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="font-semibold text-slate-900 truncate">${escapeHtml(v.titulo)}</h3>
              ${badgeViagemStatus(v.status)}
            </div>
            <p class="text-xs text-slate-500 mt-1 truncate">${escapeHtml(v.rota)}</p>
            <p class="text-xs text-slate-600 font-medium mt-1">${formatDate(v.data_saida)} a ${formatDate(v.data_retorno)} • ${formatCurrency(v.valor_padrao)}</p>
          </div>
          <div class="sm:w-44 shrink-0">
            <div class="flex justify-between text-xs mb-1.5">
              <span class="text-slate-500 font-medium">Ocupação</span>
              <span class="font-semibold text-slate-800">${info.ocupadas}/${info.totais}</span>
            </div>
            <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full bg-brand-600 rounded-full" style="width:${info.pct}%"></div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  const resEl = document.getElementById('dashboardReservations');
  const recentes = allReservas.slice(0, 5);
  if (recentes.length === 0) {
    resEl.innerHTML = `<div class="p-8 text-center text-sm text-slate-500">Nenhuma reserva registrada.</div>`;
  } else {
    resEl.innerHTML = recentes.map(r => {
      const cli = clientesService.getById(r.cliente_id);
      const via = viagensService.getById(r.viagem_id);
      const pago = getReservaValorPago(r);
      const saldo = getReservaSaldo(r);
      return `
        <div class="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900 truncate">${escapeHtml(cli ? cli.nome : 'Cliente')}</p>
            <p class="text-xs text-slate-500 truncate">${escapeHtml(via ? via.titulo : 'Viagem')}</p>
          </div>
          <div class="text-right shrink-0">
            <p class="text-sm font-semibold text-slate-900">${formatCurrency(pago)}</p>
            ${saldo > 0 ? `<p class="text-[10px] font-medium text-amber-600">Falta ${formatCurrency(saldo)}</p>` : ''}
            <div class="mt-0.5">${badgePagamento(r.status_pagamento)}</div>
          </div>
        </div>
      `;
    }).join('');
  }
}