import type { UnitId } from "./types";
import { UNITS } from "./data";

/**
 * Hierarquia de navegacao: assunto x unidade.
 *
 * Os dois eixos sao independentes e persistentes. Trocar de unidade mantem o
 * assunto; trocar de assunto mantem a unidade. A URL carrega os dois, entao
 * qualquer tela e compartilhavel por link.
 *
 *   /receita            -> Receita, grupo consolidado
 *   /receita/distrito   -> Receita, recortada no Distrito
 *
 * A Visao CEO e o unico assunto cuja raiz e "/" — o recorte por unidade dela
 * mora em /unidade/[id], que ja traz os indicadores proprios de cada negocio.
 */

export interface Hub {
  /** segmento raiz do assunto */
  id: string;
  href: string;
  label: string;
  short: string;
  /** monta o caminho do recorte por unidade; null quando o assunto e so do grupo */
  unitHref: ((u: UnitId) => string) | null;
}

export const HUBS: Hub[] = [
  { id: "visao", href: "/", label: "Visão CEO", short: "CEO", unitHref: (u) => `/unidade/${u}` },
  { id: "receita", href: "/receita", label: "Receita & Rentabilidade", short: "Receita", unitHref: (u) => `/receita/${u}` },
  { id: "clientes", href: "/clientes", label: "Clientes & Concentração", short: "Clientes", unitHref: (u) => `/clientes/${u}` },
  { id: "renovacoes", href: "/renovacoes", label: "Renovações & Churn", short: "Renovações", unitHref: (u) => `/renovacoes/${u}` },
  { id: "caixa", href: "/caixa", label: "Caixa & Inadimplência", short: "Caixa", unitHref: (u) => `/caixa/${u}` },
  { id: "oraculo", href: "/oraculo", label: "Oráculo", short: "Oráculo", unitHref: (u) => `/oraculo/${u}` },
  { id: "metodologia", href: "/metodologia", label: "Metodologia & Governança", short: "Metodologia", unitHref: null },
];

const UNIT_IDS = new Set(UNITS.map((u) => u.id));

export function isUnitId(v: string | undefined): v is UnitId {
  return !!v && UNIT_IDS.has(v as UnitId);
}

/** Qual assunto a rota atual representa. */
export function hubFromPath(path: string): Hub {
  const seg = path.split("/").filter(Boolean);
  if (seg.length === 0) return HUBS[0];
  // /unidade/[id] e o recorte da Visao CEO
  if (seg[0] === "unidade") return HUBS[0];
  return HUBS.find((h) => h.id === seg[0]) ?? HUBS[0];
}

/** Qual unidade a rota atual recorta — null quando e o grupo consolidado. */
export function unitFromPath(path: string): UnitId | null {
  const seg = path.split("/").filter(Boolean);
  if (seg[0] === "unidade") return isUnitId(seg[1]) ? seg[1] : null;
  return isUnitId(seg[1]) ? seg[1] : null;
}

/** Caminho de um assunto preservando a unidade selecionada. */
export function hrefFor(hub: Hub, unit: UnitId | null): string {
  if (!unit || !hub.unitHref) return hub.href;
  return hub.unitHref(unit);
}
