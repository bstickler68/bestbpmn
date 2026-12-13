import { describe, expect, it } from 'vitest';
import { checkStartChannels, createModdle, readChannel } from '../src/index.js';

const model = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bestadd="urn:bestadd:schema:1.0" id="D" targetNamespace="t">
  <bpmn:message id="M1" name="Portal" />
  <bpmn:process id="P" isExecutable="true">${body}</bpmn:process>
</bpmn:definitions>`;

const issues = async (body: string) => {
  const { rootElement } = await createModdle().fromXML(model(body));
  const process = (rootElement as any).rootElements.find((e: any) => e.$type === 'bpmn:Process');
  return checkStartChannels(process.flowElements).map((i) => `${i.code}@${i.elementId}`);
};

describe('Startkanal', () => {
  it('liest den Kanal und prüft Nachricht, Wert und Doppelte', async () => {
    const { elementsById } = await createModdle().fromXML(model('<bpmn:startEvent id="S" bestadd:channel="portal"><bpmn:messageEventDefinition messageRef="M1" /></bpmn:startEvent>'));
    expect(readChannel(elementsById.S as any)).toBe('portal');
    expect(await issues('<bpmn:startEvent id="S" bestadd:channel="portal"><bpmn:messageEventDefinition messageRef="M1" /></bpmn:startEvent>')).toEqual([]);
    expect(await issues('<bpmn:startEvent id="S" bestadd:channel="portal" />')).toEqual(['start-channel-without-message@S']);
    expect(await issues('<bpmn:startEvent id="S" bestadd:channel="fax" />')).toEqual(['start-channel-unknown@S']);
    expect(await issues('<bpmn:startEvent id="A" bestadd:channel="mail" /><bpmn:startEvent id="B" bestadd:channel="mail" />')).toEqual(['start-channel-duplicate@B']);
    expect(await issues('<bpmn:startEvent id="A" /><bpmn:startEvent id="B" bestadd:channel="internal" />')).toEqual([]);
  });
});
