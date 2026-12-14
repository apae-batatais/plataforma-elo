/**
 * Núcleo no banco (ADR-042, entrega 2): uma implementação de `Armazenamento` que guarda as abas do Núcleo
 * ("nucleo" e "auditoria") em tabelas do Postgres, com os mesmos nomes de coluna das abas de hoje.
 *
 * Assim `lerTabela`, `inserir` e `atualizar` (e as cerca de 250 chamadas dos apps) continuam iguais, e cada módulo
 * troca de armazenamento na sua própria entrega. As regras de negócio, as permissões e a auditoria continuam na
 * camada de aplicação; aqui só se converte linha de planilha em linha de tabela e de volta.
 *
 * Diferença que ajuda: a gravação confere a versão no próprio comando (`WHERE id = ? AND versao = ?`), então duas
 * gravações simultâneas nunca se sobrepõem (só uma vale; a outra recebe `ErroConflito`).
 */
import type { z } from 'zod';
import { ErroArmazenamento, ErroEstruturaAusente, type Armazenamento, type Celula, type Linha } from '@/nucleo/armazenamento/armazenamento';
import { cabecalhoDe, ErroConflito, type DefinicaoTabela } from '@/nucleo/armazenamento/tabela';
import { TABELAS_DO_NUCLEO } from '@/nucleo/estrutura/tabelas';
import type { Banco, Consultas, Valor } from './banco';

/** Planilhas lógicas que passam a morar no banco. */
export const PLANILHAS_NO_BANCO = ['nucleo', 'auditoria'] as const;

type Tipo = 'texto' | 'data' | 'booleano' | 'inteiro' | 'numero' | 'instante' | 'json';

