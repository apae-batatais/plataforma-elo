/**
 * Imagem do carrossel da divulgação do Talentos (ADR-051): a única rota do Elo que entrega arquivo sem sessão.
 * Só entrega linha ativa de `divulgacao_imagens`, com tipo de imagem conferido; o resto responde "não encontrada".
 */
import { lerImagemPublica } from '@/modulos/talentos/aplicacao/divulgacao';
import { ErroArquivo } from '@/nucleo/armazenamento/arquivos';
import { aplicacaoDoTalentos } from '@/plataforma/talentos';

const NAO_ENCONTRADA = () => new Response('Imagem não encontrada.', { status: 404 });

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const app = await aplicacaoDoTalentos();
  if (!app) return NAO_ENCONTRADA();
  try {
    const imagem = await lerImagemPublica(app.planilhas, app.arquivos, id);
    if (!imagem) return NAO_ENCONTRADA();
    return new Response(imagem.dados as BodyInit, {
      headers: {
        'Content-Type': imagem.tipo,
        'Content-Length': String(imagem.dados.length),
        // Curto, para a retirada valer logo (ADR-051).
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (erro) {
    if (erro instanceof ErroArquivo) {
      // O texto do Google (com o código do arquivo) fica só no registro do servidor.
      console.error('Falha ao ler imagem da divulgação:', erro.message);
      return new Response('Não foi possível abrir a imagem agora.', { status: 502 });
    }
    throw erro;
  }
}
