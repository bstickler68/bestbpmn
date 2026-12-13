import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  combineRaciMatrices,
  createModdle,
  deriveElementTables,
  deriveRaciMatrices,
  deriveStatusModels,
  fieldsOf,
  formatAssignee,
  formatAssignees,
  fromAssignee,
  parseAssignee,
  parseAssignees,
  readRaci,
} from '../src/index.js';

const template = readFileSync(
  new URL('../../../templates/processes/dokumentenfreigabe.bpmn', import.meta.url),
  'utf8',
);

describe('RACI-Schreibweise', () => {
  it('liest und schreibt alle Arten von Zuordnungen', () => {
    const text =
      'user(mmeier), group(Autoren), field(autor), initiator(), performerOf(Erstellen), notPerformerOf(Erstellen), orgRole(Leitung, autor)';
    const { assignees, invalid } = parseAssignees(text);
    expect(invalid).toEqual([]);
    expect(assignees).toHaveLength(7);
    expect(assignees[6]).toEqual({ kind: 'orgRole', ref: 'Leitung', of: 'autor' });
    expect(formatAssignees(assignees)).toBe(text);
  });

  it('liest Einheiten mit und ohne „unter“', () => {
    const text = 'role(first_level), unit(it), unit(it, unter)';
    const { assignees, invalid } = parseAssignees(text);
    expect(invalid).toEqual([]);
    expect(assignees).toEqual([
      { kind: 'role', ref: 'first_level' },
      { kind: 'unit', ref: 'it' },
      { kind: 'unit', ref: 'it', below: true },
    ]);
    expect(formatAssignees(assignees)).toBe(text);
    expect(parseAssignees('unit(it, darunter), unit()').invalid).toEqual(['unit(it, darunter)', 'unit()']);
  });

  it('liest Partner und Freigabeketten mit Punkt im Namen', () => {
    expect(parseAssignee('partner(acme.de)')).toEqual({ kind: 'partner', ref: 'acme.de' });
    expect(parseAssignees('partner(Acme), partner(a, b)').invalid).toEqual(['partner(Acme)', 'partner(a, b)']);
    const chain = parseAssignee('approvalChain(core.line, field(x))');
    expect(chain).toEqual({ kind: 'approvalChain', name: 'core.line', start: { kind: 'field', ref: 'x' } });
    expect(formatAssignee(chain!)).toBe('approvalChain(core.line, field(x))');
  });

  it('meldet nicht lesbare Teile, statt sie stillschweigend zu verwerfen', () => {
    expect(parseAssignees('group(Autoren), Autoren, foo(x), initiator(x)')).toEqual({
      assignees: [{ kind: 'group', ref: 'Autoren' }],
      invalid: ['Autoren', 'foo(x)', 'initiator(x)'],
    });
    expect(parseAssignees('')).toEqual({ assignees: [], invalid: [] });
  });
});

