import { STORAGE_KEYS } from '../config.js';
import { store } from '../store/localStorageAdapter.js';
import { genId } from '../utils/formatters.js';

/**
 * Controle de acesso local (apenas demonstração no GitHub Pages).
 * Em produção, substitua por Firebase Authentication ou Supabase Auth.
 */
export const authService = {
  getUsers() {
    return store.getUsers();
  },

  getUserById(id) {
    return this.getUsers().find(u => u.id === id);
  },

  getSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSION) || sessionStorage.getItem(STORAGE_KEYS.SESSION);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  isAdmin() {
    const s = this.getSession();
    return Boolean(s && s.role === 'admin');
  },

  login(userInput, passInput, remember = false) {
    const loginClean = String(userInput ?? '').trim().toLowerCase();
    const pass = String(passInput ?? '');
    const found = this.getUsers().find(u => u.user.toLowerCase() === loginClean && u.pass === pass);
    if (!found) {
      throw new Error('Usuário ou senha inválidos.');
    }
    if (found.ativo === false) {
      throw new Error('Este usuário está desativado. Procure um administrador.');
    }
    const session = {
      id: found.id,
      user: found.user,
      name: found.name,
      role: found.role,
      loginAt: new Date().toISOString()
    };
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
    return session;
  },

  logout() {
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    sessionStorage.removeItem(STORAGE_KEYS.SESSION);
  },

  createUser({ name, user, pass, role }) {
    const list = this.getUsers();
    const loginClean = String(user ?? '').trim().toLowerCase();
    if (!String(name ?? '').trim()) throw new Error('Informe o nome de exibição.');
    if (!loginClean) throw new Error('Informe o usuário (login).');
    if (!pass) throw new Error('Informe uma senha para o novo usuário.');
    if (list.some(u => u.user.toLowerCase() === loginClean)) {
      throw new Error('Já existe um usuário com este login.');
    }
    const novo = {
      id: genId('usr'),
      name: name.trim(),
      user: loginClean,
      pass,
      role: role === 'admin' ? 'admin' : 'atendimento',
      ativo: true
    };
    list.push(novo);
    store.saveUsers(list);
    return novo;
  },

  updateUser(id, { name, user, pass, role }) {
    const list = this.getUsers();
    const idx = list.findIndex(u => u.id === id);
    if (idx === -1) throw new Error('Usuário não encontrado.');
    const loginClean = String(user ?? '').trim().toLowerCase();
    if (!String(name ?? '').trim()) throw new Error('Informe o nome de exibição.');
    if (!loginClean) throw new Error('Informe o usuário (login).');
    if (list.some(u => u.id !== id && u.user.toLowerCase() === loginClean)) {
      throw new Error('Outro usuário já utiliza este login.');
    }

    list[idx] = {
      ...list[idx],
      name: name.trim(),
      user: loginClean,
      role: role === 'admin' ? 'admin' : 'atendimento',
      pass: pass ? pass : list[idx].pass
    };
    store.saveUsers(list);

    const session = this.getSession();
    if (session && session.id === id) {
      const updatedSession = {
        ...session,
        user: list[idx].user,
        name: list[idx].name,
        role: list[idx].role
      };
      if (localStorage.getItem(STORAGE_KEYS.SESSION)) {
        localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(updatedSession));
      }
      if (sessionStorage.getItem(STORAGE_KEYS.SESSION)) {
        sessionStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(updatedSession));
      }
    }
    return list[idx];
  },

  setUserAtivo(id, ativo) {
    const session = this.getSession();
    if (session && session.id === id && !ativo) {
      throw new Error('Você não pode desativar a sua própria conta conectada.');
    }
    const list = this.getUsers();
    const target = list.find(u => u.id === id);
    if (!target) throw new Error('Usuário não encontrado.');
    target.ativo = Boolean(ativo);
    store.saveUsers(list);
    return target;
  }
};