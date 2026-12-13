import { afterEach, describe, expect, it } from 'vitest';
import Modeler from 'bpmn-js/lib/Modeler';
import { BpmnPropertiesPanelModule, BpmnPropertiesProviderModule } from 'bpmn-js-properties-panel';
import { createI18n } from '@bestbpmn/i18n';
import { deriveRaciMatrices, formatAssignees, readRaci, type RoleDefinition } from '@bestbpmn/model';
import template from '../../../templates/processes/dokumentenfreigabe.bpmn?raw';
import roles from '../../../templates/catalog/roles.json';
import {
  bestbpmnModdleExtensions,
  bestbpmnModule,
  bestbpmnPropertiesProviderModule,
  translateModule,
  UPDATE_RACI,
} from '@bestbpmn/bpmn-js-extension';
import { renderRaciMatrix } from '../src/raciMatrix';

let container: HTMLDivElement;
let modeler: any;
const get = <T = any>(name: string): T => modeler.get(name) as T;
const element = (id: string) => get('elementRegistry').get(id);
const nextTick = () => new Promise((resolve) => setTimeout(resolve, 150));

async function setup(language = 'en') {
  container = document.createElement('div');
  container.innerHTML = '<div id="c" style="width:1000px;height:600px"></div><div id="p"></div>';
  document.body.appendChild(container);
  modeler = new Modeler({
    container: container.querySelector<HTMLElement>('#c')!,
    additionalModules: [
      BpmnPropertiesPanelModule,
      BpmnPropertiesProviderModule,
      bestbpmnModule,
      bestbpmnPropertiesProviderModule,
      translateModule(language),
    ],
    moddleExtensions: bestbpmnModdleExtensions,
    propertiesPanel: { parent: container.querySelector('#p') },
    bestbpmn: { language, roles: roles as RoleDefinition[] },
  });
  await modeler.importXML(template);
}

/** Tippt in ein Suchfeld und wartet auf die Trefferliste. */
async function type(input: HTMLInputElement, text: string) {
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 50));
}

/** Wählt einen Treffer wie mit der Maus. */
function pick(entry: Element, value: string) {
  entry.querySelector(`.bestbpmn-picker-results li[data-value="${value}"]`)!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
}

afterEach(() => {
  modeler?.destroy();
  container?.remove();
});