const TIPOS: Record<string, Tipo> = {
  versao: 'inteiro',
  ativo: 'booleano',
  criado_em: 'instante',
  atualizado_em: 'instante',
  'servicos.vagas': 'inteiro',
  'servicos.inicio': 'data',
  'servicos.fim': 'data',
  'pessoas.data_nascimento': 'data',
  'papeis.inicio': 'data',
  'papeis.fim': 'data',
  'vinculos_familiares.responsavel_legal': 'booleano',
  'vinculos_familiares.cuidador_principal': 'booleano',
  'vinculos_familiares.inicio': 'data',
  'vinculos_familiares.fim': 'data',
  'vinculos_servico.entrada': 'data',
  'vinculos_servico.saida': 'data',
  'atribuicoes.inicio': 'data',
  'atribuicoes.fim': 'data',
  'encarregados.inicio': 'data',
  'encarregados.fim': 'data',
  'feriados.data': 'data',
  'eventos.ocorrido_em': 'instante',
  'eventos.detalhes': 'json',
  // Rede: assinaturas e pagamentos (ADR-048)
  'assinaturas.vencimento': 'data',
  'assinaturas.suspensa_por_falta_de_pagamento': 'booleano',
  'assinaturas.aviso_vencimento_em': 'data',
  'assinaturas.aviso_suspensao_em': 'data',
  'pagamentos.recebido_em': 'data',
  'pagamentos.valor_centavos': 'inteiro',
  'pagamentos.vencimento_anterior': 'data',
  'pagamentos.novo_vencimento': 'data',
  // Base de Conhecimento (entrega 4)
  'publicacoes.anexo_tamanho': 'inteiro',
  'publicacoes.exige_ciencia': 'booleano',
  'publicacoes.tem_teste': 'booleano',
  'publicacoes.edicao': 'inteiro',
  'publicacoes.edicao_em': 'instante',
  'publicacoes.publicada_em': 'instante',
  'ciencias.edicao': 'inteiro',
  'ciencias.registrada_em': 'instante',
  'perguntas.edicao': 'inteiro',
  'perguntas.ordem': 'inteiro',
  'perguntas.opcoes': 'json',
  'perguntas.correta': 'inteiro',
  'tentativas_teste.edicao': 'inteiro',
  'tentativas_teste.feita_em': 'instante',
  'tentativas_teste.acertos': 'inteiro',
  'tentativas_teste.total': 'inteiro',
  'tentativas_teste.aprovada': 'booleano',
  'comentarios.escondido_em': 'instante',
  'envios.edicao': 'inteiro',
  'envios.proxima_tentativa': 'instante',
  'envios.tentativas': 'inteiro',
  'envios.enviado_em': 'instante',
  // Talentos, T1 (conta do candidato e currículo)
  'candidatos.confirmado': 'booleano',
  'candidatos.ultima_atividade_em': 'instante',
  'candidatos.anonimizado_em': 'instante',
  'tokens_candidato.expira_em': 'instante',
  'tokens_candidato.usado_em': 'instante',
  'formacoes.inicio': 'data',
  'formacoes.fim': 'data',
  'experiencias.inicio': 'data',
  'experiencias.fim': 'data',
  'arquivos_curriculo.tamanho_bytes': 'inteiro',
  'arquivos_curriculo.enviado_em': 'instante',
  'arquivos_curriculo.apagado_em': 'instante',
  // Talentos, T2 (cargos e perguntas do fit cultural)
  'caracteristicas_cargo.nivel_esperado': 'inteiro',
  'perguntas_fit.escala_max': 'inteiro',
  // Talentos, T3 (vagas, candidaturas e respostas)
  'etapas_do_modelo.posicao': 'inteiro',
  'vagas.publicada_em': 'instante',
  'vagas.encerrada_em': 'instante',
  'candidaturas.etapa_ordem': 'inteiro',
  'historico_etapa_candidatura.etapa_ordem': 'inteiro',
  'historico_etapa_candidatura.entrou_em': 'instante',
  'historico_etapa_candidatura.saiu_em': 'instante',
  'respostas_fit.resposta': 'inteiro',
  'respostas_fit.respondido_em': 'instante',
  'candidaturas_aderencia.calculada_em': 'instante',
  // Parcerias (entrega 5)
  'termos.inicio': 'data',
  'termos.fim': 'data',
  'termos.recursos_proprios': 'numero',
  'termos.limite_ocupacao': 'numero',
  'termo_servicos.inicio': 'data',
  'termo_servicos.fim': 'data',
  'termo_servicos.vagas_oferecidas': 'numero',
  'termo_servicos.vagas_custeadas': 'numero',
  'termo_fontes.valor_inicial': 'numero',
  'termo_fontes.per_capita': 'numero',
  'termo_fontes.recursos_proprios': 'numero',
  'termo_fontes.permite_remanejar': 'booleano',
  'termo_fonte_parcelas.valor': 'numero',
  'termo_fonte_categorias.valor': 'numero',
  'aportes.registrado_em': 'data',
  'aportes.inicio': 'data',
  'aportes.fim': 'data',
  'aportes.valor': 'numero',
  'aporte_parcelas.valor': 'numero',
  'termo_equipe.pessoas': 'numero',
  'termo_equipe.horas_semanais': 'numero',
  'metas.quantidade': 'numero',
  // Requisições (entrega 6)
  'tipos.prazo_aprovacao': 'numero',
  'tipos.prazo_atendimento': 'numero',
  'requisicoes.detalhes': 'json',
  'requisicoes.enviada_em': 'instante',
  'requisicoes.decidida_em': 'instante',
  'requisicoes.recebida_em': 'instante',
  'requisicoes.concluida_em': 'instante',
  'requisicoes.valor_estimado': 'numero',
  'requisicoes.valor_gasto': 'numero',
  'centros.percentual': 'numero',
  'itens.ordem': 'numero',
  'itens.quantidade': 'numero',
  'itens.atendido': 'numero',
  'eventos.em': 'instante',
  'parametros.valor': 'numero',
  'anexos.tamanho': 'numero',
  'anexos.duracao': 'numero',
  'espacos.capacidade': 'numero',
  'espaco_indisponibilidades.inicio': 'data',
  'espaco_indisponibilidades.fim': 'data',
  'veiculos.capacidade': 'numero',
  'veiculo_manutencoes.data_prevista': 'data',
  'veiculo_manutencoes.feita_em': 'data',
  'veiculo_usos.km_saida': 'numero',
  'veiculo_usos.km_volta': 'numero',
  'veiculo_usos.registrado_em': 'instante',
  'resumos_enviados.dia': 'data',
  'resumos_enviados.pessoas': 'numero',
  // Comunicação (entrega 7)
  'calendario.inicio': 'data',
  'calendario.fim': 'data',
  'pedidos.data_desejada': 'data',
  'pedidos.urgente': 'booleano',
  'pedidos.imagem_confirmada_em': 'instante',
  'pedidos.enviado_em': 'instante',
  'pedidos.agendado_para': 'instante',
  'pedidos.destinatarios': 'json',
  'pedidos.publicado_em': 'instante',
  'pedidos.envio_automatico': 'booleano',
  'pedidos.publicacao_automatica': 'booleano',
  'publicacoes.prevista_para': 'instante',
  'publicacoes.tentativas': 'inteiro',
  'publicacoes.proxima_tentativa': 'instante',
  'publicacoes.midia_vence_em': 'instante',
  'publicacoes.alcance': 'numero',
  'publicacoes.curtidas': 'numero',
  'publicacoes.comentarios': 'numero',
  'publicacoes.salvamentos': 'numero',
  'publicacoes.metricas_em': 'instante',
  'envios.previsto_para': 'instante',
  // Projetos (entrega 8)
  'projetos.valor_estimado': 'numero',
  'projetos.inicio_previsto': 'data',
  'projetos.fim_previsto': 'data',
  'projetos.valor_aprovado': 'numero',
  'projetos.encerramento_iniciado_em': 'data',
  'projetos.data_evento': 'data',
  'projetos.meta_receita': 'numero',
  'portas.valor_considerado': 'numero',
  'portas.exige_alcada': 'booleano',
  'portas.aberta_em': 'instante',
  'pareceres.em': 'instante',
  'decisoes.em': 'instante',
  'projeto_documentos.numero': 'inteiro',
  'projeto_documentos.pronto': 'booleano',
  'marco_logico.ordem': 'inteiro',
  'marco_logico.meta': 'numero',
  'indicadores_medidos.data': 'data',
  'indicadores_medidos.valor': 'numero',
  'indicadores_medidos.base': 'inteiro',
  'projeto_equipe.inicio': 'data',
  'projeto_equipe.fim': 'data',
  'atividades.inicio_previsto': 'data',
  'atividades.fim_previsto': 'data',
  'atividades.inicio_real': 'data',
  'atividades.fim_real': 'data',
  'atividades.peso': 'numero',
  'projeto_orcamento.valor_planejado': 'numero',
  'projeto_orcamento.versao_termo': 'inteiro',
  'ligacoes_projeto.ligado_em': 'instante',
  'problemas.aberto_em': 'data',
  'problemas.resolvido_em': 'data',
  'pedidos_mudanca.variacao': 'numero',
  'pedidos_mudanca.limite': 'numero',
  'pedidos_mudanca.variacao_total': 'numero',
  'pedidos_mudanca.limite_total': 'numero',
  'pedidos_mudanca.dentro_tolerancia': 'booleano',
  'pedidos_mudanca.exige_alcada': 'booleano',
  'pedidos_mudanca.pedido_em': 'instante',
  'pedidos_mudanca.decidido_em': 'instante',
  'pedidos_mudanca.versao_termo_base': 'inteiro',
  'pedidos_mudanca.versao_termo_nova': 'inteiro',
  'relatorios.periodo_inicio': 'data',
  'relatorios.periodo_fim': 'data',
  'relatorios.planejado_pct': 'numero',
  'relatorios.realizado_pct': 'numero',
  'relatorios.orcamento_total': 'numero',
  'relatorios.gasto_realizado': 'numero',
  'relatorios.atividades_atrasadas': 'inteiro',
  'relatorios.problemas_abertos': 'inteiro',
  'relatorios.fora_tolerancia': 'booleano',
  'relatorios.enviado_em': 'instante',
  'licoes.registrado_em': 'instante',
  'encerramento.feito': 'booleano',
  'encerramento.data': 'data',
  // Orçamento (entrega 9)
  'funcionarios.carga_horaria': 'numero',
  'funcionarios.inicio': 'data',
  'funcionarios.desligamento': 'data',
  'funcionarios.mes_ferias': 'inteiro',
  'valores.vigencia': 'data',
  'valores.salario_atual': 'numero',
  'valores.adicional_salarial': 'numero',
  'valores.ajuda_custo': 'numero',
  'valores.bolsa_estagio': 'numero',
  'valores.insalubridade': 'numero',
  'valores.periculosidade': 'numero',
  'valores.gratificacao_funcao': 'numero',
  'valores.plano_saude': 'numero',
  'valores.bolsa_estudo': 'numero',
  'valores.locomocao': 'numero',
  'valores.alimentacao': 'numero',
  'valores.ferias': 'numero',
  'valores.abono': 'numero',
  'valores.indenizacoes': 'numero',
  'valores.reajuste': 'numero',
  'valores.hora_atividade': 'booleano',
  'lotacoes.percentual': 'numero',
  'lotacoes.vigencia': 'data',
  'calendario_pagamento.vigencia': 'data',
  'calendario_pagamento.mes': 'inteiro',
  'calendario_pagamento.ferias_coletivas': 'booleano',
  'calendario_pagamento.decimo_pct': 'numero',
  'calendario_pagamento.abono_pct': 'numero',
  'ferias_tiradas.inicio': 'data',
  'ferias_tiradas.dias': 'numero',
  'saldo_fgts.referencia': 'data',
  'saldo_fgts.valor': 'numero',
  'grupos_gasto.rh': 'booleano',
  'exercicios.ano': 'inteiro',
  'exercicios.aprovado_em': 'data',
  'despesas.ano': 'inteiro',
  'despesas.quantidade': 'numero',
  'despesas.ocorrencias': 'numero',
  'despesas.valor_unitario': 'numero',
  'despesas.m1': 'numero',
  'despesas.m2': 'numero',
  'despesas.m3': 'numero',
  'despesas.m4': 'numero',
  'despesas.m5': 'numero',
  'despesas.m6': 'numero',
  'despesas.m7': 'numero',
  'despesas.m8': 'numero',
  'despesas.m9': 'numero',
  'despesas.m10': 'numero',
  'despesas.m11': 'numero',
  'despesas.m12': 'numero',
  'lancamentos_rateio.ano': 'inteiro',
  'lancamentos_rateio.quantidade': 'numero',
  'lancamentos_rateio.ocorrencias': 'numero',
  'lancamentos_rateio.valor_unitario': 'numero',
  'lancamentos_rateio.m1': 'numero',
  'lancamentos_rateio.m2': 'numero',
  'lancamentos_rateio.m3': 'numero',
  'lancamentos_rateio.m4': 'numero',
  'lancamentos_rateio.m5': 'numero',
  'lancamentos_rateio.m6': 'numero',
  'lancamentos_rateio.m7': 'numero',
  'lancamentos_rateio.m8': 'numero',
  'lancamentos_rateio.m9': 'numero',
  'lancamentos_rateio.m10': 'numero',
  'lancamentos_rateio.m11': 'numero',
  'lancamentos_rateio.m12': 'numero',
  'receitas.ano': 'inteiro',
  'receitas.valor': 'numero',
  'receitas.m1': 'numero',
  'receitas.m2': 'numero',
  'receitas.m3': 'numero',
  'receitas.m4': 'numero',
  'receitas.m5': 'numero',
  'receitas.m6': 'numero',
  'receitas.m7': 'numero',
  'receitas.m8': 'numero',
  'receitas.m9': 'numero',
  'receitas.m10': 'numero',
  'receitas.m11': 'numero',
  'receitas.m12': 'numero',
  'fontes_folha.ano': 'inteiro',
  'centros_custo.atendidos': 'numero',
  'centros_custo.sessoes': 'numero',
  'centros_custo.area_m2': 'numero',
  'centros_custo.vagas': 'numero',
  'ajustes.ano': 'inteiro',
  'ajustes.mes': 'inteiro',
  'ajustes.valor': 'numero',
  'ajustes.decidido_em': 'data',
  'itens_importados.ano': 'inteiro',
  'saldos.saldo': 'numero',
  'ajustes_conciliacao.valor': 'numero',
  'historico.ano': 'inteiro',
  'historico.receita': 'numero',
  'historico.linha_origem': 'inteiro',
  'historico_anos.ano': 'inteiro',
  'historico_anos.despesa_total': 'numero',
  'historico_anos.folha': 'numero',
  'historico_anos.saldo_livre_inicial': 'numero',
  'historico_anos.receita_total_planilha': 'numero',
  'bases_rateio_valores.ano': 'inteiro',
  'bases_rateio_valores.valor': 'numero',
  'realizado.ano': 'inteiro',
  'realizado.valor': 'numero',
  'realizado.nao_recorrente': 'booleano',
  'cedidos.carga_horaria': 'numero',
  'cedidos.inicio': 'data',
  'cedidos.fim_previsto': 'data',
  'cedidos.encerramento': 'data',
  'valores_cedidos.vigencia': 'data',
  'valores_cedidos.valor_mensal': 'numero',
  'lotacao_cedidos.percentual': 'numero',
  'lotacao_cedidos.vigencia': 'data',
  'limites_sustentabilidade.valor': 'numero',
  'politica_reserva.meses_minimo': 'numero',
  'politica_reserva.livre_ok': 'numero',
  'politica_reserva.livre_atencao': 'numero',
  'politica_reserva.fim_ok': 'numero',
  'politica_reserva.exec_atencao': 'numero',
  'politica_reserva.folha_ok': 'numero',
  'politica_reserva.folha_atencao': 'numero',
  'politica_reserva.gasto_ok': 'numero',
  'politica_reserva.gasto_atencao': 'numero',
  'politica_reserva.reserva_ok': 'numero',
  'politica_reserva.reserva_atencao': 'numero',
  'usos_reserva.valor': 'numero',
  'plano_contas.exercicio': 'inteiro',
  'plano_contas.vigencia': 'data',
  // Avaliação, Educação e Saúde (entrega 10): as três planilhas repetem nomes de aba, por isso a chave leva o schema
  'avaliacoes.nascimento': 'data',
  'avaliacoes.data_avaliacao': 'data',
  'avaliacao_assistencia.instrumentos.versao_instrumento': 'inteiro',
  'avaliacao_assistencia.aplicacoes.instrumento_versao': 'inteiro',
  'avaliacao_assistencia.aplicacoes.data': 'data',
  'avaliacao_assistencia.respostas.item': 'inteiro',
  'avaliacao_saude.instrumentos.versao_instrumento': 'inteiro',
  'avaliacao_saude.aplicacoes.versao_instrumento': 'inteiro',
  'avaliacao_saude.aplicacoes.periodo_inicio': 'data',
  'avaliacao_saude.aplicacoes.periodo_fim': 'data',
  'avaliacao_saude.aplicacoes.data_ingresso': 'data',
  'avaliacao_saude.aplicacoes.data_assinatura': 'data',
  'avaliacao_saude.respostas.item': 'inteiro',
  'avaliacao_saude.respostas.valor': 'inteiro',
  'avaliacao_educacao.instrumentos.versao_instrumento': 'inteiro',
  'avaliacao_educacao.aplicacoes.instrumento_versao': 'inteiro',
  'avaliacao_educacao.aplicacoes.periodo_inicio': 'data',
  'avaliacao_educacao.aplicacoes.periodo_fim': 'data',
  'avaliacao_educacao.aplicacoes.data_ingresso': 'data',
  'avaliacao_educacao.aplicacoes.data_assinatura': 'data',
  'avaliacao_educacao.aplicacoes.ciente_em': 'data',
  'avaliacao_educacao.respostas.item': 'inteiro',
  'avaliacao_educacao.respostas.valor': 'inteiro',
};

