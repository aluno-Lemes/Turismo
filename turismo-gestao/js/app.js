import { PAGE_TITLES } from './config.js';
import { store } from './store/localStorageAdapter.js';
import { authService } from './services/auth.service.js';
import {
  closeModal,
  closeTopModal,
  initFeedback,
  openConfirm,
  showToast
} from './ui/feedback.js';
import { applyAuthUI, initAuthUI } from './ui/auth.ui.js';
import { initDashboardUI, renderDashboard } from './ui/dashboard.ui.js';
import {
  initClientesUI,
  openClienteModal,
  openHistoricoModal,
  renderClientes
} from './ui/clientes.ui.js';
import {
  initViagensUI,
  openPassageirosModal,
  openViagemModal,
  renderViagens
} from './ui/viagens.ui.js';
import { initMapaOnibusUI, openMapaOnibusModal } from './ui/mapa-onibus.ui.js';
import {
  initReservasUI,
  openReservaModal,
  renderReservas
} from './ui/reservas.ui.js';
import {
  initUsuariosUI,
  openUsuarioModal,
  renderUsuarios
} from './ui/usuarios.ui.js';

let currentView = 'dashboard';

function toggleSidebar(open) {
  const sb = document.getElementById('sidebar');
  const ov = document.getElementById('sidebarOverlay');
  if (!sb || !ov) return;
  if (open) {
    sb.classList.remove('-translate-x-full');
    ov.classList.remove('hidden');
  } else {
    sb.classList.add('-translate-x-full');
    ov.classList.add('hidden');
  }
}

function renderCurrentView() {
  if (currentView === 'dashboard') renderDashboard();
  if (currentView === 'clientes') renderClientes();
  if (currentView === 'viagens') renderViagens();
  if (currentView === 'reservas') renderReservas();
  if (currentView === 'usuarios') renderUsuarios();
}

function navigate(view) {
  let target = view;
  if (target === 'usuarios' && !authService.isAdmin()) {
    showToast('Acesso restrito a administradores.', 'error');
    target = 'dashboard';
  }
  currentView = target;

  document.querySelectorAll('#mainViews > section').forEach(sec => sec.classList.add('hidden'));
  const activeSec = document.getElementById(`view-${target}`);
  if (activeSec) activeSec.classList.remove('hidden');

  document.getElementById('pageTitle').textContent = PAGE_TITLES[target] || 'TurismoGestão';

  document.querySelectorAll('.nav-btn').forEach(btn => {
    const isActive = btn.dataset.nav === target;
    btn.className = `nav-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
      isActive
        ? 'bg-brand-50 text-brand-700 font-semibold'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;
  });

  toggleSidebar(false);
  renderCurrentView();
}

const ctx = {
  navigate,
  renderCurrentView,
  openClienteModal,
  openHistoricoModal,
  openViagemModal,
  openPassageirosModal,
  openMapaOnibusModal,
  openReservaModal,
  openUsuarioModal,
  onLoginSuccess(session) {
    applyAuthUI(session);
    navigate('dashboard');
  },
  onLogout() {
    navigate('dashboard');
  },
  onSessionChanged(session) {
    applyAuthUI(session);
    if (currentView === 'usuarios' && !authService.isAdmin()) {
      navigate('dashboard');
    }
  }
};

function bindShellEvents() {
  document.getElementById('btnOpenSidebar').addEventListener('click', () => toggleSidebar(true));
  document.getElementById('btnCloseSidebar').addEventListener('click', () => toggleSidebar(false));
  document.getElementById('sidebarOverlay').addEventListener('click', () => toggleSidebar(false));

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });

  document.getElementById('btnTopNovaReserva').addEventListener('click', () => openReservaModal());

  document.getElementById('btnResetDemo').addEventListener('click', () => {
    openConfirm({
      title: 'Restaurar dados de demonstração?',
      message: 'Isso irá substituir suas alterações locais pelos dados de exemplo iniciais.',
      confirmLabel: 'Restaurar',
      variant: 'danger',
      onConfirm: () => {
        store.reset();
        showToast('Dados de demonstração restaurados.');
        renderCurrentView();
      }
    });
  });

  document.addEventListener('click', (e) => {
    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) closeModal(closeBtn.dataset.closeModal);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeTopModal();
    }
  });
}

function bootstrap() {
  store.load();
  initFeedback();
  initAuthUI(ctx);
  initDashboardUI(ctx);
  initClientesUI(ctx);
  initViagensUI(ctx);
  initMapaOnibusUI(ctx);
  initReservasUI(ctx);
  initUsuariosUI(ctx);
  bindShellEvents();
  navigate('dashboard');
  applyAuthUI(authService.getSession());
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
