import { authService } from '../services/auth.service.js';
import { escapeHtml } from '../utils/formatters.js';
import {
  badgeUserRole,
  badgeUserStatus,
  closeModal,
  mountModal,
  openConfirm,
  openModal,
  showToast
} from './feedback.js';

let appCtx = null;

export function initUsuariosUI(ctx) {
  appCtx = ctx;
  const sec = document.getElementById('view-usuarios');
  if (!sec) return;

  sec.innerHTML = `
    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h2 class="font-bold text-slate-900 text-base">Controle de Usuários da Empresa</h2>
        <p class="text-xs text-slate-500 mt-0.5">Crie novas contas, altere senhas ou desative acessos. Visível apenas para administradores.</p>
      </div>
      <button id="btnNovoUsuario" type="button" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium shadow-sm transition-colors shrink-0">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/></svg>
        Novo Usuário
      </button>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th class="px-5 py-3.5">Nome</th>
              <th class="px-4 py-3.5">Usuário (login)</th>
              <th class="px-4 py-3.5">Perfil</th>
              <th class="px-4 py-3.5">Status</th>
              <th class="px-5 py-3.5 text-right">Ações</th>
            </tr>
          </thead>
          <tbody id="usuariosTableBody" class="divide-y divide-slate-100 text-sm"></tbody>
        </table>
      </div>
    </div>
  `;

  mountModal('modalUsuario', `
    <div id="modalUsuario" class="modal-backdrop modal-hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div class="modal-panel bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md max-h-[92vh] overflow-y-auto">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 id="modalUsuarioTitle" class="text-lg font-bold text-slate-900">Novo Usuário</h3>
          <button type="button" data-close-modal="modalUsuario" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Fechar">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <form id="formUsuario" class="p-6 space-y-4">
          <input type="hidden" id="usuarioId" />
          <div>
            <label for="usuarioNome" class="block text-xs font-semibold text-slate-700 mb-1.5">Nome de exibição *</label>
            <input id="usuarioNome" type="text" required placeholder="Ex: João da Silva" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
          </div>
          <div>
            <label for="usuarioLogin" class="block text-xs font-semibold text-slate-700 mb-1.5">Usuário (login) *</label>
            <input id="usuarioLogin" type="text" required placeholder="Ex: joao.silva" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
          </div>
          <div>
            <label id="usuarioSenhaLabel" for="usuarioSenha" class="block text-xs font-semibold text-slate-700 mb-1.5">Senha *</label>
            <input id="usuarioSenha" type="password" placeholder="Digite a senha" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500" />
            <p id="usuarioSenhaHint" class="hidden text-[11px] text-slate-500 mt-1">Deixe em branco para manter a senha atual.</p>
          </div>
          <div>
            <label for="usuarioPerfil" class="block text-xs font-semibold text-slate-700 mb-1.5">Perfil de acesso *</label>
            <select id="usuarioPerfil" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500">
              <option value="atendimento">Atendimento (Padrão)</option>
              <option value="admin">Administrador</option>
            </select>
          </div>
          <div id="usuarioFormError" class="hidden text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"></div>
          <div class="pt-2 flex items-center justify-end gap-2.5">
            <button type="button" data-close-modal="modalUsuario" class="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
            <button type="submit" class="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 shadow-sm">Salvar Usuário</button>
          </div>
        </form>
      </div>
    </div>
  `);

  document.getElementById('btnNovoUsuario').addEventListener('click', () => openUsuarioModal());
  document.getElementById('formUsuario').addEventListener('submit', saveUsuario);

  document.getElementById('usuariosTableBody').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'editar') openUsuarioModal(id);
    if (action === 'desativar') toggleUsuarioAtivoConfirm(id, false);
    if (action === 'reativar') toggleUsuarioAtivoConfirm(id, true);
  });
}

