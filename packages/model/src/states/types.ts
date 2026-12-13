export type IssueSeverity = 'error' | 'warning';

export type IssueCode =
  | 'multiple-process-objects'
  | 'reference-without-state'
  | 'start-event-state'
  | 'unknown-state'
  | 'label-state-mismatch'
  | 'state-only-in-label'
  | 'input-state-never-set'
  // Eingangsstatus an der ersten Aktivität.
  | 'multiple-entry-states'
  | 'state-key-conflict'
  | 'raci-missing-responsible'
  | 'raci-multiple-responsible'
  | 'raci-multiple-accountable'
  | 'raci-unknown-assignee'
  | 'raci-forbidden-assignee'
  | 'raci-unknown-field'
  | 'lane-without-role'
  | 'lane-uses-pool-role'
  | 'multi-instance-single-responsible'
  | 'task-without-service'
  | 'multiple-none-start-events'
  | 'service-task-without-action'
  | 'multiple-actions'
  | 'flow-without-condition'
  | 'conditional-flows-without-default'
  | 'unknown-result-condition'
  | 'either-or-at-task'
  | 'result-condition-at-task'
  // Wahl des Bearbeiters am Gateway.
  | 'choice-without-name'
  | 'choice-not-after-user-task'
  | 'choice-mixed'
  | 'unknown-choice-condition'
  | 'unknown-rule-kind'
  | 'rule-kind-not-allowed'
  | 'script-task-with-script'
  | 'script-task-without-action'
  | 'internal-action-not-on-script-task'
  // Timer bis zur Fälligkeit.
  | 'due-timer-unknown-source'
  | 'due-timer-at-start'
  | 'due-timer-activity-not-boundary'
  | 'due-timer-multi-instance'
  | 'due-timer-with-value'
  | 'due-timer-without-date'
  // Kanal des Startereignisses.
  | 'start-channel-not-start'
  | 'start-channel-unknown'
  | 'start-channel-without-message'
  | 'start-channel-duplicate'
  // Planwerte für Durchlaufzeit und Personalbedarf; nur Hinweise, nur wenn die Planwerte eingeschaltet sind.
  | 'invalid-planning-value'
  | 'gateway-without-probabilities'
  | 'probabilities-not-100'
  | 'accountable-without-effort'
  | 'boundary-without-probability'
  | 'task-without-value-class'
  // Prozess- und Schnittstellensymbole an Start- und Endereignissen; nur Hinweise.
  | 'interface-without-type'
  | 'customer-without-expectation'
  | 'symbol-not-connected'
  | 'symbol-invalid-connection'
  | 'data-at-start-or-end'
  // Unterlagen an Aktivitäten; nur Hinweise.
  | 'document-not-input'
  | 'document-without-ref'
  | 'document-ref-and-href'
  | 'legacy-links-attribute';

/**
 * Ein Verstoß gegen die Modellierregeln. Enthält nur Code und Parameter;
 * den Text in der Sprache der Person erzeugt die Anzeige.
 */
export interface ModelIssue {
  code: IssueCode;
  severity: IssueSeverity;
  elementId?: string;
  /** Werte für die Platzhalter der Meldung, z. B. `element`, `state`. */
  params: Record<string, string>;
}

/**
 * Ein Schritt, nach dessen Abschluss sich der Status des Vorgangs ändert
 * oder an dem ein Status dokumentiert ist.
 */
export interface StatusChange {
  /** ID der Aktivität oder des Ereignisses im Modell. */
  elementId: string;
  elementName?: string;
  elementType: string;
  /**
   * Schlüssel der Status, die der Schritt beim Abschluss setzen kann. Leer = Status bleibt.
   * Mehr als einer = alternative Ergebnisse; die bearbeitende Person wählt einen davon.
   */
  outputs: string[];
  /**
   * Eigener Text eines Ergebnisses für die Auswahl beim Abschluss (`bestadd:resultLabel`), je Statusschlüssel.
   * Fehlt er, zeigt die Auswahl den Namen des Status.
   */
  outputLabels?: Record<string, ResultLabel>;
  /**
   * Regel-Kennzeichen an der Ausgabe auf „Prozess“ (`bestadd:rules` an der `dataOutputAssociation`), je
   * Statusschlüssel: Regeln, die nur für dieses Ergebnis gelten.
   */
  outputRules?: Record<string, { kinds: string[]; description?: string }>;
  /**
   * Eingangsstatus: Status aus der Input-Verknüpfung von „Prozess“, wenn der Schritt die erste Aktivität
   * nach einem Startereignis ist. Er gilt, sobald der Schritt beginnt.
   */
  entryStatus?: string;
  /** Schlüssel der Status aus Input-Verknüpfungen an allen anderen Schritten. Nur Dokumentation, steuert nichts. */
  documentedInputs: string[];
}

/** Text eines Ergebnisses in der Auswahl: in der Hauptsprache und übersetzt. */
export interface ResultLabel {
  label: string;
  translations: Record<string, string>;
}

/**
 * Die abgeleiteten Status eines Vorgangs. Er gehört zu einer Kollaboration (auch mit mehreren Pools)
 * oder zu einem Prozess ohne Pool.
 */
export interface StatusModel {
  /** ID der Kollaboration, sonst des Prozesses. */
  processId: string;
  /** Name der Kollaboration (bei einem Pool ersatzweise des Prozesses), sonst des Prozesses. */
  processName?: string;
  /** IDs der Prozesse (Pools), die zu diesem Vorgang gehören. */
  processIds: string[];
  /** Das Datenobjekt „Prozess“, das den Status trägt. */
  dataObjectId?: string;
  dataObjectName?: string;
  /** Hauptsprache des Modells; in ihr stehen `name` und `documentation`. */
  language: string;
  /** Technische Schlüssel aller Status in der Reihenfolge ihres ersten Auftretens im Modell. */
  statuses: string[];
  /** Angezeigter Name je Schlüssel in der Hauptsprache; aus der Statustabelle, sonst aus dem Modell. */
  statusNames: Record<string, string>;
  /** Übersetzte Namen je Schlüssel und Sprache, z. B. `{ in_review: { en: 'In review' } }`. */
  statusTranslations: Record<string, Record<string, string>>;
  /**
   * Mögliche Anfangsstatus: je Startereignis der Eingangsstatus der ersten Aktivität, sonst die Status
   * der ersten Aktivität mit Output auf „Prozess“. Bis dahin hat der Vorgang keinen Status.
   */
  initialStatuses: string[];
  /** IDs der Aktivitäten, die den Anfangsstatus setzen (je Startereignis die erste mit Eingangsstatus oder Output auf „Prozess“). */
  initialActivities: string[];
  changes: StatusChange[];
  issues: ModelIssue[];
}

/** Ein Element des BPMN-Objektbaums, wie bpmn-moddle es liefert. */
export interface ModdleElement {
  $type: string;
  id?: string;
  name?: string;
  [key: string]: unknown;
}

/** Der Teil der bpmn-moddle-Schnittstelle, den bestbpmn nutzt. */
export interface Moddle {
  fromXML(
    xml: string,
  ): Promise<{ rootElement: ModdleElement; warnings: Error[]; elementsById: Record<string, ModdleElement> }>;
  toXML(element: ModdleElement, options?: Record<string, unknown>): Promise<{ xml: string }>;
  create(type: string, attrs?: Record<string, unknown>): ModdleElement;
}
