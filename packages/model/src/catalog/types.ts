import type { Language } from '../i18n/translations.js';
import { own } from '../util/dict.js';

/**
 * Ein Eintrag der Statustabelle. Der Katalog enthält ID, englischen Namen und Übersetzungen;
 * im Modell steht nur die ID. Symbol, Farbe und Kategorie braucht erst der Ablauf.
 */
export interface StatusDefinition {
  /** Technische ID, z. B. `in_review`. Steht im Modell in eckigen Klammern: `Prozess [in_review]`. */
  id: string;
  /** Name auf Englisch, der Standardsprache. */
  name: string;
  /** Übersetzte Namen je Sprache, z. B. `{ de: 'In Prüfung' }`. */
  translations?: Partial<Record<Language, string>>;
  /** Symbol für Boards und Listen, z. B. ein Emoji oder ein Icon-Name. */
  icon?: string;
  /** Farbe als CSS-Wert, z. B. `#2f80ed`. */
  color?: string;
  /** Art des Status wie die Statuskategorie in Jira: `todo`, `in_progress` oder `done`. */
  category?: 'todo' | 'in_progress' | 'done';
}

/**
 * Ein Eintrag aus der Organisation, den Modelle nennen dürfen. Im Modell steht nur die ID,
 * geschrieben als `role(id)`, `unit(id)` oder `partner(id)`.
 */
export interface RoleDefinition {
  id: string;
  /** Name auf Englisch, der Standardsprache. */
  name: string;
  /** `role`: Rolle, Funktion, Planstelle oder Geschäftsposition. `unit`: Organisationseinheit. `partner`: externer Partner. */
  kind: 'role' | 'unit' | 'partner';
  /** Bei Einheiten die übergeordnete Einheit, für die Anzeige als Baum. */
  parentId?: string | null;
  translations?: Partial<Record<Language, string>>;
  description?: string;
}

/** Die Zuordnung zu einem Eintrag der Organisation, z. B. `{ kind: 'role', ref: 'first_level' }`. */
export function roleAssignee(role: RoleDefinition): { kind: 'role' | 'unit' | 'partner'; ref: string } {
  return { kind: role.kind, ref: role.id };
}

/** Sucht den Eintrag zu einer Zuordnung `role(id)`, `unit(id)` oder `partner(id)`. */
export function findRole(
  roles: RoleDefinition[] | undefined,
  assignee: { kind: string; ref?: string } | undefined,
): RoleDefinition | undefined {
  return assignee && (assignee.kind === 'unit' || assignee.kind === 'role' || assignee.kind === 'partner')
    ? roles?.find((r) => r.kind === assignee.kind && r.id === assignee.ref)
    : undefined;
}

/**
 * Die Tabellen, die die Modellprüfung kennt. Jede ist freiwillig: Ohne Statustabelle ist jeder Status
 * erlaubt, ohne Rollen- und Gruppentabelle jede Rolle und Gruppe (Freitext). Beispiele liegen
 * unter `templates/catalog/`.
 */
export interface Catalog {
  states?: StatusDefinition[];
  roles?: RoleDefinition[];
  /**
   * Felder des Vorgangs, die `field(…)` lesen darf, z. B. `['coach', 'responsible_person']`.
   * Ohne Angabe werden Felder nicht geprüft.
   */
  fields?: string[];
  /**
   * Planwerte prüfen? Nur mit `true` gibt es Hinweise zu Aufwand, Dauer und Wahrscheinlichkeiten;
   * in bestbpmn folgt das dem Schalter „Planwerte“.
   */
  planningValues?: boolean;
}

/** Name eines Tabelleneintrags in einer Sprache; ohne Übersetzung der englische Name. */
export function catalogLabel(entry: { name: string; translations?: Partial<Record<string, string>> }, language: string): string {
  return own(entry.translations, language) || entry.name;
}

/** Sucht einen Status nach ID oder, als Komfort bei der Eingabe, nach seinem Namen in irgendeiner Sprache. */
export function findStatus(states: StatusDefinition[] | undefined, text: string | undefined): StatusDefinition | undefined {
  const wanted = text?.trim();
  if (!wanted || !states) {
    return undefined;
  }
  const lower = wanted.toLowerCase();
  return (
    states.find((s) => s.id === wanted) ??
    states.find((s) => [s.name, ...Object.values(s.translations ?? {})].some((n) => n?.toLowerCase() === lower))
  );
}
