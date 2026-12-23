import { DEFAULT_BUS_MODEL_ID, getBusModel, getBusModelValidSeats } from '../config.js';
import { store } from '../store/localStorageAdapter.js';
import {
  countReservaSeats,
  genId,
  getReservaOnibusNumero,
  getReservaSeats,
  getViagemOnibusList,
  getViagemTotalVagas
} from '../utils/formatters.js';

export const viagensService = {
  getAll() {
    return [...store.getCollection('viagens')].sort((a, b) => a.data_saida.localeCompare(b.data_saida));
  },

  getById(id) {
    return store.getCollection('viagens').find((v) => v.id === id);
  },

  /**
   * Retorna a lista normalizada de ônibus da viagem (com modelo e capacidade).
   */
  getOnibusList(id) {
    const v = this.getById(id);
    return getViagemOnibusList(v).map((bus) => {
      const model = getBusModel(bus.modelo_id);
      return {
        ...bus,
        modelo_nome: model.nome,
        modelo_curto: model.nomeCurto,
        oficial: model.oficial,
        vagas_totais: model.totalPadrao
      };
    });
  },

  /**
   * Calcula a ocupação real da viagem (somando múltiplas poltronas) e
   * também detalha os números por ônibus.
   */
  getVagasInfo(id) {
    const v = this.getById(id);
    if (!v) {
      return {
        totais: 0,
        ocupadas: 0,
        disponiveis: 0,
        poltronasAtribuidas: 0,
        reservasCount: 0,
        pct: 0,
        qtdOnibus: 0,
        porOnibus: []
      };
    }

    const onibusList = getViagemOnibusList(v);
    const reservas = store.getCollection('reservas').filter((r) => r.viagem_id === id);
    const hasExplicitOnibus = Array.isArray(v.onibus_lista) && v.onibus_lista.length > 0;
    const validNumbers = new Set(onibusList.map((o) => o.numero));

    const statsByBus = new Map();
    for (const bus of onibusList) {
      const model = getBusModel(bus.modelo_id);
      const busTotal = hasExplicitOnibus
        ? model.totalPadrao
        : (Number(v.vagas_totais) || model.totalPadrao);

      statsByBus.set(bus.numero, {
        numero: bus.numero,
        modelo_id: model.id,
        modelo_nome: model.nome,
        modelo_curto: model.nomeCurto,
        oficial: model.oficial,
        identificacao: bus.identificacao,
        vagas_totais: busTotal,
        ocupadas: 0,
        disponiveis: busTotal,
        poltronasAtribuidas: 0,
        reservasCount: 0,
        maiorPoltrona: 0,
        pct: 0
      });
    }

    let ocupadasTotal = 0;
    let poltronasAtribuidasTotal = 0;

    for (const r of reservas) {
      const seats = getReservaSeats(r);
      const qtd = countReservaSeats(r);
      const rawBusNum = getReservaOnibusNumero(r);
      // Reservas legadas ou sem ônibus válido são contabilizadas no primeiro ônibus disponível
      const targetNum = validNumbers.has(rawBusNum) ? rawBusNum : onibusList[0].numero;
      const busStat = statsByBus.get(targetNum);

      ocupadasTotal += qtd;
      poltronasAtribuidasTotal += seats.length;

      if (busStat) {
        busStat.ocupadas += qtd;
        busStat.poltronasAtribuidas += seats.length;
        busStat.reservasCount += 1;
        if (seats.length > 0) {
          const maxInRes = Math.max(...seats);
          if (maxInRes > busStat.maiorPoltrona) {
            busStat.maiorPoltrona = maxInRes;
          }
        }
      }
    }

    const porOnibus = onibusList.map((bus) => {
      const s = statsByBus.get(bus.numero);
      s.disponiveis = Math.max(0, s.vagas_totais - s.ocupadas);
      s.pct = s.vagas_totais > 0 ? Math.min(100, Math.round((s.ocupadas / s.vagas_totais) * 100)) : 0;
      return s;
    });

    const totais = getViagemTotalVagas(v);
    const disponiveis = Math.max(0, totais - ocupadasTotal);
    const pct = totais > 0 ? Math.min(100, Math.round((ocupadasTotal / totais) * 100)) : 0;

    return {
      totais,
      ocupadas: ocupadasTotal,
      disponiveis,
      poltronasAtribuidas: poltronasAtribuidasTotal,
      reservasCount: reservas.length,
      pct,
      qtdOnibus: onibusList.length,
      porOnibus
    };
  },

  /**
   * Normaliza e valida a lista de ônibus enviada pelo formulário.
   */
  normalizeOnibusList(payload) {
    if (Array.isArray(payload.onibus_lista) && payload.onibus_lista.length > 0) {
      const usedNumbers = new Set();
      let nextNum = 1;

      return payload.onibus_lista.map((item) => {
        let numero = parseInt(item?.numero, 10);
        if (Number.isNaN(numero) || numero < 1 || usedNumbers.has(numero)) {
          while (usedNumbers.has(nextNum)) nextNum += 1;
          numero = nextNum;
        }
        usedNumbers.add(numero);
        if (numero >= nextNum) nextNum = numero + 1;

        const model = getBusModel(item?.modelo_id);
        return {
          numero,
          modelo_id: model.id,
          identificacao: String(item?.identificacao ?? '').trim()
        };
      }).sort((a, b) => a.numero - b.numero);
    }

    const fallbackModel = getBusModel(payload.modelo_onibus || DEFAULT_BUS_MODEL_ID);
    return [
      {
        numero: 1,
        modelo_id: fallbackModel.id,
        identificacao: ''
      }
    ];
  },

  validatePayload(payload, ignoreId = null) {
    const titulo = String(payload.titulo ?? '').trim();
    const rota = String(payload.rota ?? '').trim();
    const data_saida = String(payload.data_saida ?? '').trim();
    const data_retorno = String(payload.data_retorno ?? '').trim();
    const valor_padrao = Number(payload.valor_padrao);

    if (!titulo || !rota) throw new Error('Informe título e rota da viagem.');
    if (!data_saida || !data_retorno) throw new Error('Informe as datas de saída e retorno.');
    if (data_retorno < data_saida) throw new Error('A data de retorno não pode ser anterior à saída.');
    if (Number.isNaN(valor_padrao) || valor_padrao < 0) throw new Error('Informe um valor padrão válido.');

    const onibus_lista = this.normalizeOnibusList(payload);
    if (onibus_lista.length < 1) {
      throw new Error('A viagem precisa ter pelo menos 1 ônibus cadastrado.');
    }

    const hasExplicitOnibus = Array.isArray(payload.onibus_lista) && payload.onibus_lista.length > 0;
    const vagas_totais = hasExplicitOnibus
      ? onibus_lista.reduce((acc, o) => acc + getBusModel(o.modelo_id).totalPadrao, 0)
      : (parseInt(payload.vagas_totais, 10) || getBusModel(onibus_lista[0].modelo_id).totalPadrao);

    if (Number.isNaN(vagas_totais) || vagas_totais < 1) {
      throw new Error('Informe ao menos 1 vaga.');
    }

    if (ignoreId) {
      const reservasViagem = store.getCollection('reservas').filter((r) => r.viagem_id === ignoreId);
      const busMap = new Map(onibus_lista.map((o) => [o.numero, o]));

      // Verifica se algum ônibus com passageiros foi removido ou reduzido abaixo do uso atual
      const usoPorOnibus = new Map();
      for (const r of reservasViagem) {
        const busNum = getReservaOnibusNumero(r);
        const seats = getReservaSeats(r);
        const atual = usoPorOnibus.get(busNum) || { ocupadas: 0, reservas: 0, poltronas: new Set() };
        atual.ocupadas += countReservaSeats(r);
        atual.reservas += 1;
        seats.forEach((s) => atual.poltronas.add(s));
        usoPorOnibus.set(busNum, atual);
      }

      for (const [busNum, uso] of usoPorOnibus.entries()) {
        const novoBus = busMap.get(busNum);
        if (!novoBus) {
          throw new Error(
            `Não é possível remover o Ônibus ${busNum} pois existem ${uso.reservas} reserva(s) vinculada(s) a ele. Transfira os passageiros para outro ônibus antes.`
          );
        }
        const model = getBusModel(novoBus.modelo_id);
        if (uso.ocupadas > model.totalPadrao) {
          throw new Error(
            `O Ônibus ${busNum} não pode usar o modelo "${model.nome}" (${model.totalPadrao} vagas), pois já possui ${uso.ocupadas} lugares ocupados.`
          );
        }
        // Garante que nenhuma poltrona já reservada fique inexistente ao trocar o modelo do ônibus
        const validSet = new Set(getBusModelValidSeats(model));
        const invalida = [...uso.poltronas].sort((a, b) => a - b).find((seat) => !validSet.has(seat));
        if (invalida !== undefined) {
          throw new Error(
            `O Ônibus ${busNum} não pode mudar para "${model.nome}", pois já existe passageiro na poltrona ${String(invalida).padStart(2, '0')} (inexistente neste modelo).`
          );
        }
      }
    }

    return {
      titulo,
      rota,
      data_saida,
      data_retorno,
      valor_padrao,
      vagas_totais,
      qtd_onibus: onibus_lista.length,
      modelo_onibus: onibus_lista[0].modelo_id,
      onibus_lista,
      descricao: String(payload.descricao ?? '').trim(),
      status: ['Ativa', 'Finalizada', 'Cancelada'].includes(payload.status) ? payload.status : 'Ativa'
    };
  },

  create(payload) {
    const clean = this.validatePayload(payload);
    const nova = { id: genId('via'), ...clean };
    store.getCollection('viagens').push(nova);
    store.commit();
    return nova;
  },

  update(id, payload) {
    const v = this.getById(id);
    if (!v) throw new Error('Viagem não encontrada.');
    const clean = this.validatePayload(payload, id);
    Object.assign(v, clean);
    store.commit();
    return v;
  }
};