interface Coluna {
  nome: string;
  tipo: Tipo;
}

interface TabelaBanco {
  aba: string;
  tabela: string;
  colunas: Coluna[];
  somenteInclusao: boolean;
  ordem: string;
}

function emSnake(aba: string): string {
  return aba.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
}

function descrever(def: DefinicaoTabela<z.ZodObject>): [string, TabelaBanco] {
  const somenteInclusao = def.modo === 'somente_inclusao';
  const nome = somenteInclusao ? 'eventos' : emSnake(def.aba);
  const colunas = cabecalhoDe(def).map((c) => ({ nome: c, tipo: TIPOS[`${def.planilha}.${nome}.${c}`] ?? TIPOS[`${nome}.${c}`] ?? TIPOS[c] ?? ('texto' as Tipo) }));
  return [`${def.planilha}/${def.aba}`, { aba: def.aba, tabela: `${def.planilha}.${nome}`, colunas, somenteInclusao, ordem: somenteInclusao ? 'id' : colunas.some((c) => c.nome === 'ordem') ? 'ordem_inclusao' : 'ordem' }];
}

type Catalogo = Map<string, TabelaBanco>;

/** Quais tabelas (abas declaradas) este armazenamento guarda no banco. */
function montarCatalogo(definicoes: readonly unknown[]): Catalogo {
  return new Map(definicoes.map((d) => descrever(d as DefinicaoTabela<z.ZodObject>)));
}

