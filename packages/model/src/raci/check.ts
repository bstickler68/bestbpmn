import type { ModdleElement, ModelIssue } from '../states/types.js';
import { findRole, type RoleDefinition } from '../catalog/types.js';
import { fieldsOf, FORBIDDEN_KINDS, formatAssignee, formatAssignees, nestedAssignees, parseAssignee, type Assignee } from './assignees.js';
import { readRaci, type Raci } from './read.js';

type El = ModdleElement & Record<string, any>;

/**
 * D aus einer Swimlane oder einem Pool:
 * - Ist eine Rolle oder Einheit ausgewählt, steht sie in `raci:assignee`, z. B. `unit(service_desk)`.
 * - Sonst gilt der Name als Rolle (`Autoren` → `role(Autoren)`) oder er steht selbst in der
 *   RACI-Schreibweise, z. B. `field(autor)`. Das hält Modelle aus anderen Werkzeugen lesbar.
 * - Ein Pool ohne Lanes wird wie eine Lane behandelt: Auch sein Name gilt als Rolle.
 *   Hat der Pool Lanes, gibt er sein D nur an innerste Lanes ohne Zuordnung weiter (siehe `laneMap`).
 */
export function laneAssignee(lane: El): Assignee | undefined {
  const explicit = (lane.assignee as string | undefined)?.trim();
  if (explicit) {
    return parseAssignee(explicit);
  }
  const name = (lane.name as string | undefined)?.trim();
  if (!name) {
    return undefined;
  }
  return parseAssignee(name) ?? { kind: 'role', ref: name };
}

/** Der Pool (`bpmn:Participant`), der einen Prozess darstellt, falls es einen gibt. */
export function findParticipant(definitions: ModdleElement | undefined, process: ModdleElement): El | undefined {
  for (const root of ((definitions as El | undefined)?.rootElements ?? []) as El[]) {
    if (root.$type === 'bpmn:Collaboration') {
      const participant = ((root.participants ?? []) as El[]).find((p) => p.processRef === process);
      if (participant) {
        return participant;
      }
    }
  }
  return undefined;
}

/** Steht an der Lane oder am Pool eine Zuordnung in `raci:assignee`? */
function hasExplicitAssignee(lane: El): boolean {
  return !!(lane.assignee as string | undefined)?.trim();
}

/** Hat der Prozess Swimlanes? */
export function hasLanes(process: El): boolean {
  return ((process.laneSets ?? []) as El[]).some((set) => ((set.lanes ?? []) as El[]).length > 0);
}

/**
 * Ordnet jedem Element die Swimlane zu, aus der sein D kommt:
 * - Gibt es Lanes im Pool, gilt die innerste Lane der Aufgabe.
 * - Hat die innerste Lane keine Zuordnung in `raci:assignee` (gemischte Lanes), gibt der Pool seine
 *   Zuordnung weiter, falls er eine hat. Sonst gilt wie bisher der Name der Lane.
 * - Ein Pool ohne Lanes (der Pool ist dann selbst die einzige Lane) gibt seine Rolle weiter.
 */
export function laneMap(process: El, participant?: El): Map<El, El> {
  const result = new Map<El, El>();
  if (!hasLanes(process)) {
    if (participant && laneAssignee(participant)) {
      for (const node of (process.flowElements ?? []) as El[]) {
        result.set(node, participant);
      }
    }
    return result;
  }
  const visit = (laneSets: El[] | undefined) => {
    for (const laneSet of laneSets ?? []) {
      for (const lane of (laneSet.lanes ?? []) as El[]) {
        for (const node of (lane.flowNodeRef ?? []) as El[]) {
          result.set(node, lane);
        }
        // Innere Lanes kommen danach und überschreiben die äußere.
        visit(lane.childLaneSet ? [lane.childLaneSet] : undefined);
      }
    }
  };
  visit(process.laneSets);
  // Gemischte Lanes: Aufgaben in einer innersten Lane ohne Zuordnung bekommen das D am Pool.
  if (participant && hasExplicitAssignee(participant)) {
    for (const [node, lane] of result) {
      if (!hasExplicitAssignee(lane)) {
        result.set(node, participant);
      }
    }
  }
  return result;
}

