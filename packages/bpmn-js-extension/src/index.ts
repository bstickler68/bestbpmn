/// <reference path="./properties-panel.d.ts" />
import { bestaddModdle, raciModdle } from '@bestbpmn/model';
import { AttributeCommands } from './attributes';
import { DocumentCommands } from './documents';
import DocumentPropertiesProvider from './DocumentPropertiesProvider';
import DueTimerPropertiesProvider from './DueTimerPropertiesProvider';
import AttributesPropertiesProvider from './AttributesPropertiesProvider';
import ConditionPropertiesProvider from './ConditionPropertiesProvider';
import GatewayOverlays from './GatewayOverlays';
import ElementNavigation from './ElementNavigation';
import LaneBehavior from './LaneBehavior';
import LanePropertiesProvider from './LanePropertiesProvider';
import ProcessObjectBehavior from './ProcessObjectBehavior';
import { ProcessNameBehavior } from './processRoot';
import ProcessRootPropertiesProvider from './ProcessRootPropertiesProvider';
import ReadOnlyIdsProvider from './ReadOnlyIdsProvider';
import ServiceOverlays from './ServiceOverlays';
import StartChannelPropertiesProvider from './StartChannelPropertiesProvider';
import StatusCheck from './StatusCheck';
import StatusPropertiesProvider from './StatusPropertiesProvider';
import { RaciCommands } from './raci';
import { RuleCommands } from './rules';
import RuleOverlays from './RuleOverlays';
import RulesPropertiesProvider from './RulesPropertiesProvider';
import { TimingCommands } from './timing';
import TimingPropertiesProvider from './TimingPropertiesProvider';
import RaciPropertiesProvider from './RaciPropertiesProvider';
import SymbolPropertiesProvider from './SymbolPropertiesProvider';
import SymbolRenderer from './SymbolRenderer';
import { SymbolBehavior, SymbolRules, SymbolTools } from './SymbolTools';
import { TranslationCommands } from './translations';
import TranslationsPropertiesProvider from './TranslationsPropertiesProvider';

/** bpmn-js-Erweiterung von bestbpmn. Einbinden über `additionalModules`. */
export const bestbpmnModule = {
  __init__: [
    'bestbpmnProcessObject',
    'bestbpmnLane',
    'bestbpmnProcessName',
    'bestbpmnStatusCheck',
    'bestbpmnAttributeCommands',
    'bestbpmnDocumentCommands',
    'bestbpmnTranslationCommands',
    'bestbpmnRaciCommands',
    'bestbpmnServiceOverlays',
    'bestbpmnRuleCommands',
    'bestbpmnTimingCommands',
    'bestbpmnRuleOverlays',
    'bestbpmnGatewayOverlays',
    'bestbpmnSymbolRenderer',
    'bestbpmnSymbolRules',
    'bestbpmnSymbolBehavior',
    'bestbpmnSymbolTools',
  ],
  bestbpmnNavigation: ['type', ElementNavigation],
  bestbpmnProcessObject: ['type', ProcessObjectBehavior],
  bestbpmnLane: ['type', LaneBehavior],
  bestbpmnProcessName: ['type', ProcessNameBehavior],
  bestbpmnStatusCheck: ['type', StatusCheck],
  bestbpmnAttributeCommands: ['type', AttributeCommands],
  // Unterlagen an Datenobjekten.
  bestbpmnDocumentCommands: ['type', DocumentCommands],
  bestbpmnTranslationCommands: ['type', TranslationCommands],
  bestbpmnRaciCommands: ['type', RaciCommands],
  bestbpmnServiceOverlays: ['type', ServiceOverlays],
  bestbpmnRuleCommands: ['type', RuleCommands],
  bestbpmnTimingCommands: ['type', TimingCommands],
  bestbpmnRuleOverlays: ['type', RuleOverlays],
  bestbpmnGatewayOverlays: ['type', GatewayOverlays],
  // Prozess- und Schnittstellensymbole an Start- und Endereignissen.
  bestbpmnSymbolRenderer: ['type', SymbolRenderer],
  bestbpmnSymbolRules: ['type', SymbolRules],
  bestbpmnSymbolBehavior: ['type', SymbolBehavior],
  bestbpmnSymbolTools: ['type', SymbolTools],
};

/**
 * Status, Lanes und RACI, Übersetzungen, Zusatzattribute, Bedingungen an Sequenzflüssen und Regel-Kennzeichen
 * im Eigenschaftenpanel.
 * Setzt `BpmnPropertiesPanelModule` aus bpmn-js-properties-panel voraus.
 */
export const bestbpmnPropertiesProviderModule = {
  __init__: [
    'bestbpmnStatusProvider',
    'bestbpmnLaneProvider',
    'bestbpmnProcessRootProvider',
    'bestbpmnRaciProvider',
    'bestbpmnTranslationsProvider',
    'bestbpmnAttributesProvider',
    'bestbpmnReadOnlyIdsProvider',
    'bestbpmnConditionProvider',
    'bestbpmnRulesProvider',
    'bestbpmnTimingProvider',
    'bestbpmnSymbolProvider',
    'bestbpmnDocumentProvider',
    'bestbpmnDueTimerProvider',
    'bestbpmnStartChannelProvider',
  ],
  bestbpmnStatusProvider: ['type', StatusPropertiesProvider],
  bestbpmnLaneProvider: ['type', LanePropertiesProvider],
  bestbpmnProcessRootProvider: ['type', ProcessRootPropertiesProvider],
  bestbpmnRaciProvider: ['type', RaciPropertiesProvider],
  bestbpmnTranslationsProvider: ['type', TranslationsPropertiesProvider],
  bestbpmnAttributesProvider: ['type', AttributesPropertiesProvider],
  bestbpmnReadOnlyIdsProvider: ['type', ReadOnlyIdsProvider],
  bestbpmnConditionProvider: ['type', ConditionPropertiesProvider],
  bestbpmnRulesProvider: ['type', RulesPropertiesProvider],
  bestbpmnTimingProvider: ['type', TimingPropertiesProvider],
  bestbpmnSymbolProvider: ['type', SymbolPropertiesProvider],
  bestbpmnDocumentProvider: ['type', DocumentPropertiesProvider],
  // Timer bis zur Fälligkeit.
  bestbpmnDueTimerProvider: ['type', DueTimerPropertiesProvider],
  // Startkanal am Startereignis.
  bestbpmnStartChannelProvider: ['type', StartChannelPropertiesProvider],
};

/** moddle-Erweiterungen, die der Modellierer kennen muss. */
export const bestbpmnModdleExtensions = { raci: raciModdle, bestadd: bestaddModdle };

export { STATUS_CHANGED } from './StatusCheck';
export { default as ElementNavigation, navigationGroup, type NavigationGroup, type NavigationPosition } from './ElementNavigation';
export { UPDATE_ATTRIBUTE, type BestbpmnConfig } from './attributes';
export { translateModule, resolveI18n } from './i18n';
export { UPDATE_RACI } from './raci';
export { CONVERT_LEGACY_LINKS, SET_DOCUMENT } from './documents';
export type { DocumentCommands } from './documents';
export { UPDATE_RULES } from './rules';
export { parseOccurrenceInput, SET_ANNUAL_OCCURRENCE, UPDATE_TIMING } from './timing';
export { UPDATE_TRANSLATION } from './translations';
export { fileNameFor, modelName, singleParticipant } from './processRoot';
export type { default as StatusCheck } from './StatusCheck';
export type { default as ServiceOverlays } from './ServiceOverlays';
