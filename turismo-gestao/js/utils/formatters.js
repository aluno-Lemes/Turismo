import { DEFAULT_BUS_MODEL_ID, getBusModel } from '../config.js';

export function formatCurrency(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatDate(isoDate) {
  if (!isoDate) return '-';
  const [y, m, d] = String(isoDate).split('T')[0].split('-');
  return d && m && y ? `${d}/${m}/${y}` : isoDate;
}

export function formatSeat(num) {
  if (num === null || num === undefined || num === '') return '-';
  return String(num).padStart(2, '0');
}

export function getReservaSeats(reserva) {
  if (!reserva) return [];
  if (Array.isArray(reserva.poltronas) && reserva.poltronas.length > 0) {
    return [...new Set(reserva.poltronas.map(Number).filter((n) => !Number.isNaN(n) && n > 0))].sort((a, b) => a - b);
  }
  if (reserva.poltrona !== null && reserva.poltrona !== undefined && reserva.poltrona !== '') {
    const n = Number(reserva.poltrona);
    return !Number.isNaN(n) && n > 0 ? [n] : [];
  }
  return [];
}

export function countReservaSeats(reserva) {
  return Math.max(1, getReservaSeats(reserva).length);
}

export function formatSeats(reservaOrArr) {
  const arr = Array.isArray(reservaOrArr) ? reservaOrArr : getReservaSeats(reservaOrArr);
  if (!arr.length) return '-';
  return arr.map(formatSeat).join(', ');
}

/**
 * Retorna a lista normalizada de ônibus de uma viagem.
 * Retrocompatível com viagens antigas que não possuíam `onibus_lista`.
 */
export function getViagemOnibusList(viagem) {
  if (viagem && Array.isArray(viagem.onibus_lista) && viagem.onibus_lista.length > 0) {
    return viagem.onibus_lista
      .map((item, idx) => {
        const model = getBusModel(item?.modelo_id);
        return {
          numero: parseInt(item?.numero, 10) || idx + 1,
          modelo_id: model.id,
          identificacao: String(item?.identificacao ?? '').trim()
        };
      })
      .sort((a, b) => a.numero - b.numero);
  }

  const fallbackModel = getBusModel(viagem?.modelo_onibus || DEFAULT_BUS_MODEL_ID);
  return [
    {
      numero: 1,
      modelo_id: fallbackModel.id,
      identificacao: ''
    }
  ];
}

export function getViagemOnibusByNumero(viagem, onibusNumero = 1) {
  const list = getViagemOnibusList(viagem);
  const num = parseInt(onibusNumero, 10);
  return list.find((o) => o.numero === num) || list[0];
}

export function getViagemTotalVagas(viagem) {
  if (!viagem) return 0;
  if (Array.isArray(viagem.onibus_lista) && viagem.onibus_lista.length > 0) {
    return getViagemOnibusList(viagem).reduce((acc, o) => acc + getBusModel(o.modelo_id).totalPadrao, 0);
  }
  return Number(viagem.vagas_totais) || getBusModel(viagem.modelo_onibus).totalPadrao;
}

/**
 * Retorna o número do ônibus vinculado a uma reserva.
 * Reservas antigas sem esse campo são tratadas como Ônibus 1.
 */
export function getReservaOnibusNumero(reserva) {
  const parsed = parseInt(reserva?.onibus_numero, 10);
  return !Number.isNaN(parsed) && parsed > 0 ? parsed : 1;
}

export function formatOnibusLabel(onibusNumero, viagem = null, includeModel = false) {
  const num = parseInt(onibusNumero, 10) || 1;
  if (!viagem) return `Ônibus ${num}`;
  const bus = getViagemOnibusByNumero(viagem, num);
  const parts = [`Ônibus ${bus.numero}`];
  if (bus.identificacao) parts.push(bus.identificacao);
  if (includeModel) parts.push(getBusModel(bus.modelo_id).nomeCurto);
  return parts.join(' • ');
}

// Retrocompatível com registros antigos que possuíam apenas valor_pago
export function getReservaValorCobrado(reserva) {
  if (!reserva) return 0;
  if (reserva.valor_cobrado !== undefined && reserva.valor_cobrado !== null) {
    return Number(reserva.valor_cobrado) || 0;
  }
  return Number(reserva.valor_pago) || 0;
}

export function getReservaValorPago(reserva) {
  if (!reserva) return 0;
  if (reserva.valor_cobrado !== undefined && reserva.valor_cobrado !== null) {
    return Number(reserva.valor_pago) || 0;
  }
  // Registros legados: Pendente não tinha dinheiro efetivamente recebido
  return reserva.status_pagamento === 'Pendente' ? 0 : (Number(reserva.valor_pago) || 0);
}

export function getReservaSaldo(reserva) {
  return Math.max(0, getReservaValorCobrado(reserva) - getReservaValorPago(reserva));
}

export function calcAge(isoDate) {
  if (!isoDate) return null;
  const [y, m, d] = String(isoDate).split('T')[0].split('-').map(Number);
  if (!y || !m || !d) return null;
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = (today.getMonth() + 1) - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export function genId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function todayIso() {
  return new Date().toISOString().split('T')[0];
}