/**
 * Jede Swimlane braucht eine Rolle oder Einheit aus der Tabelle (`raci:assignee`). Geprüft werden
 * die innersten Lanes, denn aus ihnen kommt D; eine Lane, die nur weitere Lanes enthält, braucht keine.
 * Ein Pool ohne Lanes ist selbst die Lane und wird genauso geprüft.
 * Hat der Pool eine Zuordnung, gilt sie für leere Lanes; dann warnt die Prüfung nur.
 */
export function checkLanes(process: El, participant?: El): ModelIssue[] {
  const issues: ModelIssue[] = [];
  if (!hasLanes(process)) {
    if (participant && !(participant.assignee as string | undefined)?.trim()) {
      issues.push({
        code: 'lane-without-role',
        severity: 'error',
        elementId: participant.id,
        params: { element: participant.name || participant.id || participant.$type },
      });
    }
    return issues;
  }
  const poolAssigned = !!(participant && (participant.assignee as string | undefined)?.trim());
  const visit = (laneSets: El[] | undefined) => {
    for (const laneSet of laneSets ?? []) {
      for (const lane of (laneSet.lanes ?? []) as El[]) {
        const children = (lane.childLaneSet?.lanes ?? []) as El[];
        if (children.length) {
          visit([lane.childLaneSet]);
        } else if (!(lane.assignee as string | undefined)?.trim()) {
          // Hat der Pool eine Zuordnung, gilt sie für die leere Lane; dann nur ein Hinweis.
          issues.push(
            poolAssigned
              ? {
                  code: 'lane-uses-pool-role',
                  severity: 'warning',
                  elementId: lane.id,
                  params: { element: lane.name || lane.id || lane.$type, pool: participant!.name || participant!.id || 'Pool' },
                }
              : {
                  code: 'lane-without-role',
                  severity: 'error',
                  elementId: lane.id,
                  params: { element: lane.name || lane.id || lane.$type },
                },
          );
        }
      }
    }
  };
  visit(process.laneSets);
  return issues;
}

/** Multi-Instanz-Aufgabe (parallel oder sequenziell): Hier darf es mehrere D geben, je D eine eigene Bearbeitung. */
export function isMultiInstance(element: ModdleElement): boolean {
  return (element as El).loopCharacteristics?.$type === 'bpmn:MultiInstanceLoopCharacteristics';
}

/**
 * RACI eines Elements mit D aus der Swimlane. Liegt die Aktivität in einer Lane mit Zuordnung,
 * ist das ihr D; `notPerformerOf(…)` an der Aktivität bleibt als Einschränkung erhalten.
 * Multi-Instanz-Aufgaben haben das D aus der Lane immer an erster Stelle und dürfen weitere D haben.
 * `laneResponsible` ist das D aus der Lane, damit die Anzeige nur dieses hervorhebt.
 */
export function resolveRaci(
  element: El,
  lanes: Map<El, El>,
): Raci & { responsibleFromLane: boolean; laneResponsible?: Assignee } {
  const raci = readRaci(element);
  const lane = lanes.get(element);
  const fromLane = lane ? laneAssignee(lane) : undefined;
  if (!fromLane) {
    return { ...raci, responsibleFromLane: false };
  }
  const restrictions = raci.responsible.filter((a) => a.kind === 'notPerformerOf');
  const others = isMultiInstance(element)
    ? raci.responsible.filter((a) => a.kind !== 'notPerformerOf' && formatAssignee(a) !== formatAssignee(fromLane))
    : [];
  return { ...raci, responsible: [fromLane, ...others, ...restrictions], responsibleFromLane: true, laneResponsible: fromLane };
}

/**
 * Prüfregeln für RACI/DEMI:
 * - Jede Benutzeraufgabe hat genau ein D, an der Aufgabe oder über ihre Swimlane.
 *   Multi-Instanz-Aufgaben dürfen mehrere D haben. `notPerformerOf(…)` schränkt nur ein und zählt nicht mit.
 * - Multi-Instanz-Aufgaben (nicht Teilprozesse) brauchen mindestens zwei D. Fehlt D ganz, meldet das bei
 *   Benutzeraufgaben schon `raci-missing-responsible`.
 * - Höchstens ein E je Aktivität. M und I dürfen mehrfach vorkommen.
 * - `user(…)`, `group(…)` und `orgRole(…)` sind Fehler (`raci-forbidden-assignee`), auch in Lanes.
 * - Mit der Organisation: unbekannte `role(…)` und `unit(…)` sind eine Warnung, auch in `firstOf(…)`.
 * - Mit den Feldern des Vorgangs (`fields` im Katalog): unbekannte `field(…)` sind eine Warnung (`raci-unknown-field`).
 */
