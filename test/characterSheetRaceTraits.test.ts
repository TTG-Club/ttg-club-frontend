import { describe, expect, it } from 'vitest';

import { parseRaceTraits } from '~character-sheet/model';

/** Пункт карточки расы 2014. */
function entry(id: number, name: string, feature: boolean) {
  return {
    id,
    name,
    description: [`Текст «${name}».`],
    feature,
  };
}

describe('умения расы из карточки', () => {
  it('берутся только пункты с флагом feature, справочные разделы — нет', () => {
    const traits = parseRaceTraits({
      features: [
        entry(1, 'Увеличение характеристик', false),
        entry(2, 'Возраст', false),
        entry(3, 'Прирожденный атлет', true),
        entry(4, 'Выносливость камня', true),
        entry(5, 'Имена', false),
      ],
      skills: [],
    });

    expect(traits.map((trait) => trait.name)).toEqual([
      'Прирожденный атлет',
      'Выносливость камня',
    ]);

    expect(traits[0]).toEqual({
      id: '3',
      name: 'Прирожденный атлет',
      description: ['Текст «Прирожденный атлет».'],
    });
  });

  it('у разновидности умения основной расы и свои, без повторов', () => {
    const traits = parseRaceTraits({
      features: [entry(20, 'Владение доспехами дварфов', true)],
      skills: [
        entry(10, 'Тёмное зрение', true),
        entry(11, 'Дварфская устойчивость', true),
        entry(20, 'Владение доспехами дварфов', true),
        entry(12, 'Имена', false),
      ],
    });

    expect(traits.map((trait) => trait.name)).toEqual([
      'Тёмное зрение',
      'Дварфская устойчивость',
      'Владение доспехами дварфов',
    ]);
  });

  it('у карточки разновидности умения основной расы без номера и с флагом opened', () => {
    const description = ['Текст.'];

    const traits = parseRaceTraits({
      features: [entry(20, 'Дварфская выдержка', true)],
      skills: [
        { name: 'Возраст', description },
        { name: 'Тёмное зрение', description, opened: true },
        { name: 'Дварфская выдержка', description, opened: true },
      ],
    });

    expect(traits.map(({ id, name }) => [id, name])).toEqual([
      ['тёмное зрение', 'Тёмное зрение'],
      ['дварфская выдержка', 'Дварфская выдержка'],
    ]);
  });

  it('битый ответ даёт пустой список', () => {
    expect(parseRaceTraits(null)).toEqual([]);
    expect(parseRaceTraits({ features: [{ name: 1 }] })).toEqual([]);
  });
});