describe('Referenzrolle ref_role(…)', () => {
  it('liest und schreibt zwei Feldnamen, auch in firstOf(…)', () => {
    const ref = parseAssignee('ref_role( affected_service , owner )');
    expect(ref).toEqual({ kind: 'ref_role', ref: 'affected_service', field: 'owner' });
    expect(formatAssignee(ref!)).toBe('ref_role(affected_service, owner)');
    expect(fieldsOf(ref!)).toEqual(['affected_service', 'owner']);
    expect(fromAssignee(ref!)).toEqual({ type: 'raci:Dynamic', attrs: { expression: 'ref_role(affected_service, owner)' } });
    const first = parseAssignee('firstOf(ref_role(affected_service, owner), field(responsible_person))');
    expect(first && formatAssignee(first)).toBe('firstOf(ref_role(affected_service, owner), field(responsible_person))');
    expect(parseAssignees('ref_role(owner), ref_role(a, b, c), ref_role(a, field(b))').invalid).toEqual(['ref_role(owner)', 'ref_role(a, b, c)', 'ref_role(a, field(b))']);
  });

  it('nimmt sie als Zuordnung einer Lane und warnt nur bei unbekannten Feldern', async () => {
    const head = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:raci="urn:bestadd:raci:1.0" id="D" targetNamespace="t">`;
    const lanes = `<bpmn:laneSet id="LS"><bpmn:lane id="Service" raci:assignee="ref_role(affected_service, owner)"><bpmn:flowNodeRef>A</bpmn:flowNodeRef></bpmn:lane></bpmn:laneSet>`;
    const xml = `${head}<bpmn:process id="P" isExecutable="true">${lanes}<bpmn:userTask id="A" /></bpmn:process></bpmn:definitions>`;
    const [known] = await deriveStatusModels(xml, { fields: ['affected_service', 'owner'] });
    expect(known!.issues.filter((i) => i.code.startsWith('raci-') || i.code.startsWith('lane-'))).toEqual([]);
    const [unknown] = await deriveStatusModels(xml, { fields: ['affected_service'] });
    expect(unknown!.issues.filter((i) => i.code === 'raci-unknown-field').map((i) => [i.elementId, i.params?.field, i.severity])).toEqual([['A', 'owner', 'warning']]);
  });
});

describe('firstOf(…) und approvalChain(…)', () => {
  it('liest und schreibt verschachtelte Zuordnungen', () => {
    const first = parseAssignee('firstOf(field(coach), field(responsible_person))');
    expect(first).toEqual({ kind: 'firstOf', of: [{ kind: 'field', ref: 'coach' }, { kind: 'field', ref: 'responsible_person' }] });
    expect(formatAssignee(first!)).toBe('firstOf(field(coach), field(responsible_person))');
    expect(fieldsOf(first!)).toEqual(['coach', 'responsible_person']);
    const chain = parseAssignee('approvalChain(review, performerOf(Erstellen))');
    expect(chain).toEqual({ kind: 'approvalChain', name: 'review', start: { kind: 'performerOf', ref: 'Erstellen' } });
    // Der Name darf eine Kette beim Schlüssel nennen, auch mit Punkten.
    expect(parseAssignee('approvalChain(core.line, field(responsible_person))')).toMatchObject({ name: 'core.line' });
    expect(parseAssignee('approvalChain(core., field(responsible_person))')).toBeUndefined();
    expect(formatAssignee(parseAssignee('approvalChain( field(responsible_person) )')!)).toBe('approvalChain(field(responsible_person))');
    // In einer Liste trennt nur das Komma außerhalb der Klammern.
    expect(parseAssignees('firstOf(field(a), initiator()), group(x)').assignees.map(formatAssignee)).toEqual([
      'firstOf(field(a), initiator())',
      'group(x)',
    ]);
  });

  it('lehnt verschachteltes firstOf, Ketten in firstOf und unbekannte Starts ab', () => {
    expect(parseAssignee('firstOf(firstOf(field(a)))')).toBeUndefined();
    expect(parseAssignee('firstOf(approvalChain(field(a)))')).toBeUndefined();
    expect(parseAssignee('firstOf()')).toBeUndefined();
    expect(parseAssignee('approvalChain(group(x))')).toBeUndefined();
    expect(parseAssignee('approvalChain(a, b, field(c))')).toBeUndefined();
    expect(parseAssignee('field(field(a))')).toBeUndefined();
  });

  it('schreibt verschachtelte Zuordnungen in raci:dynamic als Ausdruck und liest sie wieder', async () => {
    expect(fromAssignee(parseAssignee('firstOf(field(a), role(b))')!)).toEqual({
      type: 'raci:Dynamic',
      attrs: { expression: 'firstOf(field(a), role(b))' },
    });
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:raci="urn:bestadd:raci:1.0" id="D" targetNamespace="t">
  <bpmn:process id="P"><bpmn:userTask id="A"><bpmn:extensionElements>
    <raci:consulted><raci:dynamic expression="firstOf(field(coach), role(owner))" /></raci:consulted>
  </bpmn:extensionElements></bpmn:userTask></bpmn:process></bpmn:definitions>`;
    const { elementsById } = await createModdle().fromXML(xml);
    expect(formatAssignees(readRaci(elementsById['A'] as any).consulted)).toBe('firstOf(field(coach), role(owner))');
  });
});