export function checkRaci(elements: El[], lanes: Map<El, El>, roles?: RoleDefinition[], fields?: string[]): ModelIssue[] {
  const issues: ModelIssue[] = [];
  for (const el of elements) {
    if (!el.$instanceOf?.('bpmn:Activity')) {
      continue;
    }
    const raci = resolveRaci(el, lanes);
    const element = el.name || el.id || el.$type;
    const responsible = raci.responsible.filter((a) => a.kind !== 'notPerformerOf');

    if (el.$type === 'bpmn:UserTask') {
      if (responsible.length === 0) {
        issues.push({ code: 'raci-missing-responsible', severity: 'error', elementId: el.id, params: { element } });
      } else if (responsible.length > 1 && !isMultiInstance(el)) {
        issues.push({
          code: 'raci-multiple-responsible',
          severity: 'error',
          elementId: el.id,
          params: { element, assignees: formatAssignees(responsible) },
        });
      }
    }
    if (
      isMultiInstance(el) &&
      !el.$instanceOf?.('bpmn:SubProcess') &&
      responsible.length < 2 &&
      !(responsible.length === 0 && el.$type === 'bpmn:UserTask')
    ) {
      issues.push({
        code: 'multi-instance-single-responsible',
        severity: 'error',
        elementId: el.id,
        params: { element, assignees: formatAssignees(responsible) },
      });
    }
    if (raci.accountable.length > 1) {
      issues.push({
        code: 'raci-multiple-accountable',
        severity: 'error',
        elementId: el.id,
        params: { element, assignees: formatAssignees(raci.accountable) },
      });
    }
    const all = [...raci.responsible, ...raci.accountable, ...raci.consulted, ...raci.informed].flatMap(nestedAssignees);
    // Aus einer Lane kommt dasselbe D bei jeder Aufgabe; gemeldet wird es dort einmal an der Lane.
    const own = raci.responsibleFromLane ? all.filter((a) => a !== raci.laneResponsible) : all;
    for (const assignee of new Map(own.filter((a) => FORBIDDEN_KINDS.includes(a.kind)).map((a) => [formatAssignee(a), a])).values()) {
      issues.push({ code: 'raci-forbidden-assignee', severity: 'error', elementId: el.id, params: { element, assignee: formatAssignee(assignee) } });
    }
    if (roles) {
      const unknown = all.filter((a) => (a.kind === 'unit' || a.kind === 'role' || a.kind === 'partner') && !findRole(roles, a));
      for (const assignee of new Map(unknown.map((a) => [formatAssignee(a), a])).values()) {
        issues.push({
          code: 'raci-unknown-assignee',
          severity: 'warning',
          elementId: el.id,
          params: { element, assignee: formatAssignee(assignee) },
        });
      }
    }
    if (fields) {
      const all = [...raci.responsible, ...raci.accountable, ...raci.consulted, ...raci.informed];
      for (const field of new Set(all.flatMap(fieldsOf))) {
        if (!fields.includes(field)) {
          issues.push({ code: 'raci-unknown-field', severity: 'warning', elementId: el.id, params: { element, field } });
        }
      }
    }
  }
  return issues;
}

/** Lanes und Pools mit `user(…)`, `group(…)` oder `orgRole(…)` als Zuordnung. */
export function checkForbiddenLaneAssignees(process: El, participant?: El): ModelIssue[] {
  const issues: ModelIssue[] = [];
  const check = (lane: El) => {
    const assignee = laneAssignee(lane);
    for (const a of assignee ? nestedAssignees(assignee) : []) {
      if (FORBIDDEN_KINDS.includes(a.kind)) {
        issues.push({
          code: 'raci-forbidden-assignee',
          severity: 'error',
          elementId: lane.id,
          params: { element: lane.name || lane.id || lane.$type, assignee: formatAssignee(a) },
        });
      }
    }
  };
  if (participant) check(participant);
  const visit = (laneSets: El[] | undefined) => {
    for (const laneSet of laneSets ?? []) {
      for (const lane of (laneSet.lanes ?? []) as El[]) {
        check(lane);
        visit(lane.childLaneSet ? [lane.childLaneSet] : undefined);
      }
    }
  };
  visit(process.laneSets);
  return issues;
}
