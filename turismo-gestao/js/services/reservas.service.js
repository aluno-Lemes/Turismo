import { formatValidSeatsSummary, getBusModel, getBusModelValidSeats } from '../config.js';
import { store } from '../store/localStorageAdapter.js';
import {
  countReservaSeats,
  formatSeat,
  genId,
  getReservaOnibusNumero,
  getReservaSeats,
  getViagemOnibusList,
  todayIso
} from '../utils/formatters.js';
import { clientesService } from './clientes.service.js';
import { viagensService } from './viagens.service.js';

export const reservasService = {
  getAll() {
    return [...store.getCollection('reservas')].sort((a, b) => b.data_reserva.localeCompare(a.data_reserva));
  },

  getById(id) {
    return store.getCollection('reservas').find((r) => r.id === id);
  },

  getByCliente(clienteId) {
    return store.getCollection('reservas').filter((r) => r.cliente_id === clienteId);
  },

  getByViagem(viagemId, onibusNumero = null) {
    const list = store.getCollection('reservas').filter((r) => r.viagem_id === viagemId);
    if (onibusNumero === null || onibusNumero === undefined || onibusNumero === '') {
      return list;
    }
    const targetNum = parseInt(onibusNumero, 10);
    return list.filter((r) => getReservaOnibusNumero(r) === targetNum);
  },

  validateOnibus(viagemId, onibusNumeroInput = null) {
    const via = viagensService.getById(viagemId);
    if (!via) throw new Error('Selecione uma viagem válida.');
    const onibusList = getViagemOnibusList(via);

    if (onibusNumeroInput === null || onibusNumeroInput === undefined || onibusNumeroInput === '') {
      return onibusList[0];
    }
    const num = parseInt(onibusNumeroInput, 10);
    const found = onibusList.find((o) => o.numero === num);
    if (!found) {
      throw new Error(`O Ônibus ${onibusNumeroInput} não está cadastrado nesta viagem.`);
    }
    return found;
  },

  /**
   * Valida poltronas considerando o modelo do ônibus específico e
   * evitando conflito apenas dentro do mesmo (viagem, ônibus).
   */
  validateSeats(viagemId, onibusNumero, poltronasInput, ignoreReservaId = null) {
    const rawList = Array.isArray(poltronasInput)
      ? poltronasInput
      : String(poltronasInput ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!rawList.length) return [];

    const via = viagensService.getById(viagemId);
    if (!via) throw new Error('Selecione uma viagem válida.');
    const bus = this.validateOnibus(viagemId, onibusNumero);
    const model = getBusModel(bus.modelo_id);
    const validSeatsSet = new Set(getBusModelValidSeats(model));

    const seats = [...new Set(rawList.map((v) => parseInt(v, 10)).filter((n) => !Number.isNaN(n)))].sort((a, b) => a - b);
    const reservasNoOnibus = this.getByViagem(viagemId, bus.numero);

    for (const seatNum of seats) {
      if (!validSeatsSet.has(seatNum)) {
        throw new Error(
          `A poltrona ${formatSeat(seatNum)} não existe no Ônibus ${bus.numero} (${model.nome}). Poltronas válidas: ${formatValidSeatsSummary(model)}.`
        );
      }
      const conflict = reservasNoOnibus.find(
        (r) => r.id !== ignoreReservaId && getReservaSeats(r).includes(seatNum)
      );
      if (conflict) {
        throw new Error(`A poltrona ${formatSeat(seatNum)} do Ônibus ${bus.numero} já está ocupada por outro passageiro.`);
      }
    }
    return seats;
  },

  normalizeFinancials(payload) {
    const valorCobrado = Number(payload.valor_cobrado);
    if (Number.isNaN(valorCobrado) || valorCobrado < 0) {
      throw new Error('Informe um valor válido a ser cobrado.');
    }
    const status = ['Pago', 'Sinal', 'Pendente'].includes(payload.status_pagamento)
      ? payload.status_pagamento
      : 'Pendente';

    let valorPago = payload.valor_pago === '' || payload.valor_pago === undefined || payload.valor_pago === null
      ? (status === 'Pago' ? valorCobrado : 0)
      : Number(payload.valor_pago);

    if (Number.isNaN(valorPago) || valorPago < 0) {
      throw new Error('Informe um valor pago válido.');
    }
    if (status === 'Pago' && valorPago === 0 && valorCobrado > 0) {
      valorPago = valorCobrado;
    }
    if (status === 'Pendente') {
      valorPago = 0;
    }

    return { valor_cobrado: valorCobrado, valor_pago: valorPago, status_pagamento: status };
  },

  create(payload) {
    const cli = clientesService.getById(payload.cliente_id);
    if (!cli || !cli.ativo) {
      throw new Error('Apenas clientes ativos podem receber novas reservas.');
    }

    const bus = this.validateOnibus(payload.viagem_id, payload.onibus_numero);
    const seats = this.validateSeats(payload.viagem_id, bus.numero, payload.poltronas ?? payload.poltrona);
    const neededSeats = Math.max(1, seats.length);

    const vagas = viagensService.getVagasInfo(payload.viagem_id);
    const busInfo = vagas.porOnibus.find((b) => b.numero === bus.numero);
    const vagasLivresNoBus = busInfo ? busInfo.disponiveis : vagas.disponiveis;

    if (neededSeats > vagasLivresNoBus) {
      throw new Error(
        `Vagas insuficientes no Ônibus ${bus.numero}: restam apenas ${vagasLivresNoBus} vaga(s) livre(s) neste ônibus.`
      );
    }

    const fin = this.normalizeFinancials(payload);
    const nova = {
      id: genId('res'),
      cliente_id: payload.cliente_id,
      viagem_id: payload.viagem_id,
      onibus_numero: bus.numero,
      poltrona: seats[0] || null,
      poltronas: seats,
      ...fin,
      descricao_reserva: String(payload.descricao_reserva ?? '').trim(),
      data_reserva: todayIso()
    };
    store.getCollection('reservas').push(nova);
    store.commit();
    return nova;
  },

  update(id, payload) {
    const r = this.getById(id);
    if (!r) throw new Error('Reserva não encontrada.');

    const oldBusNum = getReservaOnibusNumero(r);
    const bus = this.validateOnibus(payload.viagem_id, payload.onibus_numero ?? oldBusNum);
    const seats = this.validateSeats(payload.viagem_id, bus.numero, payload.poltronas ?? payload.poltrona, id);
    const neededSeats = Math.max(1, seats.length);

    const vagas = viagensService.getVagasInfo(payload.viagem_id);
    const busInfo = vagas.porOnibus.find((b) => b.numero === bus.numero);
    const vagasLivresNoBus = busInfo ? busInfo.disponiveis : vagas.disponiveis;

    if (payload.viagem_id !== r.viagem_id || bus.numero !== oldBusNum) {
      if (neededSeats > vagasLivresNoBus) {
        throw new Error(
          `O Ônibus ${bus.numero} possui apenas ${vagasLivresNoBus} vaga(s) livre(s) para transferir esta reserva.`
        );
      }
    } else {
      const delta = neededSeats - countReservaSeats(r);
      if (delta > vagasLivresNoBus) {
        throw new Error(
          `Não há vagas suficientes no Ônibus ${bus.numero} para adicionar mais poltrona(s) (${vagasLivresNoBus} livre(s)).`
        );
      }
    }

    const fin = this.normalizeFinancials(payload);
    Object.assign(r, {
      viagem_id: payload.viagem_id,
      onibus_numero: bus.numero,
      poltrona: seats[0] || null,
      poltronas: seats,
      ...fin,
      descricao_reserva: String(payload.descricao_reserva ?? '').trim()
    });
    store.commit();
    return r;
  }
};