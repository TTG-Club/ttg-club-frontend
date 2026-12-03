import type { ActiveEffect } from '~active-effects/model';
import type { SheetDocument, SheetResource } from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  createEmptySheetDocument,
  createSource,
  getSheetStats,
  isSourceEffectActive,
  sheetDocumentSchema,
  sheetResourceSchema,
  toggleSourceEffect,
} from '~character-sheet/model';

/**
 * Эффект умения с прибавкой к КД.
 * @param patch - изменённые поля
 */
function makeEffect(patch: Partial<ActiveEffect>): ActiveEffect {
  return {
    id: 'effect',
    name: 'Эффект',
    description: '',
    disabled: false,
    origin: 'feature',
    transfer: true,
    duration: { type: 'permanent' },
    changes: [{ key: 'armorClass', mode: 'add', value: '2', priority: 20 }],
    flags: [],
    ...patch,
  };
}

const RAGE = makeEffect({
  id: 'rage',
  name: 'Ярость',
  activation: { mode: 'toggle', counter: 'rage' },
  changes: [],
  flags: ['resistance.bludgeoning'],
});

/**
 * Ресурс «Ярость» источника.
 * @param sourceId - источник
 * @param used - потрачено
 */
function makeRageResource(sourceId: string, used: number): SheetResource {
  return sheetResourceSchema.parse({
    id: 'rage-resource',
    name: 'Ярость',
    max: 2,
    used,
    reset: 'LONG',
    sourceId,
    counterKey: 'rage',
  });
}

/**
 * Лист с одним умением и его эффектами.
 * @param effects - эффекты умения
 * @param used - потрачено ярости
 */
function makeDocument(effects: Array<ActiveEffect>, used = 0): SheetDocument {
  const source = createSource({
    kind: 'classFeature',
    name: 'Ярость',
    activeEffects: effects,
  });

  return {
    ...createEmptySheetDocument(),
    sources: [source],
    resources: [makeRageResource(source.id, used)],
  };
}

/**
 * Идентификатор единственного источника листа.
 * @param document - лист
 */
function sourceIdOf(document: SheetDocument): string {
  return document.sources[0]?.id ?? '';
}

describe('эффекты умений: включение', () => {
  it('постоянный эффект действует, выключение его снимает', () => {
    const document = makeDocument([makeEffect({})]);
    const armorClass = getSheetStats(document).armorClass;

    const { document: toggled } = toggleSourceEffect(
      document,
      sourceIdOf(document),
      'effect',
    );

    expect(getSheetStats(toggled).armorClass).toBe(armorClass - 2);
    expect(toggled.sources[0]?.disabledEffects).toEqual(['effect']);
  });

  it('эффект с включением лежит выключенным и не действует', () => {
    const document = makeDocument([RAGE]);
    const [source] = document.sources;

    expect(source && isSourceEffectActive(source, RAGE)).toBe(false);

    expect(getSheetStats(document).flags.has('resistance.bludgeoning')).toBe(
      false,
    );
  });

  it('включение тратит счётчик и даёт эффект', () => {
    const document = makeDocument([RAGE]);

    const { document: toggled, shortage } = toggleSourceEffect(
      document,
      sourceIdOf(document),
      'rage',
    );

    expect(shortage).toBeNull();
    expect(toggled.resources[0]?.used).toBe(1);
    expect(toggled.sources[0]?.enabledEffects).toEqual(['rage']);

    expect(getSheetStats(toggled).flags.has('resistance.bludgeoning')).toBe(
      true,
    );
  });

  it('выключение не возвращает счётчик', () => {
    const document = makeDocument([RAGE]);
    const sourceId = sourceIdOf(document);
    const enabled = toggleSourceEffect(document, sourceId, 'rage').document;
    const disabled = toggleSourceEffect(enabled, sourceId, 'rage').document;

    expect(disabled.resources[0]?.used).toBe(1);
    expect(disabled.sources[0]?.enabledEffects).toEqual([]);

    expect(getSheetStats(disabled).flags.has('resistance.bludgeoning')).toBe(
      false,
    );
  });

  it('счётчик кончился — эффект не включается', () => {
    const document = makeDocument([RAGE], 2);

    const { document: toggled, shortage } = toggleSourceEffect(
      document,
      sourceIdOf(document),
      'rage',
    );

    expect(toggled).toBe(document);
    expect(shortage).toMatchObject({ amount: 1, remaining: 0 });
  });

  it('выключенный в справочнике эффект без счётчика включается бесплатно', () => {
    const document = makeDocument([makeEffect({ disabled: true })]);
    const armorClass = getSheetStats(document).armorClass;

    const { document: toggled } = toggleSourceEffect(
      document,
      sourceIdOf(document),
      'effect',
    );

    expect(getSheetStats(toggled).armorClass).toBe(armorClass + 2);
    expect(toggled.resources[0]?.used).toBe(0);
  });

  it('старый лист без списка включённых читается', () => {
    const parsed = sheetDocumentSchema.parse({
      sources: [{ id: 'source', kind: 'classFeature', name: 'Ярость' }],
    });

    expect(parsed.sources[0]?.enabledEffects).toEqual([]);
  });
});
