export function getSeedData() {
  return {
    clientes: [
      {
        id: 'cli_1',
        nome: 'Mariana Costa Oliveira',
        rg: '12.458.902-3',
        cpf: '529.982.247-25',
        data_nascimento: '1991-04-18',
        telefone: '(43) 99812-3456',
        email: 'mariana.costa@email.com',
        observacoes: 'Prefere janela na parte da frente do ônibus.',
        ativo: true,
        criado_em: '2026-08-10'
      },
      {
        id: 'cli_2',
        nome: 'Roberto Carlos Almeida',
        rg: '08.765.432-1',
        cpf: '',
        data_nascimento: '1983-11-05',
        telefone: '(43) 99123-7788',
        email: 'roberto.almeida@email.com',
        observacoes: 'Vegetariano — informar hotel no café da manhã.',
        ativo: true,
        criado_em: '2026-09-02'
      },
      {
        id: 'cli_3',
        nome: 'Fernanda Souza Lima',
        rg: '15.234.876-0',
        cpf: '111.444.777-35',
        data_nascimento: '',
        telefone: '(43) 98845-1122',
        email: 'fernanda.lima@email.com',
        observacoes: 'Viaja frequentemente com a mãe.',
        ativo: true,
        criado_em: '2026-09-20'
      },
      {
        id: 'cli_4',
        nome: 'José Henrique Martins',
        rg: '06.543.210-9',
        cpf: '390.533.447-05',
        data_nascimento: '1975-02-14',
        telefone: '(43) 99654-0099',
        email: '',
        observacoes: 'Mudou de cidade em novembro. Histórico mantido.',
        ativo: false,
        criado_em: '2026-06-15'
      },
      {
        id: 'cli_5',
        nome: 'Patrícia Mendes Rocha',
        rg: '',
        cpf: '',
        data_nascimento: '1988-09-22',
        telefone: '(43) 99701-5544',
        email: 'patricia.rocha@email.com',
        observacoes: 'Aguardando envio da foto do RG e CPF.',
        ativo: true,
        criado_em: '2026-10-12'
      }
    ],
    viagens: [
      {
        id: 'via_1',
        titulo: 'Feriado em Foz do Iguaçu',
        rota: 'Londrina → Foz do Iguaçu → Cataratas → Paraguai',
        data_saida: '2027-02-12',
        data_retorno: '2027-02-15',
        valor_padrao: 890.00,
        vagas_totais: 54,
        descricao: 'Ônibus leito turismo DD, 3 diárias com café da manhã, ingresso das Cataratas e guia acompanhante.',
        status: 'Ativa'
      },
      {
        id: 'via_2',
        titulo: 'Verão em Florianópolis',
        rota: 'Londrina → Joinville → Florianópolis (Canasvieiras)',
        data_saida: '2027-01-22',
        data_retorno: '2027-01-26',
        valor_padrao: 1350.00,
        vagas_totais: 54,
        descricao: 'Transporte leito turismo DD, hotel a 200m da praia e passeio de escuna opcional.',
        status: 'Ativa'
      },
      {
        id: 'via_3',
        titulo: 'Inverno em Campos do Jordão',
        rota: 'Londrina → São Paulo → Campos do Jordão',
        data_saida: '2026-07-17',
        data_retorno: '2026-07-20',
        valor_padrao: 1180.00,
        vagas_totais: 46,
        descricao: 'City tour no Capivari, fábrica de chocolate e hotel com lareira.',
        status: 'Finalizada'
      }
    ],
    reservas: [
      {
        id: 'res_1',
        cliente_id: 'cli_1',
        viagem_id: 'via_1',
        poltrona: 3,
        poltronas: [3],
        valor_cobrado: 890.00,
        valor_pago: 890.00,
        status_pagamento: 'Pago',
        descricao_reserva: 'Quitado via Pix. Poltrona 03 (janela).',
        data_reserva: '2026-12-01'
      },
      {
        id: 'res_2',
        cliente_id: 'cli_2',
        viagem_id: 'via_1',
        poltrona: 4,
        poltronas: [4],
        valor_cobrado: 890.00,
        valor_pago: 450.00,
        status_pagamento: 'Sinal',
        descricao_reserva: 'Pagou sinal via Pix. Restante até 05/02.',
        data_reserva: '2026-12-04'
      },
      {
        id: 'res_3',
        cliente_id: 'cli_3',
        viagem_id: 'via_2',
        poltrona: 7,
        poltronas: [7, 8],
        valor_cobrado: 2700.00,
        valor_pago: 2700.00,
        status_pagamento: 'Pago',
        descricao_reserva: 'Cartão 3x (2 poltronas). Embarque no Terminal Central.',
        data_reserva: '2026-12-08'
      },
      {
        id: 'res_4',
        cliente_id: 'cli_5',
        viagem_id: 'via_2',
        poltrona: 12,
        poltronas: [12],
        valor_cobrado: 1350.00,
        valor_pago: 0.00,
        status_pagamento: 'Pendente',
        descricao_reserva: 'Aguardando confirmação do pagamento do sinal.',
        data_reserva: '2026-12-14'
      },
      {
        id: 'res_5',
        cliente_id: 'cli_4',
        viagem_id: 'via_3',
        poltrona: 1,
        poltronas: [1],
        valor_cobrado: 1180.00,
        valor_pago: 1180.00,
        status_pagamento: 'Pago',
        descricao_reserva: 'Viagem concluída sem pendências.',
        data_reserva: '2026-06-22'
      },
      {
        id: 'res_6',
        cliente_id: 'cli_1',
        viagem_id: 'via_3',
        poltrona: 2,
        poltronas: [2],
        valor_cobrado: 1100.00,
        valor_pago: 1100.00,
        status_pagamento: 'Pago',
        descricao_reserva: 'Desconto fidelidade aplicado.',
        data_reserva: '2026-06-25'
      }
    ]
  };
}

export function getSeedUsers() {
  return [
    { id: 'usr_admin', user: 'admin', pass: 'turismo2026', name: 'Administrador', role: 'admin', ativo: true },
    { id: 'usr_atend', user: 'atendimento', pass: 'viagem123', name: 'Atendimento', role: 'atendimento', ativo: true }
  ];
}