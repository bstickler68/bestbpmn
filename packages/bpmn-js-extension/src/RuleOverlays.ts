import type { BestbpmnConfig } from './attributes';
import { resolveI18n, type BestbpmnI18n } from './i18n';
import { RULE_KINDS } from '@bestbpmn/model';
import { findRules, processOutputStatus, ruleKindsOf } from './rules';
import type { DiagramElement } from './util';

const OVERLAY_TYPE = 'bestbpmn-rules';

/**
 * Zeigt an Aktivitäten mit Regel-Kennzeichen ein kleines Symbol „§ n“ mit der Anzahl.
 * Der Tooltip nennt die Kennzeichen und die Beschreibung, auch die an den Ausgaben je Ergebnis.
 * Gespeichert wird dabei nichts.
 */
export default class RuleOverlays {
  static $inject = ['eventBus', 'overlays', 'elementRegistry', 'config.bestbpmn'];

  private i18n: BestbpmnI18n;

  constructor(
    eventBus: any,
    private overlays: any,
    private elementRegistry: any,
    config: BestbpmnConfig | undefined,
  ) {
    this.i18n = resolveI18n(config);
    eventBus.on(['import.done', 'commandStack.changed'], () => {
      this.update();
    });
  }

  private update() {
    this.overlays.remove({ type: OVERLAY_TYPE });
    for (const element of this.elementRegistry.getAll() as DiagramElement[]) {
      if (element.labelTarget) {
        continue;
      }
      const bo = element.businessObject;
      if (processOutputStatus(bo) !== undefined) {
        continue;
      }
      const own = ruleKindsOf(bo);
      const outputs = ((bo?.dataOutputAssociations ?? []) as any[]).filter((a) => processOutputStatus(a) !== undefined && ruleKindsOf(a).length);
      const kinds = RULE_KINDS.filter((k) => own.includes(k) || outputs.some((a) => ruleKindsOf(a).includes(k)));
      if (kinds.length) {
        const description = findRules(bo)?.description;
        const names = own.map((k) => this.i18n.t(`ruleKind.${k}`)).join(', ');
        const lines = [names, description].filter(Boolean) as string[];
        // Kennzeichen an den Ausgaben gelten nur für das jeweilige Ergebnis.
        for (const a of outputs) {
          const label = a.resultLabel || a.targetRef?.name || a.id;
          const text = findRules(a)?.description;
          lines.push(`${this.i18n.t('panel.rulesAtResult', { result: label })}: ${ruleKindsOf(a).map((k) => this.i18n.t(`ruleKind.${k}`)).join(', ')}${text ? ` – ${text}` : ''}`);
        }
        const node = document.createElement('div');
        node.className = 'bestbpmn-rules';
        node.title = lines.join('\n');
        node.textContent = `§ ${kinds.length}`;
        this.overlays.add(element.id, OVERLAY_TYPE, { position: { top: -10, left: 12 }, html: node });
      }
    }
  }
}
