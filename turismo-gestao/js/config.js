// Chaves de persistência (retrocompatíveis com versões anteriores)
export const STORAGE_KEYS = {
  DB: 'turismogestao_db_v3',
  USERS: 'turismogestao_users_v1',
  SESSION: 'turismogestao_auth_session'
};

export const PAGE_TITLES = {
  dashboard: 'Dashboard',
  clientes: 'Gestão de Clientes',
  viagens: 'Viagens e Roteiros',
  reservas: 'Reservas e Vínculos',
  usuarios: 'Gestão de Usuários'
};

export const DEFAULT_BUS_MODEL_ID = 'dd_54';

// Definição estrutural oficial da Planilha DD 54 Lugares
export const BUS_DD54_CONFIG = {
  id: 'dd_54',
  nome: 'Planilha DD 54 Lugares',
  nomeCurto: 'DD 54',
  totalPadrao: 54,
  oficial: true,
  layoutType: 'dd_54',
  validSeats: Array.from({ length: 54 }, (_, i) => i + 1),
  descricao: 'Double Decker oficial (Piso superior 1–46 leito turismo + Parte de baixo 47–54 cabine cama).',
  upperTitle: 'PISO DE CIMA - LEITO TURISMO',
  lowerTitle: 'PARTE DEBAIXO DD CABINE CAMA',
  upperTopRows: [
    [1, 2, 4, 3],
    [5, 6, 8, 7],
    [9, 10, 12, 11]
  ],
  escadaLeftRows: [
    [13, 14],
    [15, 16]
  ],
  upperBottomRows: [
    [17, 18, 20, 19],
    [21, 22, 24, 23],
    [25, 26, 28, 27],
    [29, 30, 32, 31],
    [33, 34, 36, 35],
    [37, 38, 40, 39],
    [41, 42, 44, 43]
  ],
  upperLastLeft: [45, 46],
  lowerRows: [
    { left: [47, 48], rightType: 'label', rightLabel: 'ENTRADA' },
    { left: [49, 50], rightType: 'seat', rightSeat: 51 },
    { left: [53, 54], rightType: 'seat', rightSeat: 52 }
  ]
};

/**
 * Planilha oficial: Carro Leito 43 Lugares (2300/2301).
 * 31 poltronas no piso superior (1–39, pulando múltiplos de 4) +
 * 12 poltronas no piso inferior (41–55, pulando múltiplos de 4).
 */
export const BUS_LEITO43_CONFIG = {
  id: 'leito_43',
  nome: 'Carro Leito 43 Lugares (2300/2301)',
  nomeCurto: 'Leito 43',
  totalPadrao: 43,
  oficial: true,
  layoutType: 'leito_43',
  validSeats: [
    1, 2, 3,
    5, 6,
    7, 8,
    9, 10, 11,
    13, 14, 15,
    17, 18, 19,
    21, 22, 23,
    25, 26, 27,
    29, 30, 31,
    33, 34, 35,
    37, 38, 39,
    41, 42, 43,
    45, 46, 47,
    49, 50, 51,
    53, 54, 55
  ],
  descricao: 'Double Decker Leito 2+1 (31 poltronas piso superior + 12 poltronas piso inferior; numeração até 55).',
  titulo: 'PLANILHA CARRO LEITO 43 LUGARES',
  codigo: '2300/2301',
  upperRows: [
    { left: [1, 2], rightType: 'seat', rightSeat: 3, tv: true },
    { left: [5, 6], rightType: 'label', rightLabel: 'ESCADA E PORTA', rightVariant: 'red', tv: false },
    { left: [7, 8], rightType: 'label', rightLabel: 'GELADEIRA', rightVariant: 'fridge', tv: true },
    { left: [9, 10], rightType: 'seat', rightSeat: 11, tv: false },
    { left: [13, 14], rightType: 'seat', rightSeat: 15, tv: true },
    { left: [17, 18], rightType: 'seat', rightSeat: 19, tv: false },
    { left: [21, 22], rightType: 'seat', rightSeat: 23, tv: true },
    { left: [25, 26], rightType: 'seat', rightSeat: 27, tv: false },
    { left: [29, 30], rightType: 'seat', rightSeat: 31, tv: true },
    { left: [33, 34], rightType: 'seat', rightSeat: 35, tv: false },
    { left: [37, 38], rightType: 'seat', rightSeat: 39, tv: false }
  ],
  lowerRows: [
    { left: [41, 42], rightSeat: 43 },
    { left: [45, 46], rightSeat: 47 },
    { left: [49, 50], rightSeat: 51 },
    { left: [53, 54], rightSeat: 55 }
  ]
};

