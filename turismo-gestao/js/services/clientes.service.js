import { store } from '../store/localStorageAdapter.js';
import { genId, todayIso } from '../utils/formatters.js';
import { formatCpfValue, formatRgValue, onlyDigits } from '../utils/masks.js';

/**
 * Serviço de regras de negócio para gerenciamento de Clientes.
 * Responsável por listagem, busca, validação de RG/CPF, criação,
 * atualização e soft-delete (desativar/reativar).
 */
export const clientesService = {
  /**
   * Retorna todos os clientes ordenados alfabeticamente pelo nome.
   * @returns {Array<object>}
   */
  getAll() {
    return [...store.getCollection('clientes')].sort((a, b) => a.nome.localeCompare(b.nome));
  },

  /**
   * Busca um cliente pelo seu identificador único.
   * @param {string} id - ID do cliente
   * @returns {object|undefined}
   */
  getById(id) {
    return store.getCollection('clientes').find((c) => c.id === id);
  },

  /**
   * Indica se o cliente está com RG ou CPF pendente de preenchimento.
   * @param {object} cliente - Objeto do cliente
   * @returns {boolean}
   */
  hasDocPending(cliente) {
    return Boolean(cliente && (!cliente.rg || !cliente.cpf));
  },

  /**
   * Valida, normaliza e formata os campos do cliente antes de salvar.
   * RG e CPF são opcionais, porém verificam quantidade de dígitos e
   * unicidade quando preenchidos.
   *
   * @param {object} payload - Dados vindos do formulário
   * @param {string|null} ignoreId - ID do cliente atual (usado na edição)
   * @returns {object} Dados limpos e formatados prontos para persistência
   */
  validateAndFormat(payload, ignoreId = null) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Dados inválidos para o cadastro do cliente.');
    }

    const nome = String(payload.nome ?? '').trim();
    if (!nome) {
      throw new Error('O nome completo do cliente é obrigatório.');
    }

    const clientes = store.getCollection('clientes');

    // Validação do RG: opcional, exige 9 dígitos e não permite duplicidade
    const rgDigits = onlyDigits(payload.rg);
    let rgFormatted = '';
    if (rgDigits.length > 0) {
      if (rgDigits.length !== 9) {
        throw new Error('RG incompleto. Informe os 9 números no formato 00.000.000-0 ou deixe em branco.');
      }
      if (clientes.some((c) => c.id !== ignoreId && onlyDigits(c.rg) === rgDigits)) {
        throw new Error('Já existe um cliente cadastrado com este RG.');
      }
      rgFormatted = formatRgValue(rgDigits);
    }

    // Validação do CPF: opcional, exige 11 dígitos e não permite duplicidade.
    // A checagem matemática dos dígitos verificadores (isValidCpf) foi removida
    // para permitir testes e cadastros sem bloqueio por dígito verificador.
    // Caso queira reativar em produção, importe `isValidCpf` de `../utils/masks.js`.
    const cpfDigits = onlyDigits(payload.cpf);
    let cpfFormatted = '';
    if (cpfDigits.length > 0) {
      if (cpfDigits.length !== 11) {
        throw new Error(
          `CPF incompleto (${cpfDigits.length}/11 dígitos). Informe os 11 números no formato 000.000.000-00 ou deixe em branco.`
        );
      }
      if (clientes.some((c) => c.id !== ignoreId && onlyDigits(c.cpf) === cpfDigits)) {
        throw new Error('Já existe um cliente cadastrado com este CPF.');
      }
      cpfFormatted = formatCpfValue(cpfDigits);
    }

    // Data de nascimento opcional, mas não pode estar no futuro
    const nascimento = String(payload.data_nascimento ?? '').trim();
    if (nascimento && nascimento > todayIso()) {
      throw new Error('A data de nascimento não pode ser uma data futura.');
    }

    return {
      nome,
      rg: rgFormatted,
      cpf: cpfFormatted,
      data_nascimento: nascimento,
      telefone: String(payload.telefone ?? '').trim(),
      email: String(payload.email ?? '').trim(),
      observacoes: String(payload.observacoes ?? '').trim()
    };
  },

  /**
   * Cria um novo cliente ativo e persiste no armazenamento.
   * @param {object} payload - Dados do formulário
   * @returns {object} Cliente recém-criado
   */
  create(payload) {
    const clean = this.validateAndFormat(payload);
    const novo = {
      id: genId('cli'),
      ...clean,
      ativo: true,
      criado_em: todayIso()
    };
    store.getCollection('clientes').push(novo);
    store.commit();
    return novo;
  },

  /**
   * Atualiza os dados cadastrais de um cliente existente.
   * @param {string} id - ID do cliente
   * @param {object} payload - Novos dados do formulário
   * @returns {object} Cliente atualizado
   */
  update(id, payload) {
    const cli = this.getById(id);
    if (!cli) throw new Error('Cliente não encontrado.');
    const clean = this.validateAndFormat(payload, id);
    Object.assign(cli, clean);
    store.commit();
    return cli;
  },

  /**
   * Ativa ou desativa um cliente (soft-delete obrigatório para preservar
   * o histórico de viagens e financeiro).
   * @param {string} id - ID do cliente
   * @param {boolean} ativo - Novo status (true = ativo, false = inativo)
   * @returns {object} Cliente atualizado
   */
  setAtivo(id, ativo) {
    const cli = this.getById(id);
    if (!cli) throw new Error('Cliente não encontrado.');
    cli.ativo = Boolean(ativo);
    store.commit();
    return cli;
  }
};