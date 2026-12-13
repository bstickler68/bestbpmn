import type { ModdleElement, ModelIssue } from '../states/types.js';

type El = ModdleElement & Record<string, any>;

/**
 * Kanal eines Startereignisses: `bestadd:channel` sagt, wie ein Record startet: intern (Vorgabe), im Portal,
 * über die Partnerschnittstelle, als anonyme Meldung ohne Konto, per Mail oder Telefon. Portal, Partnerschnittstelle und
 * anonyme Meldung starten über eine Nachricht.
 */
export const START_CHANNELS = ['internal', 'portal', 'partner_api', 'anonymous', 'mail', 'phone'] as const;
export type StartChannel = (typeof START_CHANNELS)[number];

/** Kanäle, die ein Nachrichtenstartereignis brauchen. */
const MESSAGE_CHANNELS: readonly string[] = ['portal', 'partner_api', 'anonymous'];

/** Wert von `bestadd:channel` am Startereignis; leer heißt intern. */
export function readChannel(element: ModdleElement): string | undefined {
  const value = (element as El).channel;
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

const isMessageStart = (el: El) => ((el.eventDefinitions ?? []) as El[]).some((d) => d.$type === 'bpmn:MessageEventDefinition');

/** Prüft die Kanäle der Startereignisse eines Prozesses. */
export function checkStartChannels(elements: ModdleElement[]): ModelIssue[] {
  const issues: ModelIssue[] = [];
  const seen = new Map<string, string>();
  for (const el of elements as El[]) {
    const channel = readChannel(el);
    if (!channel) continue;
    const element = el.name || el.id || el.$type;
    if (el.$type !== 'bpmn:StartEvent') {
      issues.push({ code: 'start-channel-not-start', severity: 'error', elementId: el.id, params: { element } });
      continue;
    }
    if (!(START_CHANNELS as readonly string[]).includes(channel)) {
      issues.push({ code: 'start-channel-unknown', severity: 'error', elementId: el.id, params: { element, channel } });
      continue;
    }
    if (MESSAGE_CHANNELS.includes(channel) && !isMessageStart(el)) {
      issues.push({ code: 'start-channel-without-message', severity: 'error', elementId: el.id, params: { element, channel } });
    }
    if (channel !== 'internal') {
      const other = seen.get(channel);
      if (other) issues.push({ code: 'start-channel-duplicate', severity: 'error', elementId: el.id, params: { element, other, channel } });
      else seen.set(channel, element);
    }
  }
  return issues;
}