export function renderUsuarios() {
  const tbody = document.getElementById('usuariosTableBody');
  if (!tbody) return;
  const session = authService.getSession();
  const list = authService.getUsers();

  tbody.innerHTML = list.map(u => {
    const isSelf = Boolean(session && session.id === u.id);
    return `
      <tr class="hover:bg-slate-50/70 transition-colors ${u.ativo === false ? 'opacity-70' : ''}">
        <td class="px-5 py-3.5 font-semibold text-slate-900">
          ${escapeHtml(u.name)}
          ${isSelf ? '<span class="ml-1.5 text-[10px] font-semibold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded">Você</span>' : ''}
        </td>
        <td class="px-4 py-3.5 text-slate-600 font-mono text-xs">${escapeHtml(u.user)}</td>
        <td class="px-4 py-3.5">${badgeUserRole(u.role)}</td>
        <td class="px-4 py-3.5">${badgeUserStatus(u.ativo)}</td>
        <td class="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
          <button type="button" data-action="editar" data-id="${escapeHtml(u.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors">Editar / Senha</button>
          ${!isSelf ? (u.ativo !== false
            ? `<button type="button" data-action="desativar" data-id="${escapeHtml(u.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors">Desativar</button>`
            : `<button type="button" data-action="reativar" data-id="${escapeHtml(u.id)}" class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors">Reativar</button>`
          ) : ''}
        </td>
      </tr>
    `;
  }).join('');
}

export function openUsuarioModal(id = null) {
  document.getElementById('formUsuario').reset();
  document.getElementById('usuarioId').value = id || '';
  document.getElementById('usuarioFormError').classList.add('hidden');
  const passInput = document.getElementById('usuarioSenha');
  const passHint = document.getElementById('usuarioSenhaHint');
  const passLabel = document.getElementById('usuarioSenhaLabel');

  if (id) {
    const u = authService.getUserById(id);
    if (!u) return;
    document.getElementById('modalUsuarioTitle').textContent = 'Editar Usuário / Alterar Senha';
    document.getElementById('usuarioNome').value = u.name;
    document.getElementById('usuarioLogin').value = u.user;
    document.getElementById('usuarioPerfil').value = u.role;
    passInput.required = false;
    passLabel.textContent = 'Nova senha (opcional)';
    passHint.classList.remove('hidden');
  } else {
    document.getElementById('modalUsuarioTitle').textContent = 'Novo Usuário';
    passInput.required = true;
    passLabel.textContent = 'Senha *';
    passHint.classList.add('hidden');
  }
  openModal('modalUsuario');
}

function saveUsuario(e) {
  e.preventDefault();
  const id = document.getElementById('usuarioId').value;
  const payload = {
    name: document.getElementById('usuarioNome').value,
    user: document.getElementById('usuarioLogin').value,
    pass: document.getElementById('usuarioSenha').value,
    role: document.getElementById('usuarioPerfil').value
  };
  const errBox = document.getElementById('usuarioFormError');
  try {
    if (id) {
      authService.updateUser(id, payload);
      appCtx.onSessionChanged(authService.getSession());
      showToast('Usuário atualizado com sucesso!');
    } else {
      authService.createUser(payload);
      showToast('Novo usuário criado!');
    }
    closeModal('modalUsuario');
    renderUsuarios();
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  }
}

function toggleUsuarioAtivoConfirm(id, ativar) {
  const u = authService.getUserById(id);
  if (!u) return;
  openConfirm({
    title: ativar ? 'Reativar usuário?' : 'Desativar usuário?',
    message: ativar
      ? `Deseja reativar o acesso de "${u.name}" (${u.user})?`
      : `Deseja desativar o acesso de "${u.name}" (${u.user})? Ele não conseguirá mais entrar no sistema.`,
    confirmLabel: ativar ? 'Reativar' : 'Desativar',
    variant: ativar ? 'success' : 'danger',
    onConfirm: () => {
      try {
        authService.setUserAtivo(id, ativar);
        showToast(ativar ? 'Usuário reativado!' : 'Usuário desativado.');
        renderUsuarios();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });
}