describe('RACI im Modell', () => {
  it('liest R aus potentialOwner und A, C, I aus dem raci-Namensraum', async () => {
    const { elementsById } = await createModdle().fromXML(template);
    expect(readRaci(elementsById['Pruefen']!)).toEqual({
      responsible: [{ kind: 'unit', ref: 'reviewers' }],
      accountable: [{ kind: 'unit', ref: 'quality_management' }],
      consulted: [{ kind: 'field', ref: 'autor' }],
      informed: [],
    });
    expect(readRaci(elementsById['Freigeben']!).informed).toEqual([{ kind: 'initiator' }]);
  });

  it('leitet die RACI-Matrix der Vorlage ab', async () => {
    const { rootElement } = await createModdle().fromXML(template);
    const [matrix] = deriveRaciMatrices(rootElement);
    expect(matrix!.columns).toEqual(['unit(authors)', 'unit(quality_management)', 'unit(reviewers)', 'field(autor)', 'initiator()']);
    expect(matrix!.rows.map((r) => [r.elementId, r.cells])).toEqual([
      ['Erstellen', { 'unit(authors)': ['responsible'], 'unit(quality_management)': ['informed'] }],
      ['Pruefen', { 'unit(reviewers)': ['responsible'], 'unit(quality_management)': ['accountable'], 'field(autor)': ['consulted'] }],
      // Wie in der Elementtabelle: der Rücksprung „Überarbeiten“ vor dem Hauptweg mit „Freigeben“.
      ['Ueberarbeiten', { 'unit(authors)': ['responsible'] }],
      ['Freigeben', { 'unit(quality_management)': ['responsible'], 'initiator()': ['informed'] }],
    ]);
    const tableIds = deriveElementTables(rootElement)[0]!.rows.filter((r) => r.type === 'task').map((r) => r.id);
    expect(matrix!.rows.map((r) => r.elementId)).toEqual(tableIds);
  });
});