describe('RACI an Aktivitäten', () => {
  it('schreibt R als potentialOwner und nimmt es mit Rückgängig zurück', async () => {
    await setup();
    const task = element('Pruefen');
    get('commandStack').execute(UPDATE_RACI, {
      element: task,
      role: 'responsible',
      assignees: [{ kind: 'unit', ref: 'reviewers' }, { kind: 'notPerformerOf', ref: 'Erstellen' }],
    });
    expect(readRaci(task.businessObject).responsible).toHaveLength(2);
    const { xml } = await modeler.saveXML();
    expect(xml).toMatch(/tFormalExpression" id="Formal_Pruefen">unit\(reviewers\), notPerformerOf\(Erstellen\)</);

    get('commandStack').undo();
    expect(readRaci(task.businessObject).responsible).toEqual([{ kind: 'unit', ref: 'reviewers' }]);
  });

  it('legt potentialOwner neu an und entfernt ihn wieder', async () => {
    await setup();
    const shape = get('elementFactory').createShape({ type: 'bpmn:UserTask' });
    const task = get('modeling').createShape(shape, { x: 300, y: 550 }, get('canvas').getRootElement());
    get('commandStack').execute(UPDATE_RACI, { element: task, role: 'responsible', assignees: [{ kind: 'user', ref: 'mmeier' }] });
    expect(task.businessObject.resources[0].$type).toBe('bpmn:PotentialOwner');

    get('commandStack').execute(UPDATE_RACI, { element: task, role: 'responsible', assignees: [] });
    expect(task.businessObject.resources ?? []).toHaveLength(0);
  });

  it('schreibt A, C und I in den raci-Namensraum und räumt leere auf', async () => {
    await setup();
    const task = element('Ueberarbeiten');
    get('commandStack').execute(UPDATE_RACI, {
      element: task,
      role: 'consulted',
      assignees: [{ kind: 'orgRole', ref: 'Leitung', of: 'autor' }],
    });
    get('commandStack').execute(UPDATE_RACI, { element: task, role: 'informed', assignees: [{ kind: 'initiator' }] });
    const { xml } = await modeler.saveXML();
    expect(xml).toContain('<raci:consulted><raci:dynamic orgRole="Leitung" of="autor" /></raci:consulted>');
    expect(xml).toContain('<raci:informed><raci:dynamic initiator="true" /></raci:informed>');

    get('commandStack').execute(UPDATE_RACI, { element: task, role: 'consulted', assignees: [] });
    get('commandStack').execute(UPDATE_RACI, { element: task, role: 'informed', assignees: [] });
    expect(task.businessObject.extensionElements).toBeUndefined();
  });

  it('zeigt die Rollen als Suchfelder mit Kästchen, auf Deutsch als DEMI', async () => {
    await setup('de');
    await nextTick();
    get('selection').select(element('Pruefen'));
    await nextTick();
    const entry = (role: string) => container.querySelector(`[data-entry-id="bestbpmn-raci-${role}"]`)!;
    const chips = (role: string) => [...entry(role).querySelectorAll('.bestbpmn-chip')].map((c) => c.getAttribute('data-value'));
    const group = container.querySelector('[data-group-id="group-bestbpmn-raci"]')!;
    expect(group.textContent).toContain('Verantwortlichkeiten (DEMI)');
    expect(group.textContent).toContain('D – Durchführungsverantwortlich');
    expect(chips('responsible')).toEqual(['unit(reviewers)']);
    expect(entry('responsible').textContent).toContain('Prüfer (Einheit)');
    expect(chips('accountable')).toEqual(['unit(quality_management)']);
    expect(chips('consulted')).toEqual(['field(autor)']);
    expect(entry('consulted').textContent).toContain('field(autor)');
    expect(entry('consulted').textContent).not.toContain('nicht im Katalog');
    // Einfachauswahl mit Wert: kein Suchfeld, erst nach dem Entfernen
    expect(entry('responsible').querySelector('input')).toBeNull();

    entry('responsible').querySelector<HTMLButtonElement>('.bestbpmn-chip-remove')!.click();
    await nextTick();
    expect(readRaci(element('Pruefen').businessObject).responsible).toEqual([]);

    // Ohne Suchtext stehen alle Einträge des Katalogs da, nach dem angezeigten Namen sortiert.
    await type(entry('responsible').querySelector('input')!, '');
    const all = [...entry('responsible').querySelectorAll('.bestbpmn-picker-results li:not([data-custom])')].map((li) => li.textContent!);
    expect(all.length).toBeGreaterThan(1);
    // Jede Einheit gibt es direkt darunter auch mit Untereinheiten.
    const main = all.filter((label) => !label.endsWith('(Einheit mit Untereinheiten)'));
    expect(main).toEqual([...main].sort((a, b) => a.localeCompare(b, 'de', { sensitivity: 'base', numeric: true })));
    expect(all[all.indexOf('Prüfer (Einheit)') + 1]).toBe('Prüfer (Einheit mit Untereinheiten)');

    await type(entry('responsible').querySelector('input')!, 'prozess');
    const results = [...entry('responsible').querySelectorAll('.bestbpmn-picker-results li:not([data-custom])')].map((li) => li.textContent);
    expect(results).toEqual(['Prozessverantwortlicher (Rolle)']);
    pick(entry('responsible'), 'role(process_owner)');
    expect(readRaci(element('Pruefen').businessObject).responsible).toEqual([{ kind: 'role', ref: 'process_owner' }]);

    // Freitext neben dem Katalog: Eine neue Gruppe ist möglich, fällt aber als „nicht im Katalog“ auf.
    entry('accountable').querySelector<HTMLButtonElement>('.bestbpmn-chip-remove')!.click();
    await nextTick();
    await type(entry('accountable').querySelector('input')!, 'Einkauf');
    const custom = [...entry('accountable').querySelectorAll('.bestbpmn-picker-results li[data-custom]')].map((li) => li.textContent);
    expect(custom).toEqual(['„Einkauf“ als neue Einheit', '„Einkauf“ als neue Rolle']);
    pick(entry('accountable'), 'unit(Einkauf)');
    await nextTick();
    expect(readRaci(element('Pruefen').businessObject).accountable).toEqual([{ kind: 'unit', ref: 'Einkauf' }]);
    expect(entry('accountable').textContent).toContain('Einkauf (Einheit) (nicht im Katalog)');

    // Mehrfachauswahl: nach der Auswahl weitersuchen
    await type(entry('informed').querySelector('input')!, 'desk');
    pick(entry('informed'), 'unit(service_desk)');
    await nextTick();
    await type(entry('informed').querySelector('input')!, 'manager');
    pick(entry('informed'), 'role(incident_manager)');
    expect(readRaci(element('Pruefen').businessObject).informed).toEqual([
      { kind: 'unit', ref: 'service_desk' },
      { kind: 'role', ref: 'incident_manager' },
    ]);
    get('selection').select(null);
    await nextTick();
  });

  it('zeigt die Matrix mit Buchstaben in der gewählten Sprache', async () => {
    await setup();
    const matrices = deriveRaciMatrices(modeler.getDefinitions());
    const panel = document.createElement('div');

    renderRaciMatrix(panel, matrices, createI18n('de').t);
    const row = panel.querySelector('tr[data-element-id="Pruefen"]')!;
    expect([...row.querySelectorAll('td')].map((td) => td.textContent).join('')).toBe('EDM');

    renderRaciMatrix(panel, matrices, createI18n('en').t);
    const rowEn = panel.querySelector('tr[data-element-id="Pruefen"]')!;
    expect([...rowEn.querySelectorAll('td')].map((td) => td.textContent).join('')).toBe('ARC');
  });

  it('zeigt mehrere Pools in einer Tabelle mit einer Spalte je Rolle oder Gruppe', () => {
    const row = (elementId: string, cells: Record<string, ('responsible' | 'consulted')[]>) => ({
      elementId,
      raci: { responsible: [], accountable: [], consulted: [], informed: [] },
      responsibleFromLane: true,
      cells,
    });
    const panel = document.createElement('div');
    renderRaciMatrix(
      panel,
      [
        { processId: 'A', processName: 'Autoren', columns: ['unit(Autoren)'], rows: [row('Schreiben', { 'unit(Autoren)': ['responsible'] })] },
        {
          processId: 'B',
          processName: 'Prüfteam',
          columns: ['unit(Prüfteam)', 'unit(Autoren)'],
          rows: [row('Pruefen', { 'unit(Prüfteam)': ['responsible'], 'unit(Autoren)': ['consulted'] })],
        },
      ],
      createI18n('de').t,
    );
    expect(panel.querySelectorAll('table')).toHaveLength(1);
    expect(panel.querySelector('h2')).toBeNull();
    expect([...panel.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual(['Aktivität', 'unit(Autoren)', 'unit(Prüfteam)']);
    const letters = (id: string) => [...panel.querySelectorAll(`tr[data-element-id="${id}"] td`)].map((td) => td.textContent);
    expect(letters('Schreiben')).toEqual(['D', '']);
    expect(letters('Pruefen')).toEqual(['M', 'D']);
  });
});

const LANE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:raci="urn:bestadd:raci:1.0" id="D" targetNamespace="t">
  <bpmn:collaboration id="C"><bpmn:participant id="Pool" name="Pool" processRef="P" /></bpmn:collaboration>
  <bpmn:process id="P">
    <bpmn:laneSet id="LS">
      <bpmn:lane id="Lane" name="Autoren"><bpmn:flowNodeRef>InLane</bpmn:flowNodeRef><bpmn:flowNodeRef>Multi</bpmn:flowNodeRef></bpmn:lane>
      <bpmn:lane id="Lane2" name="Service desk" raci:assignee="unit(service_desk)" />
    </bpmn:laneSet>
    <bpmn:userTask id="InLane" name="In der Lane" />
    <bpmn:userTask id="Multi" name="Mehrfach"><bpmn:multiInstanceLoopCharacteristics /></bpmn:userTask>
  </bpmn:process>
  <bpmndi:BPMNDiagram id="DI"><bpmndi:BPMNPlane id="Plane" bpmnElement="C">
    <bpmndi:BPMNShape id="Pool_di" bpmnElement="Pool" isHorizontal="true"><dc:Bounds x="100" y="50" width="600" height="400" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Lane_di" bpmnElement="Lane" isHorizontal="true"><dc:Bounds x="130" y="50" width="570" height="200" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Lane2_di" bpmnElement="Lane2" isHorizontal="true"><dc:Bounds x="130" y="250" width="570" height="200" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="InLane_di" bpmnElement="InLane"><dc:Bounds x="250" y="110" width="100" height="80" /></bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="Multi_di" bpmnElement="Multi"><dc:Bounds x="450" y="110" width="100" height="80" /></bpmndi:BPMNShape>
  </bpmndi:BPMNPlane></bpmndi:BPMNDiagram>
</bpmn:definitions>`;

describe('D aus der Swimlane', () => {
  const issues = () =>
    get('bestbpmnStatusCheck')
      .getModels()[0]
      .issues.filter((i: any) => i.code.startsWith('raci-') && i.code !== 'raci-unknown-assignee')
      .map((i: any) => [i.code, i.elementId]);

  it('liest D aus der Lane und sperrt das Feld', async () => {
    await setup('de');
    await modeler.importXML(LANE_XML);
    expect(issues()).toEqual([]);

    await nextTick();
    get('selection').select(element('InLane'));
    await nextTick();
    const d = container.querySelector('[data-entry-id="bestbpmn-raci-responsible"]')!;
    expect(d.querySelector('.bestbpmn-picker-disabled')).not.toBeNull();
    expect(d.querySelector('input')).toBeNull();
    expect(d.querySelector('.bestbpmn-chip-remove')).toBeNull();
    expect(d.querySelector('.bestbpmn-chip')?.getAttribute('data-value')).toBe('role(Autoren)');
    expect(container.querySelector('[data-entry-id="bestbpmn-raci-responsible"]')!.textContent).toContain('Kommt aus der Swimlane');

    const matrix = document.createElement('div');
    renderRaciMatrix(matrix, deriveRaciMatrices(modeler.getDefinitions()), createI18n('de').t);
    expect(matrix.querySelector('td.from-lane')?.textContent).toBe('D');
    get('selection').select(null);
    await nextTick();
  });

  it('setzt Rolle/Gruppe und Namen der Lane aus der Tabelle und schreibt D in die Aufgaben', async () => {
    await setup('en');
    await modeler.importXML(LANE_XML);
    const lane = element('Lane');
    get('modeling').updateModdleProperties(lane, lane.businessObject, { assignee: 'unit(authors)' });

    expect(lane.businessObject.name).toBe('Authors');
    expect(readRaci(element('InLane').businessObject).responsible).toEqual([{ kind: 'unit', ref: 'authors' }]);

    get('modeling').updateLabel(lane, 'Something else');
    expect(lane.businessObject.name).toBe('Authors');

    get('commandStack').undo();
    get('commandStack').undo();
    expect(lane.businessObject.assignee).toBeUndefined();
    expect(lane.businessObject.name).toBe('Autoren');
  });

  it('nimmt an der Lane eine getippte dynamische Zuordnung wie firstOf(…) an', async () => {
    await setup('de');
    await modeler.importXML(LANE_XML);
    await nextTick();
    get('selection').select(element('Lane'));
    await nextTick();
    const entry = () => container.querySelector('[data-entry-id="bestbpmn-lane-role"]')!;
    await type(entry().querySelector('input')!, 'firstOf(field(coach), field(responsible_person))');
    const options = [...entry().querySelectorAll('.bestbpmn-picker-results li')].map((li) => li.textContent);
    // Die gültige Schreibweise steht oben, Freitext als Gruppe oder Rolle gibt es dann nicht.
    expect(options).toEqual(['firstOf(field(coach), field(responsible_person)) (dynamisch)']);
    pick(entry(), 'firstOf(field(coach), field(responsible_person))');
    const lane = element('Lane');
    expect(lane.businessObject.assignee).toBe('firstOf(field(coach), field(responsible_person))');
    // Der Name der Lane bleibt frei.
    expect(lane.businessObject.name).toBe('Autoren');
    expect(formatAssignees(readRaci(element('InLane').businessObject).responsible)).toBe('firstOf(field(coach), field(responsible_person))');
    expect(issues()).toEqual([]);

    // Eine Kette in firstOf(…) ist nicht erlaubt und wird nicht als dynamisch angeboten.
    get('selection').select(null);
    await nextTick();
    get('selection').select(element('Lane2'));
    await nextTick();
    entry().querySelector<HTMLButtonElement>('.bestbpmn-chip-remove')!.click();
    await nextTick();
    await type(entry().querySelector('input')!, 'firstOf(approvalChain(field(a)))');
    expect(entry().querySelector('.bestbpmn-picker-results li[data-value^="firstOf"]')).toBeNull();
  });

  it('aktualisiert D beim Verschieben in eine andere Lane', async () => {
    await setup('en');
    await modeler.importXML(LANE_XML);
    get('modeling').moveElements([element('InLane')], { x: 0, y: 200 });

    expect(readRaci(element('InLane').businessObject).responsible).toEqual([{ kind: 'unit', ref: 'service_desk' }]);
    get('commandStack').undo();
    expect(readRaci(element('InLane').businessObject).responsible).toEqual([]);
  });

  it('erlaubt an Multi-Instanz-Aufgaben mehrere D, auch in einer Lane', async () => {
    await setup('de');
    await modeler.importXML(LANE_XML);
    const multi = element('Multi');
    get('commandStack').execute(UPDATE_RACI, {
      element: multi,
      role: 'responsible',
      assignees: [{ kind: 'unit', ref: 'service_desk' }, { kind: 'role', ref: 'incident_manager' }],
    });
    get('modeling').moveElements([multi], { x: 0, y: 200 });
    expect(readRaci(multi.businessObject).responsible).toHaveLength(2);
    expect(issues()).toEqual([]);

    await nextTick();
    get('selection').select(multi);
    await nextTick();
    const entry = container.querySelector('[data-entry-id="bestbpmn-raci-responsible"]')!;
    expect(entry.querySelectorAll('.bestbpmn-chip')).toHaveLength(2);
    expect(entry.querySelector('input')).not.toBeNull();
    expect(entry.textContent).toContain('Multi-Instanz-Aufgabe');
    get('selection').select(null);
    await nextTick();
  });

  it('hält bei Multi-Instanz das D aus der Lane fest und lässt weitere D zu', async () => {
    await setup('de');
    await modeler.importXML(LANE_XML);
    const multi = element('Multi');
    get('commandStack').execute(UPDATE_RACI, {
      element: multi,
      role: 'responsible',
      assignees: [{ kind: 'role', ref: 'incident_manager' }],
    });
    expect(formatAssignees(readRaci(multi.businessObject).responsible)).toBe('role(Autoren), role(incident_manager)');

    await nextTick();
    get('selection').select(multi);
    await nextTick();
    const entry = container.querySelector('[data-entry-id="bestbpmn-raci-responsible"]')!;
    const locked = entry.querySelector('.bestbpmn-chip-locked')!;
    expect(locked.getAttribute('data-value')).toBe('role(Autoren)');
    expect(locked.querySelector('.bestbpmn-chip-remove')).toBeNull();
    expect(entry.querySelector('[data-value="role(incident_manager)"] .bestbpmn-chip-remove')).not.toBeNull();

    // Nur das D aus der Lane ist in der Matrix kursiv.
    const matrix = document.createElement('div');
    renderRaciMatrix(matrix, deriveRaciMatrices(modeler.getDefinitions()), createI18n('de').t);
    const cells = [...matrix.querySelectorAll('tr[data-element-id="Multi"] td')].filter((td) => td.textContent === 'D');
    expect(cells.map((td) => td.classList.contains('from-lane'))).toEqual([true, false]);

    // In eine andere Lane verschoben: Das alte Lane-D fällt weg, das neue steht vorn.
    get('modeling').moveElements([multi], { x: 0, y: 200 });
    expect(formatAssignees(readRaci(multi.businessObject).responsible)).toBe('unit(service_desk), role(incident_manager)');
    get('selection').select(null);
    await nextTick();
  });

  it('lässt bei Typwechsel einer Multi-Instanz-Aufgabe nur das erste D stehen', async () => {
    await setup('de');
    await modeler.importXML(LANE_XML);
    const addSecond = (el: any) =>
      get('commandStack').execute(UPDATE_RACI, {
        element: el,
        role: 'responsible',
        assignees: [{ kind: 'role', ref: 'Autoren' }, { kind: 'role', ref: 'incident_manager' }],
      });
    addSecond(element('Multi'));
    const replaced = get('bpmnReplace').replaceElement(element('Multi'), { type: 'bpmn:ServiceTask' });
    expect(replaced.businessObject.$type).toBe('bpmn:ServiceTask');
    expect(formatAssignees(readRaci(replaced.businessObject).responsible)).toBe('role(Autoren)');
    get('commandStack').undo();
    expect(formatAssignees(readRaci(element('Multi').businessObject).responsible)).toBe('role(Autoren), role(incident_manager)');

    // Multi-Instanz entfernt: ebenfalls nur noch das erste D.
    get('modeling').updateProperties(element('Multi'), { loopCharacteristics: undefined });
    expect(formatAssignees(readRaci(element('Multi').businessObject).responsible)).toBe('role(Autoren)');
  });

  it('meldet eine Aufgabe ohne D, wenn die Lane keine Zuordnung hat', async () => {
    await setup('de');
    await modeler.importXML(LANE_XML);
    // Eine Lane ohne Rolle/Gruppe ist ein Modellierungsfehler und wird rot markiert.
    expect(get('canvas').hasMarker('Lane', 'bestbpmn-error')).toBe(true);
    expect(get('canvas').hasMarker('Lane2', 'bestbpmn-error')).toBe(false);
    get('modeling').updateLabel(element('Lane'), '');
    expect(issues()).toEqual([
      ['raci-missing-responsible', 'InLane'],
      ['raci-missing-responsible', 'Multi'],
    ]);
  });
});
