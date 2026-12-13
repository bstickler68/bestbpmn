import { h } from '@bpmn-io/properties-panel/preact';
import { isSelectEntryEdited, SelectEntry } from '@bpmn-io/properties-panel';
import { useService } from 'bpmn-js-properties-panel';
import { readDueDate, timerDefinition } from '@bestbpmn/model';
import type { BestbpmnConfig } from './attributes';
import { resolveI18n, type BestbpmnI18n } from './i18n';
import { is, type DiagramElement } from './util';

const LOW_PRIORITY = 550;

/**
 * Timer bis zur Fälligkeit: an Zwischen- und Randereignissen mit Timer wählt man, ob er zur eingetragenen Zeit
 * oder bis zum Fälligkeitsdatum des Records oder der Aktivität wartet. Geschrieben wird `bestadd:dueDate` am Timer.
 */
export default class DueTimerPropertiesProvider {
  static $inject = ['propertiesPanel', 'config.bestbpmn'];

  private i18n: BestbpmnI18n;

  constructor(propertiesPanel: any, config: BestbpmnConfig | undefined) {
    this.i18n = resolveI18n(config);
    propertiesPanel.registerProvider(LOW_PRIORITY, this);
  }

  getGroups(element: DiagramElement) {
    return (groups: any[]) => {
      const bo = element.businessObject;
      if (!(is(bo, 'bpmn:IntermediateCatchEvent') || is(bo, 'bpmn:BoundaryEvent')) || !timerDefinition(bo as any)) {
        return groups;
      }
      const i18n = this.i18n;
      const entries = [{ id: 'bestbpmn-due-timer-source', component: SourceEntry, i18n, isEdited: isSelectEntryEdited }];
      const timer = groups.findIndex((g) => g.id === 'timer');
      const general = groups.findIndex((g) => g.id === 'general');
      const index = timer >= 0 ? timer + 1 : general >= 0 ? general + 1 : groups.length;
      groups.splice(index, 0, { id: 'bestbpmn-due-timer', label: i18n.t('panel.dueTimer'), entries, shouldOpen: true });
      return groups;
    };
  }
}

/** Aktivitäten, die zur Laufzeit ein Subtask mit eigenem Fälligkeitsdatum werden. */
function hostsSubtask(element: DiagramElement): boolean {
  const host = element.businessObject.attachedToRef;
  return is(element.businessObject, 'bpmn:BoundaryEvent') && (is(host, 'bpmn:UserTask') || is(host, 'bpmn:CallActivity'));
}

function SourceEntry(props: { element: DiagramElement; id: string; i18n: BestbpmnI18n }) {
  const { element, id, i18n } = props;
  const modeling = useService('modeling');
  const current = readDueDate(element.businessObject as any) ?? '';
  const options = [
    { value: '', label: i18n.t('panel.dueTimerNone') },
    { value: 'record', label: i18n.t('panel.dueTimerRecord') },
    ...(hostsSubtask(element) || current === 'activity' ? [{ value: 'activity', label: i18n.t('panel.dueTimerActivity') }] : []),
  ];
  return h(SelectEntry, {
    element,
    id,
    label: i18n.t('panel.dueTimerSource'),
    description: i18n.t('panel.dueTimerHint'),
    getValue: () => current,
    setValue: (value: string) => {
      const timer = timerDefinition(element.businessObject as any);
      if (timer) modeling.updateModdleProperties(element, timer, { dueDate: value || undefined });
    },
    getOptions: () => options,
  });
}
