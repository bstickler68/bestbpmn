import type { ModdleElement, ModelIssue } from '../states/types.js';

type El = ModdleElement & Record<string, any>;

/**
 * Timer bis zur Fälligkeit: `bestadd:dueDate` am Timer wartet bis zum Fälligkeitsdatum des Records
 * (`record`) oder der Aktivität, an deren Rand er hängt (`activity`). Ändert jemand das Datum, verschiebt sich der
 * wartende Timer mit; ohne Datum wartet er nicht.
 */
export const DUE_DATE_SOURCES = ['record', 'activity'] as const;
export type DueDateSource = (typeof DUE_DATE_SOURCES)[number];

/** Aktivitäten, die zur Laufzeit ein Subtask mit eigenem Fälligkeitsdatum werden. */
const SUBTASK_ACTIVITIES = ['bpmn:UserTask', 'bpmn:CallActivity'];

/** Timerdefinition eines Ereignisses, falls es eine hat. */
export function timerDefinition(element: ModdleElement): El | undefined {
  return (((element as El).eventDefinitions ?? []) as El[]).find((d) => d.$type === 'bpmn:TimerEventDefinition');
}

/** Wert von `bestadd:dueDate` am Timer des Ereignisses; leer, wenn der Timer eine feste Zeit hat. */
export function readDueDate(element: ModdleElement): string | undefined {
  const value = timerDefinition(element)?.dueDate;
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * Prüft Timer bis zur Fälligkeit: nur an Zwischen- und Randereignissen, „Aktivität“ nur am Rand einer Benutzeraufgabe
 * oder Aufrufaktivität ohne Multi-Instanz. Dass ohne Datum nicht gewartet wird, ist ein Hinweis.
 */
export function checkDueTimers(elements: ModdleElement[]): ModelIssue[] {
  const issues: ModelIssue[] = [];
  for (const el of elements as El[]) {
    const source = readDueDate(el);
    if (!source) continue;
    const element = el.name || el.id || el.$type;
    const push = (code: ModelIssue['code'], severity: ModelIssue['severity'] = 'error') => issues.push({ code, severity, elementId: el.id, params: { element } });
    if (!(DUE_DATE_SOURCES as readonly string[]).includes(source)) {
      issues.push({ code: 'due-timer-unknown-source', severity: 'error', elementId: el.id, params: { element, source } });
      continue;
    }
    if (el.$type === 'bpmn:StartEvent') {
      push('due-timer-at-start');
      continue;
    }
    if (source === 'activity') {
      const host = el.$type === 'bpmn:BoundaryEvent' ? (el.attachedToRef as El | undefined) : undefined;
      if (!host || !SUBTASK_ACTIVITIES.includes(host.$type)) {
        push('due-timer-activity-not-boundary');
        continue;
      }
      if (host.loopCharacteristics) push('due-timer-multi-instance');
    }
    const timer = timerDefinition(el)!;
    if (timer.timeDate || timer.timeDuration || timer.timeCycle) push('due-timer-with-value', 'warning');
    issues.push({ code: 'due-timer-without-date', severity: 'warning', elementId: el.id, params: { element, source } });
  }
  return issues;
}
