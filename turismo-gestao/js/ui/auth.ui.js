import { authService } from '../services/auth.service.js';
import { showToast } from './feedback.js';

export function applyAuthUI(session) {
  const overlay = document.getElementById('loginOverlay');
  const label = document.getElementById('loggedUserLabel');
  const navUsuarios = document.getElementById('navUsuariosBtn');

  if (session && session.user) {
    if (overlay) overlay.classList.add('hidden');
    if (label) label.textContent = session.name || session.user;
    if (navUsuarios) navUsuarios.classList.toggle('hidden', session.role !== 'admin');
  } else {
    if (overlay) overlay.classList.remove('hidden');
    if (label) label.textContent = 'Desconectado';
    if (navUsuarios) navUsuarios.classList.add('hidden');
  }
}

export function initAuthUI(ctx) {
  const loginRoot = document.getElementById('loginRoot');
  if (loginRoot && !document.getElementById('loginOverlay')) {
    loginRoot.innerHTML = `
      <div id="loginOverlay" class="fixed inset-0 z-[100] bg-slate-900 flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 sm:p-8">
          <div class="flex flex-col items-center text-center mb-6">
            <div class="w-12 h-12 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-md mb-3">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
              </svg>
            </div>
            <h2 class="text-xl font-bold text-slate-900">TurismoGestão</h2>
            <p class="text-xs text-slate-500 mt-1">Acesso restrito — informe suas credenciais da empresa</p>
          </div>

          <form id="loginForm" class="space-y-4">
            <div>
              <label for="loginUser" class="block text-xs font-semibold text-slate-700 mb-1.5">Usuário</label>
              <input id="loginUser" type="text" required autocomplete="username" placeholder="Ex: admin" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
            <div>
              <label for="loginPass" class="block text-xs font-semibold text-slate-700 mb-1.5">Senha</label>
              <input id="loginPass" type="password" required autocomplete="current-password" placeholder="Digite sua senha" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            </div>
            <label class="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input id="loginRemember" type="checkbox" class="rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
              Manter conectado neste dispositivo
            </label>
            <div id="loginError" class="hidden text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"></div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-colors">
              Entrar no Sistema
            </button>
          </form>
          <p class="mt-5 text-[11px] text-slate-400 text-center">
            Acesso inicial: <strong class="text-slate-600">admin</strong> / <strong class="text-slate-600">turismo2026</strong>
          </p>
        </div>
      </div>
    `;
  }

  const form = document.getElementById('loginForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const user = document.getElementById('loginUser').value;
      const pass = document.getElementById('loginPass').value;
      const remember = document.getElementById('loginRemember').checked;
      const errBox = document.getElementById('loginError');

      try {
        const session = authService.login(user, pass, remember);
        errBox.classList.add('hidden');
        form.reset();
        applyAuthUI(session);
        showToast(`Bem-vindo(a), ${session.name}!`);
        ctx.onLoginSuccess(session);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    });
  }

  const btnLogout = document.getElementById('btnLogout');
  if (btnLogout) {
    btnLogout.addEventListener('click', () => {
      authService.logout();
      applyAuthUI(null);
      ctx.onLogout();
      showToast('Você saiu do sistema.');
    });
  }
}
