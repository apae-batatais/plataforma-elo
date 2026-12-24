/** Interface pública do módulo Comunicação (usada só pela composição e pelas rotas). */
export { manifesto } from './manifesto';
export { TABELAS_COMUNICACAO } from './dados/tabelas';
export { popularComunicacaoFicticia } from './dados/ficticios';
export { publicacoesDoServico, type PublicacoesDoServico } from './aplicacao/pedidos';
export { itensDaAgenda, publicacoesDaPessoa, buscar } from './aplicacao/pedidos';
export { indicadoresDaPlataforma as indicadoresComunicacaoDaPlataforma } from './aplicacao/indicadores-plataforma';
export { pedidosDoProjeto, type PedidoDoProjeto, type ProjetoParaPedido } from './aplicacao/pedidos';