/**
 * Planilha oficial: Ônibus LD – Starline (44 Lugares).
 * Lado esquerdo: 24 poltronas (01–44). Lado direito: 20 poltronas (03–40),
 * com ESCADA/PORTA na 2ª fileira e BANHEIRO na última fileira.
 */
export const BUS_STARLINE44_CONFIG = {
  id: 'ld_starline_44',
  nome: 'Ônibus LD – Starline (44 Lugares)',
  nomeCurto: 'Starline 44',
  totalPadrao: 44,
  oficial: true,
  layoutType: 'ld_starline_44',
  validSeats: Array.from({ length: 44 }, (_, i) => i + 1),
  descricao: 'Low Driver Starline 2+2 (44 poltronas, escada e porta na 2ª linha direita e banheiro ao fundo).',
  titulo: 'PLANILHA ONIBUS LD – STARLINE',
  rows: [
    { left: [1, 2], rightType: 'seats', rightSeats: [4, 3] },
    { left: [5, 6], rightType: 'escada_porta' },
    { left: [9, 10], rightType: 'seats', rightSeats: [8, 7] },
    { left: [13, 14], rightType: 'seats', rightSeats: [12, 11] },
    { left: [17, 18], rightType: 'seats', rightSeats: [16, 15] },
    { left: [21, 22], rightType: 'seats', rightSeats: [20, 19] },
    { left: [25, 26], rightType: 'seats', rightSeats: [24, 23] },
    { left: [29, 30], rightType: 'seats', rightSeats: [28, 27] },
    { left: [33, 34], rightType: 'seats', rightSeats: [32, 31] },
    { left: [37, 38], rightType: 'seats', rightSeats: [36, 35] },
    { left: [41, 42], rightType: 'seats', rightSeats: [40, 39] },
    { left: [43, 44], rightType: 'label', rightLabel: 'BANHEIRO' }
  ]
};

/**
 * Catálogo central de modelos oficiais de ônibus.
 */
export const BUS_MODELS = {
  dd_54: BUS_DD54_CONFIG,
  leito_43: BUS_LEITO43_CONFIG,
  ld_starline_44: BUS_STARLINE44_CONFIG
};

// Mapeamento retrocompatível caso existam viagens de teste criadas com os IDs provisórios
const LEGACY_BUS_MODEL_MAP = {
  exec_46_temp: 'ld_starline_44',
  micro_28_temp: 'leito_43'
};

export function getBusModel(modelId) {
  const resolvedId = LEGACY_BUS_MODEL_MAP[modelId] || modelId;
  if (resolvedId && BUS_MODELS[resolvedId]) {
    return BUS_MODELS[resolvedId];
  }
  return BUS_MODELS[DEFAULT_BUS_MODEL_ID];
}

export function getBusModelValidSeats(modelOrId) {
  const model = typeof modelOrId === 'string' ? getBusModel(modelOrId) : (modelOrId || getBusModel(DEFAULT_BUS_MODEL_ID));
  if (Array.isArray(model.validSeats) && model.validSeats.length > 0) {
    return [...model.validSeats].sort((a, b) => a - b);
  }
  return Array.from({ length: model.totalPadrao || 0 }, (_, i) => i + 1);
}

/**
 * Formata a lista de poltronas válidas em intervalos compactos (ex.: "01–03, 05–11...").
 */
export function formatValidSeatsSummary(modelOrId) {
  const seats = getBusModelValidSeats(modelOrId);
  if (seats.length === 0) return '-';
  const pad = (n) => String(n).padStart(2, '0');
  const ranges = [];
  let start = seats[0];
  let end = seats[0];

  for (let i = 1; i < seats.length; i += 1) {
    if (seats[i] === end + 1) {
      end = seats[i];
    } else {
      ranges.push(start === end ? pad(start) : `${pad(start)}–${pad(end)}`);
      start = seats[i];
      end = seats[i];
    }
  }
  ranges.push(start === end ? pad(start) : `${pad(start)}–${pad(end)}`);
  return ranges.join(', ');
}

export function getBusModelsList() {
  return Object.values(BUS_MODELS);
}

export const PAYMENT_STATUS_BADGE = {
  Pago: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Sinal: 'bg-amber-50 text-amber-700 border-amber-200',
  Pendente: 'bg-rose-50 text-rose-700 border-rose-200'
};

export const TRIP_STATUS_BADGE = {
  Ativa: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Finalizada: 'bg-slate-100 text-slate-600 border-slate-200',
  Cancelada: 'bg-rose-50 text-rose-700 border-rose-200'
};