const CATALOGO = montarCatalogo(TABELAS_DO_NUCLEO);

/** Tabela do banco que guarda uma aba do Núcleo (para testes e conferências). */
export function tabelaDoBanco(planilha: string, aba: string): string | undefined {
  return CATALOGO.get(`${planilha}/${aba}`)?.tabela;
}

function achar(catalogo: Catalogo, planilha: string, aba: string): TabelaBanco {
  const t = catalogo.get(`${planilha}/${aba}`);
  if (!t) throw new ErroEstruturaAusente(`A tabela "${aba}" (${planilha}) não existe no banco.`);
  return t;
}

// Colunas de texto que aceitam vazio ("") sem virar nulo.
const MANTEM_VAZIO = new Set(['criado_por', 'atualizado_por']);

function paraBanco(c: Coluna, v: Celula | undefined): Valor {
  if (v === undefined || v === null || v === '') return MANTEM_VAZIO.has(c.nome) ? '' : null;
  switch (c.tipo) {
    case 'booleano':
      return typeof v === 'boolean' ? v : ['TRUE', 'VERDADEIRO', 'SIM', '1'].includes(String(v).trim().toUpperCase());
    case 'inteiro':
    case 'numero':
      return Number(v);
    case 'json': {
      const t = String(v);
      try {
        JSON.parse(t);
        return t;
      } catch {
        return JSON.stringify(t);
      }
    }
    default:
      return String(v);
  }
}

