import { PAYMENT_STATUS_BADGE, TRIP_STATUS_BADGE } from '../config.js';
import { escapeHtml } from '../utils/formatters.js';

const openModalStack = [];
let toastTimer = null;
let confirmActionCallback = null;

export function badgePagamento(status) {
  const cls = PAYMENT_STATUS_BADGE[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}">${escapeHtml(status)}</span>`;
}

export function badgeViagemStatus(status) {
  const cls = TRIP_STATUS_BADGE[status] || 'bg-slate-100 text-slate-600 border-slate-200';
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}">${escapeHtml(status)}</span>`;
}

export function badgeClienteStatus(ativo) {
  return ativo
    ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Ativo</span>`
    : `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200"><span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span>Inativo</span>`;
}

export function badgeDocPendente(label) {
  return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">⚠ ${escapeHtml(label)}</span>`;
}

export function badgeUserRole(role) {
  return role === 'admin'
    ? `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200">Administrador</span>`
    : `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">Atendimento</span>`;
}

export function badgeUserStatus(ativo) {
  return ativo !== false
    ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Ativo</span>`
    : `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"><span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>Desativado</span>`;
}

export function mountModal(id, html) {
  if (document.getElementById(id)) return;
  const root = document.getElementById('modalRoot');
  if (root) {
    root.insertAdjacentHTML('beforeend', html);
  }
}

export function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('modal-hidden');
  const idx = openModalStack.indexOf(id);
  if (idx !== -1) openModalStack.splice(idx, 1);
  openModalStack.push(id);
}

export function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('modal-hidden');
  const idx = openModalStack.indexOf(id);
  if (idx !== -1) openModalStack.splice(idx, 1);
  if (id === 'modalConfirm') confirmActionCallback = null;
}

export function closeTopModal() {
  if (openModalStack.length === 0) return null;
  const topId = openModalStack[openModalStack.length - 1];
  closeModal(topId);
  return topId;
}

export function initFeedback() {
  mountModal('modalConfirm', `
    <div id="modalConfirm" class="modal-backdrop modal-hidden fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div class="modal-panel bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6">
        <div class="flex items-start gap-3.5">
          <div id="confirmIcon" class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"></div>
          <div>
            <h3 id="confirmTitle" class="text-base font-bold text-slate-900"></h3>
            <p id="confirmMessage" class="text-sm text-slate-600 mt-1 leading-relaxed"></p>
          </div>
        </div>
        <div class="mt-6 flex items-center justify-end gap-2.5">
          <button type="button" data-close-modal="modalConfirm" class="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button id="confirmBtnAction" type="button" class="px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm">Confirmar</button>
        </div>
      </div>
    </div>
  `);

  const toastRoot = document.getElementById('toastRoot');
  if (toastRoot && !document.getElementById('toast')) {
    toastRoot.innerHTML = `
      <div id="toast" class="fixed bottom-5 right-5 z-[70] transform translate-y-20 opacity-0 transition-all duration-300 pointer-events-none">
        <div id="toastInner" class="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-medium shadow-lg"></div>
      </div>
    `;
  }

  const btnAction = document.getElementById('confirmBtnAction');
  if (btnAction) {
    btnAction.addEventListener('click', () => {
      const cb = confirmActionCallback;
      closeModal('modalConfirm');
      if (cb) cb();
    });
  }
}

export function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  const inner = document.getElementById('toastInner');
  if (!toast || !inner) return;
  const dot = type === 'success'
    ? `<span class="w-2 h-2 rounded-full bg-emerald-400"></span>`
    : `<span class="w-2 h-2 rounded-full bg-rose-400"></span>`;
  inner.innerHTML = `${dot}<span>${escapeHtml(message)}</span>`;
  toast.classList.remove('translate-y-20', 'opacity-0');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('translate-y-20', 'opacity-0');
  }, 3000);
}

export function openConfirm({ title, message, confirmLabel, variant = 'danger', onConfirm }) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  const btn = document.getElementById('confirmBtnAction');
  const icon = document.getElementById('confirmIcon');
  btn.textContent = confirmLabel;

  if (variant === 'danger') {
    btn.className = 'px-4 py-2 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 shadow-sm';
    icon.className = 'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-rose-50 text-rose-600';
    icon.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>`;
  } else {
    btn.className = 'px-4 py-2 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm';
    icon.className = 'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-emerald-50 text-emerald-600';
    icon.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>`;
  }

  confirmActionCallback = onConfirm;
  openModal('modalConfirm');
}