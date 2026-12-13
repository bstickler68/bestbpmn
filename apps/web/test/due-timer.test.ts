import { afterEach, describe, expect, it } from 'vitest';
import Modeler from 'bpmn-js/lib/Modeler';
import { BpmnPropertiesPanelModule, BpmnPropertiesProviderModule } from 'bpmn-js-properties-panel';
import { readChannel, readDueDate } from '@bestbpmn/model';
import { bestbpmnModdleExtensions, bestbpmnModule, bestbpmnPropertiesProviderModule, type StatusCheck } from '@bestbpmn/bpmn-js-extension';

let container: HTMLDivElement;
let modeler: any;
const get = <T = any>(name: string): T => modeler.get(name) as T;
const element = (id: string) => get('elementRegistry').get(id);
const wait = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

// Zwischenereignis mit Timer und ein Randtimer an einer Benutzeraufgabe.
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:raci="urn:bestadd:raci:1.0" id="D" targetNamespace="t">
  <bpmn:collaboration id="K"><bpmn:participant id="Pool" name="Service" processRef="P" raci:assignee="role(first_level)" /></bpmn:collaboration>
  <bpmn:process id="P" isExecutable="true">
    <bpmn:startEvent id="Start" />
    <bpmn:intermediateCatchEvent id="Warten" name="Warten"><bpmn:timerEventDefinition id="T1"><bpmn:timeDuration>P1D</bpmn:timeDuration></bpmn:timerEventDefinition></bpmn:intermediateCatchEvent>
    <bpmn:userTask id="Bearbeiten" name="Bearbeiten" />
    <bpmn:boundaryEvent id="Rand" name="Rand" attachedToRef="Bearbeiten"><bpmn:timerEventDefinition id="T2" /></bpmn:boundaryEvent>
    <bpmn:endEvent id="Ende" />
    <bpmn:sequenceFlow id="f1" sourceRef="Start" targetRef="Warten" />
    <bpmn:sequenceFlow id="f2" sourceRef="Warten" targetRef="Bearbeiten" />
    <bpmn:sequenceFlow id="f3" sourceRef="Bearbeiten" targetRef="Ende" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="DI"><bpmndi:BPMNPlane id="Plane" bpmnElement="K">
    <bpmndi:BPMNShape id="Pool_di" bpmnElement="Pool" isHorizontal="true"><dc:Bounds x="100" y="50" width="700" height="250" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Start_di" bpmnElement="Start"><dc:Bounds x="160" y="150" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Warten_di" bpmnElement="Warten"><dc:Bounds x="240" y="150" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Bearbeiten_di" bpmnElement="Bearbeiten"><dc:Bounds x="330" y="128" width="100" height="80" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Rand_di" bpmnElement="Rand"><dc:Bounds x="372" y="190" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Ende_di" bpmnElement="Ende"><dc:Bounds x="500" y="150" width="36" height="36" /></bpmndi:BPMNShape>
    <bpmndi:BPMNEdge id="f1_di" bpmnElement="f1"><di:waypoint x="196" y="168" /><di:waypoint x="240" y="168" /></bpmndi:BPMNEdge>
    <bpmndi:BPMNEdge id="f2_di" bpmnElement="f2"><di:waypoint x="276" y="168" /><di:waypoint x="330" y="168" /></bpmndi:BPMNEdge>
    <bpmndi:BPMNEdge id="f3_di" bpmnElement="f3"><di:waypoint x="430" y="168" /><di:waypoint x="500" y="168" /></bpmndi:BPMNEdge>
  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</bpmn:definitions>`;

async function setup(xml = XML) {
  container = document.createElement('div');
  container.innerHTML = '<div id="c" style="width:1000px;height:600px"></div><div id="p"></div>';
  document.body.appendChild(container);
  modeler = new Modeler({
    container: container.querySelector<HTMLElement>('#c')!,
    additionalModules: [BpmnPropertiesPanelModule, BpmnPropertiesProviderModule, bestbpmnModule, bestbpmnPropertiesProviderModule],
    moddleExtensions: bestbpmnModdleExtensions,
    propertiesPanel: { parent: container.querySelector('#p') },
    bestbpmn: { language: 'de' },
  });
  await modeler.importXML(xml);
  // Das Eigenschaftenpanel braucht nach dem Import einen Moment, bevor es der Auswahl folgt.
  await wait(300);
}

const select = () => container.querySelector<HTMLSelectElement>('[data-entry-id="bestbpmn-due-timer-source"] select');
const options = () => [...select()!.options].map((o) => o.value);
async function choose(value: string, field = select()!) {
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await wait();
}
const issues = () => get<StatusCheck>('bestbpmnStatusCheck').check().flatMap((m) => m.issues.map((i) => [i.code, i.elementId]));

afterEach(() => {
  modeler?.destroy();
  container?.remove();
});

describe('Timer bis zur Fälligkeit im Modellierer', () => {
  it('bietet am Zwischenereignis nur den Record, am Rand einer Benutzeraufgabe auch die Aktivität', async () => {
    await setup();
    get('selection').select(element('Warten'));
    await wait();
    expect(options()).toEqual(['', 'record']);
    await choose('record');
    expect(readDueDate(element('Warten').businessObject)).toBe('record');
    // Die eingetragene Dauer gilt nicht mehr; ohne Datum wartet der Timer nicht.
    expect(issues()).toEqual(expect.arrayContaining([['due-timer-with-value', 'Warten'], ['due-timer-without-date', 'Warten']]));

    get('selection').select(element('Rand'));
    await wait();
    expect(options()).toEqual(['', 'record', 'activity']);
    await choose('activity');
    expect(readDueDate(element('Rand').businessObject)).toBe('activity');
    const { xml } = await modeler.saveXML();
    expect(xml).toContain('bestadd:dueDate="activity"');

    // Rückgängig nimmt die Wahl in einem Schritt zurück.
    get('commandStack').undo();
    expect(readDueDate(element('Rand').businessObject)).toBeUndefined();
  });

  it('zeigt die Wahl nicht an Ereignissen ohne Timer', async () => {
    await setup();
    get('selection').select(element('Ende'));
    await wait();
    expect(select()).toBeNull();
  });
});

describe('Startkanal am Startereignis', () => {
  const channel = () => container.querySelector<HTMLSelectElement>('[data-entry-id="bestbpmn-start-channel"] select');

  it('bietet die Kanäle an und schreibt bestadd:channel', async () => {
    await setup();
    get('selection').select(element('Start'));
    await wait();
    expect([...channel()!.options].map((o) => o.value)).toEqual(['', 'portal', 'partner_api', 'anonymous', 'mail', 'phone']);
    await choose('mail', channel()!);
    expect(readChannel(element('Start').businessObject)).toBe('mail');
    expect((await modeler.saveXML()).xml).toContain('bestadd:channel="mail"');
    expect(issues().filter(([code]) => String(code).startsWith('start-channel'))).toEqual([]);

    // Das Portal braucht ein Nachrichtenstartereignis.
    await choose('portal', channel()!);
    expect(issues().filter(([code]) => String(code).startsWith('start-channel'))).toEqual([['start-channel-without-message', 'Start']]);

    // „intern“ ist die Vorgabe und entfernt das Attribut.
    await choose('', channel()!);
    expect(readChannel(element('Start').businessObject)).toBeUndefined();
  });

  it('zeigt den Startkanal nicht an anderen Ereignissen', async () => {
    await setup();
    get('selection').select(element('Ende'));
    await wait();
    expect(channel()).toBeNull();
  });
});