const CAST: Record<Tipo, string> = { texto: '', data: '::date', booleano: '', inteiro: '', numero: '', instante: '::timestamptz', json: '::jsonb' };

function selecao(c: Coluna): string {
  const q = `"${c.nome}"`;
  switch (c.tipo) {
    case 'data':
      return `to_char(${q}, 'YYYY-MM-DD') AS ${q}`;
    case 'instante':
      return `to_char(${q} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS ${q}`;
    case 'numero':
      return `${q}::float8 AS ${q}`;
    case 'json':
      return `${q}::text AS ${q}`;
    default:
      return q;
  }
}

function paraCelula(v: unknown, tipo: Tipo): Celula {
  if (v === null || v === undefined) return '';
  // O jsonb devolve com espaços; a camada de aplicação sempre gravou o JSON compacto.
  if (tipo === 'json' && typeof v === 'string') {
    try {
      return JSON.stringify(JSON.parse(v));
    } catch {
      return v;
    }
  }
  if (typeof v === 'bigint') return Number(v);
  return v as Celula;
}

export class ArmazenamentoNucleoBanco implements Armazenamento {
  private readonly catalogo: Catalogo;

  /** `definicoes`: as tabelas que este banco guarda (por padrão, as do Núcleo; o banco da rede passa as da rede). */
  constructor(
    private readonly banco: Banco,
    definicoes: readonly unknown[] = TABELAS_DO_NUCLEO,
  ) {
    this.catalogo = definicoes === TABELAS_DO_NUCLEO ? CATALOGO : montarCatalogo(definicoes);
  }

