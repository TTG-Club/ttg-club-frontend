import type { SheetDocument, SheetSource } from '~character-sheet/model';

import { describe, expect, it } from 'vitest';

import {
  addSources,
  catalogMechanicsSchema,
  createSource,
  findSource,
  getSourceAbilityIncreases,
  getSourceChoices,
  RACE_ABILITY_VARIANT_CHOICE_KEY,
  setSourceAnswers,
  sheetDocumentSchema,
} from '~character-sheet/model';

/** Раса MPMM: «(а) +2 к одной и +1 к другой; (б) +1 к трём различным». */
const mechanics = catalogMechanicsSchema.parse({
  abilityBonusVariants: [
    {
      name: '+2 к одной и +1 к другой',
      abilityBonuses: [{ bonus: 2 }, { bonus: 1 }],
    },
    { abilityBonuses: [{ bonus: 1, count: 3 }] },
  ],
});

function setup(): { document: SheetDocument; race: SheetSource } {
  const race = createSource({ kind: 'race', name: 'Раса', mechanics });

  return {
    document: addSources(sheetDocumentSchema.parse({}), [race]),
    race,
  };
}

function current(document: SheetDocument, race: SheetSource): SheetSource {
  const source = findSource(document, race.id);

  if (!source) {
    throw new Error('Источник пропал');
  }

  return source;
}

describe('варианты повышения характеристик расы', () => {
  it('сначала предлагается только выбор варианта', () => {
    const { document, race } = setup();
    const choices = getSourceChoices(current(document, race), 1);

    expect(choices.map((choice) => choice.key)).toEqual([
      RACE_ABILITY_VARIANT_CHOICE_KEY,
    ]);

    expect(choices[0]?.options.map((option) => option.label)).toEqual([
      '+2 к одной и +1 к другой',
      '+1 ×3',
    ]);
  });

  it('вариант (а): +2 и +1 к разным характеристикам', () => {
    const { document, race } = setup();

    const picked = setSourceAnswers(
      document,
      race.id,
      RACE_ABILITY_VARIANT_CHOICE_KEY,
      ['variant:0'],
    );

    const [, plusTwo, plusOne] = getSourceChoices(current(picked, race), 1);

    expect(plusTwo?.abilityBonus?.bonus).toBe(2);
    expect(plusOne?.abilityBonus?.bonus).toBe(1);

    const answered = setSourceAnswers(
      setSourceAnswers(picked, race.id, plusTwo?.key ?? '', ['STRENGTH']),
      race.id,
      plusOne?.key ?? '',
      ['CONSTITUTION'],
    );

    expect(getSourceAbilityIncreases(current(answered, race))).toEqual({
      STRENGTH: 2,
      CONSTITUTION: 1,
    });
  });

  it('смена варианта сбрасывает ответы прежнего', () => {
    const { document, race } = setup();

    const first = setSourceAnswers(
      document,
      race.id,
      RACE_ABILITY_VARIANT_CHOICE_KEY,
      ['variant:0'],
    );

    const [, plusTwo] = getSourceChoices(current(first, race), 1);

    const answered = setSourceAnswers(first, race.id, plusTwo?.key ?? '', [
      'STRENGTH',
    ]);

    const switched = setSourceAnswers(
      answered,
      race.id,
      RACE_ABILITY_VARIANT_CHOICE_KEY,
      ['variant:1'],
    );

    expect(getSourceAbilityIncreases(current(switched, race))).toEqual({});

    const [, three] = getSourceChoices(current(switched, race), 1);

    expect(three?.count).toBe(3);

    const final = setSourceAnswers(switched, race.id, three?.key ?? '', [
      'DEXTERITY',
      'WISDOM',
      'CHARISMA',
    ]);

    expect(getSourceAbilityIncreases(current(final, race))).toEqual({
      DEXTERITY: 1,
      WISDOM: 1,
      CHARISMA: 1,
    });
  });

  it('у черты варианты расы не применяются', () => {
    const feat = createSource({ kind: 'feat', name: 'Черта', mechanics });

    expect(getSourceChoices(feat, 1)).toEqual([]);
  });
});
