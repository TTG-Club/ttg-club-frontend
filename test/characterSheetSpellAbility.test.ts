import type { SheetDocument, SheetSource } from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  addSources,
  catalogMechanicsSchema,
  createEmptySheetDocument,
  createSource,
  removeSources,
  setSourceAnswers,
} from '~character-sheet/model';

/**
 * Источник, который задаёт заклинательную характеристику.
 * @param kind - вид источника
 * @param ability - характеристика заклинаний
 */
function makeCaster(kind: SheetSource['kind'], ability: string): SheetSource {
  return createSource({
    kind,
    name: ability,
    mechanics: catalogMechanicsSchema.parse({
      spells: { spellcastingAbility: ability },
    }),
  });
}

/**
 * Пустой лист с источниками.
 * @param sources - источники
 */
function makeDocument(...sources: Array<SheetSource>): SheetDocument {
  return addSources(createEmptySheetDocument(), sources);
}

describe('заклинательная характеристика источника', () => {
  it('уходит вместе с источником', () => {
    const race = makeCaster('race', 'CHARISMA');
    const document = makeDocument(race);

    expect(document.spellcastingAbility).toBe('CHARISMA');
    expect(removeSources(document, [race.id]).spellcastingAbility).toBeNull();
  });

  it('уходит вместе с источником-родителем', () => {
    const race = createSource({ kind: 'race', name: 'Тифлинг' });

    const legacy = {
      ...makeCaster('raceFeature', 'CHARISMA'),
      parentId: race.id,
    };

    const document = removeSources(makeDocument(race, legacy), [race.id]);

    expect(document.spellcastingAbility).toBeNull();
  });

  it('переходит к оставшемуся источнику', () => {
    const race = makeCaster('race', 'CHARISMA');
    const feat = makeCaster('feat', 'WISDOM');
    const document = removeSources(makeDocument(race, feat), [race.id]);

    expect(document.spellcastingAbility).toBe('WISDOM');
  });

  it('выбранная игроком вручную остаётся', () => {
    const race = makeCaster('race', 'CHARISMA');

    const document: SheetDocument = {
      ...makeDocument(race),
      spellcastingAbility: 'INTELLIGENCE',
    };

    expect(removeSources(document, [race.id]).spellcastingAbility).toBe(
      'INTELLIGENCE',
    );
  });

  it('не меняется при снятии источника без неё', () => {
    const race = makeCaster('race', 'CHARISMA');
    const feat = createSource({ kind: 'feat', name: 'Бдительный' });
    const document = removeSources(makeDocument(race, feat), [feat.id]);

    expect(document.spellcastingAbility).toBe('CHARISMA');
  });
});

describe('заклинательная характеристика по ответу игрока', () => {
  const race = createSource({
    kind: 'race',
    name: 'Фея',
    mechanics: catalogMechanicsSchema.parse({
      choices: [
        {
          key: 'spell-ability',
          type: 'SPELLCASTING_ABILITY',
          count: 1,
          options: [{ value: 'WISDOM' }, { value: 'CHARISMA' }],
        },
      ],
    }),
  });

  /**
   * Лист с ответом на выбор характеристики.
   * @param document - лист персонажа
   * @param values - ответ
   */
  function answer(
    document: SheetDocument,
    values: Array<string>,
  ): SheetDocument {
    return setSourceAnswers(document, race.id, 'spell-ability', values);
  }

  it('меняется вместе с ответом', () => {
    const first = answer(makeDocument(race), ['WISDOM']);

    expect(first.spellcastingAbility).toBe('WISDOM');
    expect(answer(first, ['CHARISMA']).spellcastingAbility).toBe('CHARISMA');
    expect(answer(first, []).spellcastingAbility).toBeNull();
  });

  it('снимается вместе с источником', () => {
    const document = answer(makeDocument(race), ['WISDOM']);

    expect(removeSources(document, [race.id]).spellcastingAbility).toBeNull();
  });
});
