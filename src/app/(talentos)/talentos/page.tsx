import { redirect } from 'next/navigation';
import { candidatoLogado, aplicacaoDoTalentos } from '@/plataforma/talentos';
import { Indisponivel } from './indisponivel';

export default async function Talentos() {
  if (!(await aplicacaoDoTalentos())) return <Indisponivel />;
  redirect((await candidatoLogado()) ? '/talentos/curriculo' : '/talentos/entrar');
}
