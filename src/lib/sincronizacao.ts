// Regras puras da cópia na nuvem: o que mesclar ao baixar e o que enviar. Sem rede aqui.
import {
  trocasDe,
  type Ciclo,
  type Dados,
  type Extra,
  type MapaNuvem,
  type Perfil,
  type PermutaNuvem,
} from "./regras";

export type ExtraRemoto = Extra;

export interface CadastroNuvem {
  perfil: Perfil;
  ciclo: Ciclo;
}

export function assinaturaExtra(e: Omit<Extra, "id">): string {
  return [e.data, e.local, e.tipo, e.horas, e.classificacao].join("|");
}

export function assinaturaCadastro(perfil: Perfil, ciclo: Ciclo): string {
  return [perfil.nomeGuerra, perfil.ala, perfil.inicioOrdinario, perfil.meta, ciclo].join("|");
}

/** Login do Supabase exige e-mail: cada matrícula vira um endereço fixo, que nunca recebe mensagem. */
export function emailDaMatricula(matricula: string): string {
  const base = matricula.toLowerCase().replace(/[^a-z0-9._-]/g, "");
  return `${base}@cbmpb-extras.local`;
}

/**
 * Junta os extras do aparelho com os da nuvem.
 * - O que só existe na nuvem entra no aparelho.
 * - O que foi apagado em outro aparelho sai daqui, a não ser que tenha sido editado aqui.
 * - Edição feita aqui e ainda não enviada vence a versão da nuvem.
 */
export function mesclarExtras(
  locais: Extra[],
  mapa: MapaNuvem,
  remotos: ExtraRemoto[],
): { extras: Extra[]; mapa: MapaNuvem } {
  const porId = new Map(remotos.map((r) => [r.id, r]));
  const vistos = new Set<string>();
  const extras: Extra[] = [];
  const novoMapa: MapaNuvem = {};
  const idsLocais = new Set(locais.map((e) => e.id));

  for (const local of locais) {
    const registro = mapa[local.id];
    if (!registro) {
      extras.push(local);
      continue;
    }
    const remoto = porId.get(registro.id);
    const editadoAqui = assinaturaExtra(local) !== registro.assinatura;
    if (!remoto) {
      if (editadoAqui) extras.push(local);
      continue;
    }
    vistos.add(remoto.id);
    if (editadoAqui) {
      extras.push(local);
      novoMapa[local.id] = registro;
    } else {
      extras.push({ ...remoto, id: local.id });
      novoMapa[local.id] = { id: remoto.id, assinatura: assinaturaExtra(remoto) };
    }
  }
  // Apagados aqui e ainda não apagados na nuvem: continuam no mapa para o envio apagar.
  for (const [idLocal, registro] of Object.entries(mapa)) {
    if (idsLocais.has(idLocal) || !porId.has(registro.id)) continue;
    vistos.add(registro.id);
    novoMapa[idLocal] = registro;
  }
  for (const remoto of remotos) {
    if (vistos.has(remoto.id)) continue;
    const idLocal = `nuvem-${remoto.id}`;
    extras.push({ ...remoto, id: idLocal });
    novoMapa[idLocal] = { id: remoto.id, assinatura: assinaturaExtra(remoto) };
  }
  return { extras, mapa: novoMapa };
}

export interface PlanoEnvio {
  inserir: Extra[];
  alterar: { extra: Extra; id: string }[];
  apagar: { idLocal: string; id: string }[];
}

/** O que falta mandar para a nuvem. */
export function planoDeEnvio(extras: Extra[], mapa: MapaNuvem): PlanoEnvio {
  const plano: PlanoEnvio = { inserir: [], alterar: [], apagar: [] };
  const idsLocais = new Set(extras.map((e) => e.id));
  for (const extra of extras) {
    const registro = mapa[extra.id];
    if (!registro) plano.inserir.push(extra);
    else if (registro.assinatura !== assinaturaExtra(extra)) {
      plano.alterar.push({ extra, id: registro.id });
    }
  }
  for (const [idLocal, registro] of Object.entries(mapa)) {
    if (!idsLocais.has(idLocal)) plano.apagar.push({ idLocal, id: registro.id });
  }
  return plano;
}

export function planoVazio(p: PlanoEnvio): boolean {
  return p.inserir.length + p.alterar.length + p.apagar.length === 0;
}

export interface ResultadoEnvio {
  definir: MapaNuvem;
  remover: string[];
}

export function aplicarEnvio(mapa: MapaNuvem, r: ResultadoEnvio): MapaNuvem {
  const novo: MapaNuvem = { ...mapa, ...r.definir };
  for (const id of r.remover) delete novo[id];
  return novo;
}

/** Aplica no aparelho o que veio da nuvem: cadastro, extras e o efeito das permutas aceitas. */
export function aplicarNuvem(
  dados: Dados,
  nuvem: { cadastro: CadastroNuvem | null; extras: ExtraRemoto[]; permutas: PermutaNuvem[] },
): Dados {
  const { extras, mapa } = mesclarExtras(dados.extras, dados.nuvem, nuvem.extras);
  const matricula = dados.perfil.matricula;
  return {
    ...dados,
    perfil: nuvem.cadastro ? { ...nuvem.cadastro.perfil, matricula } : dados.perfil,
    config: nuvem.cadastro ? { ...dados.config, ciclo: nuvem.cadastro.ciclo } : dados.config,
    extras,
    nuvem: mapa,
    trocas: trocasDe(matricula, nuvem.permutas),
  };
}
