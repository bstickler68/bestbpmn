import { h } from '@bpmn-io/properties-panel/preact';
import { isSelectEntryEdited, SelectEntry } from '@bpmn-io/properties-panel';
import { useService } from 'bpmn-js-properties-panel';
import { readChannel } from '@bestbpmn/model';
import type { BestbpmnConfig } from './attributes';
import { resolveI18n, type BestbpmnI18n } from './i18n';
import { is, type DiagramElement } from './util';

const LOW_PRIORITY = 550;

const CHANNELS = [
  { value: 'portal', key: 'panel.startChannelPortal' },
  { value: 'partner_api', key: 'panel.startChannelPartnerApi' },
  { value: 'anonymous', key: 'panel.startChannelAnonymous' },
  { value: 'mail', key: 'panel.startChannelMail' },
  { value: 'phone', key: 'panel.startChannelPhone' },
];

/**
 * Startkanal: an Startereignissen wählt man, wie ein Record entsteht. Geschrieben wird `bestadd:channel`
 * am Startereignis; leer heißt intern.
 */
export default class StartChannelPropertiesProvider {
  static $inject = ['propertiesPanel', 'config.bestbpmn'];

  private i18n: BestbpmnI18n;

  constructor(propertiesPanel: any, config: BestbpmnConfig | undefined) {
    this.i18n = resolveI18n(config);
    propertiesPanel.registerProvider(LOW_PRIORITY, this);
  }

  getGroups(element: DiagramElement) {
    return (groups: any[]) => {
      if (!is(element.businessObject, 'bpmn:StartEvent')) {
        return groups;
      }
      const i18n = this.i18n;
      const entries = [{ id: 'bestbpmn-start-channel', component: ChannelEntry, i18n, isEdited: isSelectEntryEdited }];
      const general = groups.findIndex((g) => g.id === 'general');
      groups.splice(general >= 0 ? general + 1 : groups.length, 0, { id: 'bestbpmn-start-channel-group', label: i18n.t('panel.startChannel'), entries, shouldOpen: true });
      return groups;
    };
  }
}

function ChannelEntry(props: { element: DiagramElement; id: string; i18n: BestbpmnI18n }) {
  const { element, id, i18n } = props;
  const modeling = useService('modeling');
  const current = readChannel(element.businessObject as any) ?? '';
  return h(SelectEntry, {
    element,
    id,
    label: i18n.t('panel.startChannel'),
    description: i18n.t('panel.startChannelHint'),
    getValue: () => (current === 'internal' ? '' : current),
    setValue: (value: string) => modeling.updateProperties(element, { 'bestadd:channel': value || undefined }),
    getOptions: () => [{ value: '', label: i18n.t('panel.startChannelInternal') }, ...CHANNELS.map((c) => ({ value: c.value, label: i18n.t(c.key) }))],
  });
}
