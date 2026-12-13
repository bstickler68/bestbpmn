import { catalogLabel, findRole, formatAssignee, parseAssignee, type Assignee, type RoleDefinition } from '@bestbpmn/model';
import type { BestbpmnI18n } from './i18n';

export interface RoleOption {
  value: string;
  label: string;
}

/**
 * Auswahl für Rollen und Organisationseinheiten. Wert ist die Schreibweise `role(id)`, `unit(id)` bzw. `unit(id, unter)`.
 * Jede Einheit gibt es auch mit allen Untereinheiten; dieser Eintrag folgt direkt auf die Einheit.
 * Zuerst kommen die Einträge des Katalogs, dann Rollen und Einheiten, die im Modell schon vorkommen,
 * damit man sie beim nächsten Mal nicht neu tippen muss; beide Teile nach dem angezeigten Namen sortiert. Vorhandene Zuordnungen anderer Art
 * (z. B. `initiator()`) bleiben als eigene Einträge sichtbar.
 */
export function roleOptions(
  roles: RoleDefinition[],
  current: Assignee[],
  i18n: BestbpmnI18n,
  used: Assignee[] = [],
): RoleOption[] {
  const { t, language } = i18n;
  const options: RoleOption[] = sortByLabel(
    roles.map((role) => ({
      value: formatAssignee({ kind: role.kind, ref: role.id }),
      label: `${catalogLabel(role, language)} (${t(`lane.kind.${role.kind}`)})`,
    })),
    language,
  ).flatMap((option) => {
    const assignee = parseAssignee(option.value);
    const role = assignee?.kind === 'unit' ? findRole(roles, assignee) : undefined;
    return role
      ? [option, { value: formatAssignee({ kind: 'unit', ref: role.id, below: true }), label: `${catalogLabel(role, language)} (${t('lane.kind.unitBelow')})` }]
      : [option];
  });
  const extra: RoleOption[] = [];
  for (const assignee of [...used, ...current]) {
    const value = formatAssignee(assignee);
    if (findRole(roles, assignee) || options.some((o) => o.value === value) || extra.some((o) => o.value === value)) {
      continue;
    }
    extra.push({ value, label: assigneeLabel(assignee, roles, i18n) });
  }
  return [...options, ...sortByLabel(extra, language)];
}

/** Sortiert nach dem angezeigten Namen in der Sprache der Oberfläche (Umlaute, Groß/klein, Zahlen). */
export function sortByLabel<T extends { label: string }>(items: T[], language: string): T[] {
  const collator = new Intl.Collator(language, { sensitivity: 'base', numeric: true });
  return [...items].sort((a, b) => collator.compare(a.label, b.label));
}

/** Anzeige einer Zuordnung, die der Katalog nicht kennt: `Einkauf (Einheit)` oder die Schreibweise. */
function assigneeLabel(assignee: Assignee, roles: RoleDefinition[], i18n: BestbpmnI18n): string {
  const { t } = i18n;
  if (assignee.kind !== 'unit' && assignee.kind !== 'role' && assignee.kind !== 'partner') {
    return formatAssignee(assignee);
  }
  const kind = assignee.kind === 'unit' && assignee.below ? 'unitBelow' : assignee.kind;
  const label = `${assignee.ref} (${t(`lane.kind.${kind}`)})`;
  // Mit Katalog fällt auf, was dort fehlt; ohne Katalog ist Freitext der Normalfall.
  return roles.length ? t('panel.notInCatalog', { name: label }) : label;
}

/** Freitext: aus „Einkauf“ wird wahlweise die Organisationseinheit `unit(Einkauf)` oder die Rolle `role(Einkauf)`. */
export function customRoleOptions(i18n: BestbpmnI18n) {
  return (query: string): RoleOption[] => {
    const name = cleanName(query);
    if (!name) {
      return [];
    }
    return (['unit', 'role'] as const).map((kind) => ({
      value: formatAssignee({ kind, ref: name }),
      label: i18n.t(`picker.add.${kind}`, { name }),
    }));
  };
}

/** Klammern und Kommas trennen in der Schreibweise `unit(…)` die Teile und sind im Namen nicht erlaubt. */
export function cleanName(text: string): string {
  return text.replace(/[(),]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Texte des Suchfelds in der Sprache der Oberfläche. */
export function pickerTexts(i18n: BestbpmnI18n, kind: 'role' | 'status' = 'role') {
  const { t } = i18n;
  return {
    placeholder: t(kind === 'status' ? 'picker.statusPlaceholder' : 'picker.placeholder'),
    noResults: t('picker.noResults'),
    remove: (name: string) => t('picker.remove', { name }),
  };
}