describe('RACI-Prüfregeln', () => {
  const head = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:raci="urn:bestadd:raci:1.0" id="D" targetNamespace="t">`;
  const owner = (text: string) =>
    `<bpmn:potentialOwner><bpmn:resourceAssignmentExpression><bpmn:formalExpression>${text}</bpmn:formalExpression></bpmn:resourceAssignmentExpression></bpmn:potentialOwner>`;
  const codes = async (body: string, lanes = '') => {
    const { deriveStatusModels: derive } = await import('../src/index.js');
    // Die Regeln für IT-Services und Aktionen haben eigene Tests.
    const deriveStatusModels = (...[xml, catalog, options]: Parameters<typeof derive>) =>
      derive(xml, catalog, { ...options, disabledRules: ['task-without-service', 'service-task-without-action', ...(options?.disabledRules ?? [])] });
    const [m] = await deriveStatusModels(
      `${head}<bpmn:process id="P"><bpmn:dataObject id="V" name="Prozess" />${lanes}${body}</bpmn:process></bpmn:definitions>`,
    );
    return m!.issues.map((i) => [i.code, i.elementId]);
  };

  it('verlangt genau ein D je Benutzeraufgabe', async () => {
    expect(await codes('<bpmn:userTask id="A" />')).toEqual([['raci-missing-responsible', 'A']]);
    expect(await codes(`<bpmn:userTask id="A">${owner('unit(X), user(y)')}</bpmn:userTask>`)).toEqual([
      ['raci-multiple-responsible', 'A'],
      ['raci-forbidden-assignee', 'A'],
    ]);
    expect(await codes(`<bpmn:userTask id="A">${owner('unit(X), notPerformerOf(B)')}</bpmn:userTask>`)).toEqual([]);
    expect(await codes('<bpmn:serviceTask id="S" />')).toEqual([]);
  });

  it('nimmt D aus der Swimlane, die Lane geht der Aufgabe vor', async () => {
    const lanes = `<bpmn:laneSet id="LS"><bpmn:lane id="L" name="Autoren"><bpmn:flowNodeRef>A</bpmn:flowNodeRef><bpmn:flowNodeRef>B</bpmn:flowNodeRef>
      <bpmn:childLaneSet id="CLS"><bpmn:lane id="L2" name="field(autor)"><bpmn:flowNodeRef>C</bpmn:flowNodeRef></bpmn:lane></bpmn:childLaneSet></bpmn:lane></bpmn:laneSet>`;
    const body = `<bpmn:userTask id="A" /><bpmn:userTask id="B">${owner('user(chef), notPerformerOf(A)')}</bpmn:userTask><bpmn:userTask id="C" />`;
    // Lanes aus fremden Werkzeugen: D aus dem Namen, aber die innerste Lane ohne Rolle/Gruppe ist ein Fehler.
    expect(await codes(body, lanes)).toEqual([['lane-without-role', 'L2']]);

    const { rootElement } = await createModdle().fromXML(
      `${head}<bpmn:process id="P">${lanes}${body}</bpmn:process></bpmn:definitions>`,
    );
    const [matrix] = deriveRaciMatrices(rootElement);
    expect(matrix!.rows.map((r) => [r.elementId, formatAssignees(r.raci.responsible), r.responsibleFromLane])).toEqual([
      ['A', 'role(Autoren)', true],
      ['B', 'role(Autoren), notPerformerOf(A)', true],
      ['C', 'field(autor)', true],
    ]);
  });

  it('nimmt die Lane, bei einer Lane ohne Zuordnung das D vom Pool (gemischte Lanes)', async () => {
    const pool = `<bpmn:collaboration id="C1"><bpmn:participant id="Pool" name="Firma" processRef="P" raci:assignee="role(process_owner)" /></bpmn:collaboration>`;
    const withLanes = `${head}${pool}
      <bpmn:process id="P"><bpmn:laneSet id="LS">
        <bpmn:lane id="L" name="Service-Desk" raci:assignee="unit(service_desk)"><bpmn:flowNodeRef>A</bpmn:flowNodeRef></bpmn:lane>
        <bpmn:lane id="L2"><bpmn:flowNodeRef>B</bpmn:flowNodeRef></bpmn:lane>
      </bpmn:laneSet><bpmn:userTask id="A" /><bpmn:userTask id="B" /></bpmn:process></bpmn:definitions>`;
    const rows = async (xml: string) => {
      const { rootElement } = await createModdle().fromXML(xml);
      return deriveRaciMatrices(rootElement)[0]!.rows.map((r) => [r.elementId, formatAssignees(r.raci.responsible)]);
    };
    // B liegt in einer Lane ohne Zuordnung: Es gilt das D am Pool, die Prüfung weist nur darauf hin.
    expect(await rows(withLanes)).toEqual([
      ['A', 'unit(service_desk)'],
      ['B', 'role(process_owner)'],
    ]);
    const [model] = await deriveStatusModels(withLanes);
    expect(model!.issues.filter((i) => i.code.startsWith('lane-')).map((i) => [i.code, i.severity, i.elementId, i.params.pool])).toEqual([
      ['lane-uses-pool-role', 'warning', 'L2', 'Firma'],
    ]);
    // Ohne Zuordnung am Pool bleibt die leere Lane ein Fehler.
    const [bare] = await deriveStatusModels(withLanes.replace(' raci:assignee="role(process_owner)"', ''));
    expect(bare!.issues.filter((i) => i.code.startsWith('lane-')).map((i) => [i.code, i.elementId])).toEqual([['lane-without-role', 'L2']]);
    const withoutLanes = `${head}${pool}<bpmn:process id="P"><bpmn:userTask id="A" /></bpmn:process></bpmn:definitions>`;
    expect(await rows(withoutLanes)).toEqual([['A', 'role(process_owner)']]);
  });

  it('meldet eine Lane ohne Rolle oder Gruppe als Fehler', async () => {
    const lanes = `<bpmn:laneSet id="LS">
      <bpmn:lane id="Ok" name="Service-Desk" raci:assignee="unit(service_desk)"><bpmn:flowNodeRef>A</bpmn:flowNodeRef></bpmn:lane>
      <bpmn:lane id="Leer"><bpmn:flowNodeRef>B</bpmn:flowNodeRef></bpmn:lane></bpmn:laneSet>`;
    expect(await codes(`<bpmn:userTask id="A" /><bpmn:userTask id="B" />`, lanes)).toEqual([
      ['lane-without-role', 'Leer'],
      ['raci-missing-responsible', 'B'],
    ]);
  });

  it('erlaubt mehrere D an Multi-Instanz-Aufgaben', async () => {
    const mi = (parallel: boolean) =>
      `<bpmn:userTask id="A"><bpmn:multiInstanceLoopCharacteristics isSequential="${!parallel}" />${owner('unit(X), role(Y)')}</bpmn:userTask>`;
    expect(await codes(mi(true))).toEqual([]);
    expect(await codes(mi(false))).toEqual([]);
    const lanes = `<bpmn:laneSet id="LS"><bpmn:lane id="L" name="Autoren"><bpmn:flowNodeRef>A</bpmn:flowNodeRef></bpmn:lane></bpmn:laneSet>`;
    const { rootElement } = await createModdle().fromXML(`${head}<bpmn:process id="P">${lanes}${mi(true)}</bpmn:process></bpmn:definitions>`);
    // Das D aus der Lane steht vorn, die eigenen D bleiben; hervorgehoben wird nur die Lane-Spalte.
    const row = deriveRaciMatrices(rootElement)[0]!.rows[0]!;
    expect(formatAssignees(row.raci.responsible)).toBe('role(Autoren), unit(X), role(Y)');
    expect(row.laneColumn).toBe('role(Autoren)');
    expect(row.cells).toEqual({ 'role(Autoren)': ['responsible'], 'unit(X)': ['responsible'], 'role(Y)': ['responsible'] });
  });

  it('verlangt an Multi-Instanz-Aufgaben mindestens zwei D', async () => {
    const mi = (type: string, text?: string) =>
      `<bpmn:${type} id="A"><bpmn:multiInstanceLoopCharacteristics />${text ? owner(text) : ''}</bpmn:${type}>`;
    expect(await codes(mi('userTask', 'unit(X)'))).toEqual([['multi-instance-single-responsible', 'A']]);
    expect(await codes(mi('serviceTask'))).toEqual([['multi-instance-single-responsible', 'A']]);
    // Fehlt D an einer Benutzeraufgabe ganz, reicht die Meldung „kein D“.
    expect(await codes(mi('userTask'))).toEqual([['raci-missing-responsible', 'A']]);
    // notPerformerOf zählt nicht als D.
    expect(await codes(mi('userTask', 'unit(X), notPerformerOf(B)'))).toEqual([['multi-instance-single-responsible', 'A']]);
    // Teilprozesse sind ausgenommen.
    expect(await codes(`<bpmn:subProcess id="S"><bpmn:multiInstanceLoopCharacteristics /></bpmn:subProcess>`)).toEqual([]);
    // Das D aus der Lane zählt mit.
    const lanes = `<bpmn:laneSet id="LS"><bpmn:lane id="L" name="Autoren" raci:assignee="unit(Autoren)"><bpmn:flowNodeRef>A</bpmn:flowNodeRef></bpmn:lane></bpmn:laneSet>`;
    expect(await codes(mi('userTask'), lanes)).toEqual([['multi-instance-single-responsible', 'A']]);
    expect(await codes(mi('userTask', 'unit(X)'), lanes)).toEqual([]);
  });

  it('warnt bei Rollen und Einheiten, die die Tabelle nicht kennt', async () => {
    const { deriveStatusModels: derive } = await import('../src/index.js');
    // Die Regeln für IT-Services und Aktionen haben eigene Tests.
    const deriveStatusModels = (...[xml, catalog, options]: Parameters<typeof derive>) =>
      derive(xml, catalog, { ...options, disabledRules: ['task-without-service', 'service-task-without-action', ...(options?.disabledRules ?? [])] });
    const [m] = await deriveStatusModels(
      `${head}<bpmn:process id="P"><bpmn:userTask id="A">${owner('role(gibts_nicht)')}</bpmn:userTask>
       <bpmn:userTask id="B">${owner('role(process_owner)')}</bpmn:userTask>
       <bpmn:userTask id="C">${owner('unit(it, unter)')}</bpmn:userTask>
       <bpmn:userTask id="U">${owner('unit(einkauf)')}</bpmn:userTask></bpmn:process></bpmn:definitions>`,
      { roles: [{ id: 'process_owner', name: 'Process owner', kind: 'role' }, { id: 'it', name: 'IT', kind: 'unit' }] },
    );
    expect(m!.issues).toEqual([
      expect.objectContaining({ code: 'raci-unknown-assignee', severity: 'warning', elementId: 'A', params: { element: 'A', assignee: 'role(gibts_nicht)' } }),
      expect.objectContaining({ code: 'raci-unknown-assignee', severity: 'warning', elementId: 'U', params: { element: 'U', assignee: 'unit(einkauf)' } }),
    ]);
  });

  it('weist Personen, Gruppen und orgRole(…) als Zuordnung ab', async () => {
    const [m] = await deriveStatusModels(
      `${head}<bpmn:collaboration id="C1"><bpmn:participant id="Pool" name="Firma" processRef="P" raci:assignee="group(alle)" /></bpmn:collaboration>
       <bpmn:process id="P"><bpmn:laneSet id="LS"><bpmn:lane id="L" name="Leute" raci:assignee="user(mmeier)"><bpmn:flowNodeRef>A</bpmn:flowNodeRef></bpmn:lane></bpmn:laneSet>
       <bpmn:userTask id="A" />
       <bpmn:userTask id="B">${owner('group(autoren)')}<bpmn:extensionElements><raci:informed><raci:dynamic orgRole="Leitung" /></raci:informed></bpmn:extensionElements></bpmn:userTask>
       </bpmn:process></bpmn:definitions>`,
    );
    const forbidden = m!.issues.filter((i) => i.code === 'raci-forbidden-assignee');
    expect(forbidden.every((i) => i.severity === 'error')).toBe(true);
    expect(forbidden.map((i) => [i.elementId, i.params?.assignee])).toEqual(
      expect.arrayContaining([
        ['Pool', 'group(alle)'],
        ['L', 'user(mmeier)'],
        ['B', 'group(autoren)'],
        ['B', 'orgRole(Leitung)'],
      ]),
    );
    // Die Lane meldet ihr D selbst; die Aufgabe darin nicht noch einmal.
    expect(forbidden.filter((i) => i.elementId === 'A')).toEqual([]);
    // Ein Lane-Name allein gilt als Rolle und ist erlaubt.
    const [named] = await deriveStatusModels(
      `${head}<bpmn:process id="P"><bpmn:laneSet id="LS"><bpmn:lane id="L" name="Einkauf"><bpmn:flowNodeRef>A</bpmn:flowNodeRef></bpmn:lane></bpmn:laneSet><bpmn:userTask id="A" /></bpmn:process></bpmn:definitions>`,
    );
    expect(named!.issues.filter((i) => i.code === 'raci-forbidden-assignee')).toEqual([]);
  });

  it('erlaubt höchstens ein E, aber mehrere M und I', async () => {
    const task = (ext: string) => `<bpmn:userTask id="A"><bpmn:extensionElements>${ext}</bpmn:extensionElements>${owner('unit(X)')}</bpmn:userTask>`;
    expect(
      await codes(task('<raci:accountable><raci:dynamic expression="unit(Q)" /><raci:user ref="u" /></raci:accountable>')),
    ).toEqual([
      ['raci-multiple-accountable', 'A'],
      ['raci-forbidden-assignee', 'A'],
    ]);
    expect(
      await codes(
        task(
          '<raci:accountable><raci:dynamic expression="unit(Q)" /></raci:accountable><raci:consulted><raci:dynamic expression="unit(a)" /><raci:dynamic expression="unit(b)" /></raci:consulted><raci:informed><raci:dynamic expression="unit(c)" /><raci:dynamic expression="unit(d)" /></raci:informed>',
        ),
      ),
    ).toEqual([]);
  });

  it('nimmt field(…), firstOf(…) und approvalChain(…) als Zuordnung einer Lane', async () => {
    const lanes = `<bpmn:laneSet id="LS">
      <bpmn:lane id="Bearbeitung" raci:assignee="firstOf(field(coach), field(responsible_person))"><bpmn:flowNodeRef>A</bpmn:flowNodeRef></bpmn:lane>
      <bpmn:lane id="Freigabe" raci:assignee="approvalChain(field(responsible_person))"><bpmn:flowNodeRef>B</bpmn:flowNodeRef></bpmn:lane>
      <bpmn:lane id="Owner" raci:assignee="field(responsible_person)"><bpmn:flowNodeRef>C</bpmn:flowNodeRef></bpmn:lane></bpmn:laneSet>`;
    const body = `<bpmn:userTask id="A" /><bpmn:userTask id="B" /><bpmn:userTask id="C" />`;
    expect(await codes(body, lanes)).toEqual([]);
    const xml = `${head}<bpmn:process id="P">${lanes}${body}</bpmn:process></bpmn:definitions>`;
    const { rootElement } = await createModdle().fromXML(xml);
    expect(deriveRaciMatrices(rootElement)[0]!.rows.map((r) => [r.elementId, formatAssignees(r.raci.responsible)])).toEqual([
      ['A', 'firstOf(field(coach), field(responsible_person))'],
      ['B', 'approvalChain(field(responsible_person))'],
      ['C', 'field(responsible_person)'],
    ]);
    // Nur mit einer Feldliste meldet die Prüfung unbekannte Felder, auch in firstOf(…).
    const unknownFields = async (catalog: { fields?: string[] }) =>
      (await deriveStatusModels(xml, catalog))[0]!.issues.filter((i) => i.code === 'raci-unknown-field').map((i) => [i.elementId, i.params.field]);
    expect(await unknownFields({ fields: ['responsible_person'] })).toEqual([['A', 'coach']]);
    expect(await unknownFields({})).toEqual([]);
  });

  it('meldet unbekannte Rollen und Gruppen auch in firstOf(…)', async () => {
    const xml = `${head}<bpmn:process id="P"><bpmn:userTask id="A">${owner('firstOf(field(coach), unit(gibtsnicht))')}</bpmn:userTask></bpmn:process></bpmn:definitions>`;
    const [m] = await deriveStatusModels(xml, { roles: [{ id: 'owner', name: 'Owner', kind: 'role' }] });
    expect(m!.issues.filter((i) => i.code === 'raci-unknown-assignee').map((i) => i.params.assignee)).toEqual(['unit(gibtsnicht)']);
  });
});

describe('Pools ohne Swimlanes', () => {
  // Zwei Pools ohne Lanes: „Autoren“ nur mit Namen, der zweite mit Gruppe aus dem Panel.
  // „Prüfen“ hat zusätzlich ein M für die Autoren an der Aufgabe.
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:raci="urn:bestadd:raci:1.0" id="D" targetNamespace="t">
  <bpmn:collaboration id="C">
    <bpmn:participant id="PoolA" name="Autoren" processRef="PA" />
    <bpmn:participant id="PoolB" name="Prüfteam" processRef="PB" raci:assignee="unit(reviewers)" />
    <bpmn:participant id="PoolC" processRef="PC" />
  </bpmn:collaboration>
  <bpmn:process id="PA"><bpmn:userTask id="Schreiben" name="Schreiben" /></bpmn:process>
  <bpmn:process id="PB">
    <bpmn:userTask id="Pruefen" name="Prüfen">
      <bpmn:extensionElements><raci:consulted><raci:role ref="Autoren" /></raci:consulted></bpmn:extensionElements>
    </bpmn:userTask>
  </bpmn:process>
  <bpmn:process id="PC"><bpmn:task id="Ablegen" name="Ablegen" /></bpmn:process>
</bpmn:definitions>`;

  it('nimmt D aus dem Pool, auch nur aus seinem Namen, und bildet eine gemeinsame Tabelle', async () => {
    const { rootElement } = await createModdle().fromXML(xml);
    const matrix = combineRaciMatrices(deriveRaciMatrices(rootElement));
    expect(matrix.columns).toEqual(['role(Autoren)', 'unit(reviewers)']);
    expect(matrix.rows.map((r) => [r.elementId, r.cells, r.responsibleFromLane])).toEqual([
      ['Schreiben', { 'role(Autoren)': ['responsible'] }, true],
      ['Pruefen', { 'unit(reviewers)': ['responsible'], 'role(Autoren)': ['consulted'] }, true],
      ['Ablegen', {}, false],
    ]);
  });

  it('prüft einen Pool ohne Lanes wie eine Lane', async () => {
    const models = await deriveStatusModels(xml);
    const laneIssues = models.flatMap((m) => m.issues).filter((i) => i.code === 'lane-without-role');
    expect(laneIssues.map((i) => i.elementId).sort()).toEqual(['PoolA', 'PoolC']);
  });
});