  async listarAbas(planilha: string): Promise<string[]> {
    return [...this.catalogo.entries()].filter(([k]) => k.startsWith(`${planilha}/`)).map(([, t]) => t.aba);
  }

  async lerAbas(planilha: string, abas: readonly string[]): Promise<Record<string, Linha[]>> {
    const resultado: Record<string, Linha[]> = {};
    const tabelas = abas.map((a) => achar(this.catalogo, planilha, a));
    const lidas = await Promise.all(
      tabelas.map((t) =>
        this.banco.consultar<Record<string, unknown>>(`SELECT ${t.colunas.map(selecao).join(', ')} FROM ${t.tabela} ORDER BY ${t.ordem}`),
      ),
    );
    tabelas.forEach((t, i) => {
      resultado[t.aba] = [t.colunas.map((c) => c.nome), ...lidas[i].map((r) => t.colunas.map((c) => paraCelula(r[c.nome], c.tipo)))];
    });
    return resultado;
  }

  async acrescentar(planilha: string, aba: string, linhas: Linha[]): Promise<void> {
    if (linhas.length === 0) return;
    const t = achar(this.catalogo, planilha, aba);
    await this.banco.transacao(async (tx) => {
      for (const linha of linhas) await this.incluir(tx, t, linha);
    });
  }

