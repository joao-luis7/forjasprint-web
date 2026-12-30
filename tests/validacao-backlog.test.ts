import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ErroApi, extrairMensagemErroApi } from '../src/infrastructure/api/cliente-http.ts';
import {
  LIMITES_BACKLOG,
  montarContextoPrdZeroApi,
  validarEParsearRascunhoHistoriaZeroApi,
  validarFormularioHistoria,
} from '../src/backlog/services/validacao-backlog.ts';

describe('validarEParsearRascunhoHistoriaZeroApi', () => {
  it('aceita JSON valido puro e retorna rascunho normalizado', () => {
    const json = JSON.stringify({
      titulo: '  Lembrete automatico  ',
      descricaoInvest: 'Como cliente, quero receber lembrete, para nao perder o horario.',
      prioridade: 'MUST',
      criteriosBdd: [
        {
          cenario: 'Caminho feliz',
          dado: 'que ha reserva confirmada',
          quando: 'faltam 2 horas',
          entao: 'recebo notificacao',
        },
      ],
    });

    const resultado = validarEParsearRascunhoHistoriaZeroApi(json);
    assert.equal(resultado.valido, true);
    if (resultado.valido) {
      assert.equal(resultado.rascunho.titulo, 'Lembrete automatico');
      assert.equal(resultado.rascunho.prioridade, 'MUST');
      assert.equal(resultado.rascunho.criteriosBdd.length, 1);
    }
  });

  it('aceita JSON envolto em bloco markdown ```json ... ```', () => {
    const bruto = [
      '```json',
      JSON.stringify({
        titulo: 'Reagendamento por link',
        descricaoInvest: 'Como cliente, quero remarcar via link, para economizar tempo.',
        prioridade: 'SHOULD',
        criteriosBdd: [
          {
            cenario: 'Horario livre',
            dado: 'que abri o link valido',
            quando: 'escolho outro horario',
            entao: 'a reserva e atualizada',
          },
        ],
      }),
      '```',
    ].join('\n');

    const resultado = validarEParsearRascunhoHistoriaZeroApi(bruto);
    assert.equal(resultado.valido, true);
  });

  it('rejeita JSON vazio ou com erro de sintaxe', () => {
    assert.equal(validarEParsearRascunhoHistoriaZeroApi('   ').valido, false);
    const invalido = validarEParsearRascunhoHistoriaZeroApi('{ titulo: sem aspas }');
    assert.equal(invalido.valido, false);
    if (!invalido.valido) {
      assert.match(invalido.erros[0], /JSON inválido/);
    }
  });

  it('rejeita chaves extras, prioridade invalida e criteriosBdd vazio', () => {
    const json = JSON.stringify({
      titulo: 'Historia',
      descricaoInvest: 'Como usuario, quero X, para Y.',
      prioridade: 'ALTA',
      criteriosBdd: [],
      extraNaoPermitido: true,
    });

    const resultado = validarEParsearRascunhoHistoriaZeroApi(json);
    assert.equal(resultado.valido, false);
    if (!resultado.valido) {
      assert.ok(resultado.erros.some((e) => e.includes('extraNaoPermitido')));
      assert.ok(resultado.erros.some((e) => e.includes('prioridade')));
      assert.ok(resultado.erros.some((e) => e.includes('criteriosBdd')));
    }
  });
});

describe('montarContextoPrdZeroApi', () => {
  it('retorna null quando nao ha PRD aprovado', () => {
    assert.equal(montarContextoPrdZeroApi(null), null);
  });

  it('trunca PRD longo respeitando o limite de 2000 caracteres', () => {
    const textoLongo = 'A'.repeat(1_500);
    const contexto = montarContextoPrdZeroApi({
      id: 10,
      versao: 2,
      problema: textoLongo,
      necessidade: textoLongo,
      visao: textoLongo,
      requisitosFuncionais: [{ codigo: 'RF-01', faixa: 'Faixa 1', descricao: 'Descricao curta' }],
      regrasNegocio: [{ codigo: 'RN-01', descricao: 'Regra curta' }],
      foraDoEscopoMvp: ['App nativo'],
    });

    assert.ok(contexto !== null);
    assert.ok(contexto.length <= LIMITES_BACKLOG.contextoPromptZeroApi);
    assert.ok(contexto.endsWith('...'));
  });
});

describe('validarFormularioHistoria', () => {
  it('valida historia completa e aponta erros obrigatorios', () => {
    const ok = validarFormularioHistoria({
      epicoId: 11,
      titulo: 'Reserva online',
      descricaoInvest: 'Como cliente, quero reservar, para economizar tempo.',
      prioridade: 'MUST',
      criteriosBdd: [
        {
          cenario: 'Caminho feliz',
          dado: 'que ha horario livre',
          quando: 'confirmo',
          entao: 'reserva e salva',
        },
      ],
    });
    assert.equal(ok, null);

    assert.match(
      validarFormularioHistoria({
        epicoId: null,
        titulo: 'Reserva online',
        descricaoInvest: 'Como cliente...',
        prioridade: 'MUST',
        criteriosBdd: [{ cenario: 'C', dado: 'D', quando: 'Q', entao: 'E' }],
      }) ?? '',
      /Épico Pai/
    );

    assert.match(
      validarFormularioHistoria({
        epicoId: 11,
        titulo: 'Reserva online',
        descricaoInvest: 'Como cliente...',
        prioridade: 'MUST',
        criteriosBdd: [],
      }) ?? '',
      /BDD/
    );
  });
});

describe('extrairMensagemErroApi', () => {
  it('prioriza erros de campo, depois mensagem especifica, depois mapa de status', () => {
    const erroCampos = new ErroApi(400, 'VALIDACAO', 'Erro geral', [
      { campo: 'titulo', mensagem: 'Titulo obrigatorio.' },
      { campo: 'prioridade', mensagem: 'Prioridade invalida.' },
    ]);
    assert.equal(
      extrairMensagemErroApi(erroCampos, 'Padrao'),
      'Titulo obrigatorio. Prioridade invalida.'
    );

    const erroGenericoStatus = new ErroApi(
      422,
      'ERRO_SCHEMA',
      'Nao foi possivel concluir a operacao.'
    );
    assert.equal(
      extrairMensagemErroApi(erroGenericoStatus, 'Padrao', { 422: 'Falha de schema.' }),
      'Falha de schema.'
    );

    const erroEspecifico = new ErroApi(409, 'CONFLITO', 'Sessao ja existe.');
    assert.equal(
      extrairMensagemErroApi(erroEspecifico, 'Padrao', { 409: 'Fallback 409.' }),
      'Sessao ja existe.'
    );

    assert.match(
      extrairMensagemErroApi(new TypeError('Failed to fetch'), 'Padrao'),
      /conectar ao servidor/
    );
  });
});
