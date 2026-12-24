import type { Autorizador } from '@/nucleo/acesso/autorizador';
import type { AppNoMenu } from '@/nucleo/modulos/registro';
import { agruparPorFamilia } from '@/plataforma/familias';
import { iconeDoApp } from '@/plataforma/icones-dos-apps';
import { ICONES, IconeAreas, IconeChave, IconePessoas, IconeServicos } from '@/ui/icones';
import { CartaoApp } from './cartao-app';

export function SecaoSeusApps({ apps, a, vencidas }: { apps: AppNoMenu[]; a: Autorizador; vencidas: ReadonlySet<string> }) {
  return (
    <section aria-labelledby="t-apps">
      <h2 id="t-apps" className="text-lg font-bold">
        Seus apps
      </h2>
      <ul className="mt-3 grid gap-4 md:grid-cols-2">
        {a.temPermissaoAlgumEscopo('core.pessoas.ler') && (
          <CartaoApp href="/nucleo/pessoas" icone={<IconePessoas tamanho={24} />} nome="Pessoas" descricao="Cadastro único: atendidos, familiares e equipe que você pode ver." />
        )}
        {agruparPorFamilia(apps).map((g) => {
          if (g.tipo === 'familia') {
            const Icone = ICONES[g.familia.icone];
            const primeiro = g.apps[0];
            return (
              <CartaoApp
                key={g.id}
                neutro
                href={primeiro.itens[0]?.href ?? primeiro.rota}
                icone={<Icone tamanho={24} />}
                nome={g.familia.nome}
                descricao={g.familia.descricao}
                atalhos={g.apps.map((x) => ({ rotulo: x.nome, href: x.itens[0]?.href ?? x.rota, vencida: vencidas.has(x.id) }))}
                vencida={g.apps.some((x) => vencidas.has(x.id))}
              />
            );
          }
          const x = g.app;
          const Icone = ICONES[iconeDoApp(x.id)];
          return <CartaoApp key={x.id} href={x.itens[0]?.href ?? x.rota} icone={<Icone tamanho={24} />} nome={x.nome} descricao={x.descricao} atalhos={x.itens.slice(1, 4)} vencida={vencidas.has(x.id)} />;
        })}
      </ul>
    </section>
  );
}

/** Seção própria, com filete de separação; só aparece para quem tem alguma das permissões. */
export function SecaoAdministracao({ a }: { a: Autorizador }) {
  const acessos = a.temPermissao('core.acessos.ler');
  const areas = a.temPermissao('core.areas.ler');
  const servicos = a.temPermissao('core.servicos.ler');
  if (!acessos && !areas && !servicos) return null;
  return (
    <section aria-labelledby="t-admin" className="border-t border-borda pt-8">
      <h2 id="t-admin" className="text-lg font-bold">
        Administração da plataforma
      </h2>
      <ul className="mt-3 grid gap-4 md:grid-cols-2">
        {acessos && <CartaoApp href="/admin/acessos" icone={<IconeChave tamanho={24} />} nome="Acessos" descricao="Quem entra na plataforma e com qual perfil." />}
        {areas && <CartaoApp href="/admin/areas" icone={<IconeAreas tamanho={24} />} nome="Áreas" descricao="Áreas que agrupam os serviços (centros de custo)." />}
        {servicos && <CartaoApp href="/admin/servicos" icone={<IconeServicos tamanho={24} />} nome="Serviços" descricao="Serviços da instituição, por área e unidade." />}
      </ul>
    </section>
  );
}

export function RodapeEmConstrucao({ planejados }: { planejados: readonly { nome: string; fase: string; descricao: string }[] }) {
  if (planejados.length === 0) return null;
  return (
    <details className="text-sm text-texto-suave">
      <summary className="inline-flex min-h-11 cursor-pointer items-center">Em construção: {planejados.length} {planejados.length === 1 ? 'app' : 'apps'}</summary>
      <ul className="mt-2 grid gap-3 md:grid-cols-2">
        {planejados.map((x) => (
          <li key={x.nome} className="rounded-cartao border border-dashed border-borda-forte p-4">
            <p className="font-bold text-texto">
              {x.nome} <span className="ml-1 text-sm font-normal text-texto-suave">{x.fase}</span>
            </p>
            <p className="mt-0.5">{x.descricao}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}