  private async incluir(tx: Consultas, t: TabelaBanco, linha: Linha): Promise<void> {
    const valores = t.colunas.map((c, i) => paraBanco(c, linha[i]));
    await tx.consultar(
      `INSERT INTO ${t.tabela} (${t.colunas.map((c) => `"${c.nome}"`).join(', ')}) VALUES (${t.colunas.map((c, i) => `$${i + 1}${CAST[c.tipo]}`).join(', ')})`,
      valores,
    );
  }

  /** Regrava o registro só se a versão no banco for a anterior à que está sendo gravada. */
  private async regravar(tx: Consultas, t: TabelaBanco, valores: Linha): Promise<void> {
    if (t.somenteInclusao) throw new ErroArmazenamento(`A tabela "${t.aba}" só aceita inclusão.`);
    const dados = new Map(t.colunas.map((c, i) => [c.nome, paraBanco(c, valores[i])]));
    const id = String(dados.get('id'));
    const versaoNova = Number(dados.get('versao'));
    const alteraveis = t.colunas.filter((c) => c.nome !== 'id');
    const sets = alteraveis.map((c, i) => `"${c.nome}" = $${i + 1}${CAST[c.tipo]}`);
    const r = await tx.consultar(
      `UPDATE ${t.tabela} SET ${sets.join(', ')} WHERE "id" = $${alteraveis.length + 1} AND "versao" = $${alteraveis.length + 2} RETURNING "id"`,
      [...alteraveis.map((c) => dados.get(c.nome) as Valor), id, versaoNova - 1],
    );
    if (r.length === 0) throw new ErroConflito(id);
  }

  async gravarLinha(planilha: string, aba: string, _numero: number, valores: Linha): Promise<void> {
    const t = achar(this.catalogo, planilha, aba);
    await this.banco.transacao((tx) => this.regravar(tx, t, valores));
  }

  async gravarLinhas(planilha: string, aba: string, linhas: readonly { numero: number; valores: Linha }[]): Promise<void> {
    if (linhas.length === 0) return;
    const t = achar(this.catalogo, planilha, aba);
    // Tudo ou nada: se um registro mudou, nenhum é gravado.
    await this.banco.transacao(async (tx) => {
      for (const l of linhas) await this.regravar(tx, t, l.valores);
    });
  }

  /** As tabelas são criadas pelas migrações, não por "Aplicar atualização". */
  async garantirAbas(): Promise<string[]> {
    return [];
  }
}

/**
 * Durante a migração (ADR-042), o Núcleo vai para o banco e os módulos ainda ficam nas planilhas:
 * cada pedido vai para quem guarda aquela planilha.
 */
export class ArmazenamentoHibrido implements Armazenamento {
  constructor(
    private readonly nucleo: Armazenamento,
    private readonly demais: Armazenamento,
    /** Planilhas que já moram no banco (o Núcleo e os módulos que já trocaram). */
    private readonly noBanco: readonly string[] = PLANILHAS_NO_BANCO,
  ) {}

  private de(planilha: string): Armazenamento {
    return this.noBanco.includes(planilha) ? this.nucleo : this.demais;
  }

  lerAbas(planilha: string, abas: readonly string[]) {
    return this.de(planilha).lerAbas(planilha, abas);
  }
  acrescentar(planilha: string, aba: string, linhas: Linha[]) {
    return this.de(planilha).acrescentar(planilha, aba, linhas);
  }
  gravarLinha(planilha: string, aba: string, numero: number, valores: Linha) {
    return this.de(planilha).gravarLinha(planilha, aba, numero, valores);
  }
  gravarLinhas(planilha: string, aba: string, linhas: readonly { numero: number; valores: Linha }[]) {
    return this.de(planilha).gravarLinhas(planilha, aba, linhas);
  }
  garantirAbas(planilha: string, abas: readonly { aba: string; cabecalho: readonly string[] }[]) {
    return this.de(planilha).garantirAbas(planilha, abas);
  }
  listarAbas(planilha: string) {
    return this.de(planilha).listarAbas(planilha);
  }
}
