import { describe, expect, it } from 'vitest';

import { classifyLinkMarker } from '~workshop/markup-editor/tiptap/link-markers';
import {
  archetypeFormSchema,
  bookFormSchema,
  CLASS_EDITOR_TAB,
  CLASS_FIELD_TABS,
  classFormSchema,
  createArchetypeForm,
  createArmorForm,
  createBackgroundForm,
  createBookForm,
  createClassForm,
  createClassTableColumn,
  createCreatureForm,
  createFeatForm,
  createGodForm,
  createItemForm,
  createMagicItemForm,
  createOptionForm,
  createRaceForm,
  createRuleForm,
  createScreenForm,
  createSpellForm,
  createWeaponForm,
  CREATURE_FIELD_TABS,
  describeHtmlProblem,
  extractFormula,
  findFreePersonalizationType,
  getArchetypeEditRoute,
  getArchetypePayload,
  getArmorPayload,
  getBackgroundPayload,
  getBackgroundSkills,
  getBaseItemUrl,
  getBookPayload,
  getClassPayload,
  getCreatureHits,
  getCreaturePayload,
  getDefaultSubclassLevel,
  getFeatPayload,
  getGodPayload,
  getHtmlValidityMessage,
  getItemPayload,
  getMagicItemPayload,
  getOptionPayload,
  getRacePayload,
  getRequirementText,
  getScreenPayload,
  getScreenReferenceRoute,
  getSpellPayload,
  getSpellSchoolValue,
  getWeaponPayload,
  getWorkshopEditRoute,
  getWorkshopErrorIndexes,
  getWorkshopFieldTab,
  getWorkshopSlug,
  mergeSubclassLinks,
  parseBaseItemOptions,
  parseBookCover,
  parseBookSources,
  parseFilterGroups,
  parseRaceParentOptions,
  parseRevisions,
  parseSavedEntry,
  parseSpellLinkOptions,
  parseSpellLinks,
  parseSpellTime,
  parseWorkshopArchetype,
  parseWorkshopArmor,
  parseWorkshopBackground,
  parseWorkshopBook,
  parseWorkshopClass,
  parseWorkshopCreature,
  parseWorkshopFeat,
  parseWorkshopGod,
  parseWorkshopItem,
  parseWorkshopMagicItem,
  parseWorkshopOption,
  parseWorkshopRace,
  parseWorkshopRule,
  parseWorkshopScreen,
  parseWorkshopSpell,
  parseWorkshopWeapon,
  shiftIndexesAfterRemoval,
  splitList,
  weaponFormSchema,
} from '~workshop/model';

const SPELL = {
  id: 7,
  name: { rus: 'Огненный снаряд', eng: 'Fire Bolt' },
  level: 0,
  school: 'воплощение',
  components: { v: true, s: true, m: 'щепотка серы' },
  time: '1 действие',
  range: '120 футов',
  duration: 'Мгновенная',
  description: ['Урон {@roll 1к10}.'],
  source: { shortName: 'PHB', name: 'Книга игрока' },
};

describe('мастерская', () => {
  it('строит адрес правки из английского названия', () => {
    expect(getWorkshopSlug(' Fire  Bolt ')).toBe('Fire_Bolt');
    expect(getWorkshopSlug('Eldritch Blast', true)).toBe('eldritch_blast');

    expect(getWorkshopEditRoute('spells', 'Fire_Bolt')).toBe(
      '/workshop/spells/Fire_Bolt/edit',
    );
  });

  it('отбрасывает битые ревизии поштучно', () => {
    expect(
      parseRevisions([
        {
          revision: 3,
          operation: 'UPDATE',
          username: 'magistrus',
          createdAt: '2026-10-20T10:00:00Z',
        },
        { revision: 2, operation: 'MERGE' },
      ]),
    ).toEqual([
      {
        revision: 3,
        operation: 'UPDATE',
        username: 'magistrus',
        createdAt: '2026-10-20T10:00:00Z',
      },
    ]);
  });

  it('подписывает книги аббревиатурой', () => {
    expect(
      parseBookSources([
        { name: { rus: 'Бестиарий' }, source: { shortName: 'MM' } },
        { name: { rus: 'Без источника' } },
      ]),
    ).toEqual([{ label: 'Бестиарий [MM]', value: 'MM' }]);
  });
});

describe('время накладывания заклинания', () => {
  it.each([
    ['1 действие', { number: 1, unit: 'ACTION', condition: '' }],
    ['1 бонусное действие', { number: 1, unit: 'BONUS', condition: '' }],
    ['10 минут', { number: 10, unit: 'MINUTE', condition: '' }],
    ['8 часов', { number: 8, unit: 'HOUR', condition: '' }],
    ['24 часа', { number: 24, unit: 'HOUR', condition: '' }],
    ['при попадании', { number: 1, unit: 'ON_HIT', condition: '' }],
    [
      '1 реакция, которую вы совершаете, когда падаете ',
      {
        number: 1,
        unit: 'REACTION',
        condition: 'которую вы совершаете, когда падаете',
      },
    ],
    ['1 действие или 8 часов', { number: 1, unit: 'ACTION', condition: '' }],
    [
      '1 реакция, когда вы или союзник падаете',
      {
        number: 1,
        unit: 'REACTION',
        condition: 'когда вы или союзник падаете',
      },
    ],
  ])('разбирает «%s»', (time, expected) => {
    expect(parseSpellTime(time)).toEqual(expected);
  });

  it('незнакомое время даёт время нового заклинания', () => {
    expect(parseSpellTime('мгновенно')).toEqual({
      number: 1,
      unit: 'ACTION',
      condition: '',
    });
  });
});

describe('форма заклинания', () => {
  it('заполняется записью справочника', () => {
    const form = createSpellForm(parseWorkshopSpell(SPELL));

    expect(form).toMatchObject({
      name: 'Огненный снаряд',
      englishName: 'Fire Bolt',
      school: 'EVOCATION',
      verbalComponent: true,
      somaticComponent: true,
      materialComponent: 'щепотка серы',
      timeNumber: 1,
      timeUnit: 'ACTION',
      range: '120 футов',
      description: ['Урон {@roll 1к10}.'],
      upper: [],
    });
  });

  it('новое заклинание — воплощение, действие', () => {
    expect(createSpellForm()).toMatchObject({
      school: 'EVOCATION',
      timeNumber: 1,
      timeUnit: 'ACTION',
      level: 0,
    });

    expect(getSpellSchoolValue('неизвестная')).toBe('EVOCATION');
  });

  it('не отправляет пустые необязательные поля', () => {
    const payload = getSpellPayload(createSpellForm(), '');

    expect(payload.source).toBeUndefined();
    expect(payload.upper).toBeUndefined();
    expect(payload.materialComponent).toBeUndefined();
    expect(getSpellPayload(createSpellForm(), 'PHB').source).toBe('PHB');
  });

  it('отправляет связи, только если они загружены', () => {
    const links = {
      classIds: [1],
      subclasses: [{ archetypeId: 2, level: 3 }],
      raceIds: [],
    };

    expect(getSpellPayload(createSpellForm(), '')).not.toHaveProperty(
      'classIds',
    );

    expect(getSpellPayload(createSpellForm(), '', links)).toMatchObject(links);
  });

  it('берёт типы урона для фильтра из записи и отправляет их', () => {
    const spell = parseWorkshopSpell({ ...SPELL, damageType: ['FAIR'] });
    const form = createSpellForm(spell);

    expect(form.damageType).toEqual(['FAIR']);
    expect(getSpellPayload(form, '').damageType).toEqual(['FAIR']);
  });

  it('не трогает типы урона, если сервер их не прислал', () => {
    const spell = parseWorkshopSpell(SPELL);

    expect(spell.damageType).toBeNull();

    expect(
      getSpellPayload(createSpellForm(spell), '', undefined, false).damageType,
    ).toBeUndefined();
  });

  it('уровень нового подкласса берёт по кругу заклинания', () => {
    const subclass = {
      id: 1,
      name: 'Домен жизни',
      englishName: 'Life Domain',
      classId: 4,
      className: 'Жрец',
      spellLevelType: 'CLASS_LEVEL',
    };

    expect(getDefaultSubclassLevel(3, subclass)).toBe(5);
    expect(getDefaultSubclassLevel(0, subclass)).toBe(1);

    expect(
      getDefaultSubclassLevel(4, {
        ...subclass,
        spellLevelType: 'SPELL_LEVEL',
      }),
    ).toBe(4);
  });

  it('разбирает связи и списки для выбора', () => {
    expect(parseSpellLinks({ classIds: [1, 2] })).toEqual({
      classIds: [1, 2],
      subclasses: [],
      raceIds: [],
    });

    expect(
      parseSpellLinkOptions({
        classes: [{ id: 1, name: 'Бард', englishName: 'Bard', source: null }],
        subclasses: [],
        races: [{ id: 2, name: 'Дроу', parentName: 'Эльф', source: 'PHB' }],
      }),
    ).toEqual({
      classes: [
        { id: 1, name: 'Бард', englishName: 'Bard', source: undefined },
      ],
      subclasses: [],
      races: [
        {
          id: 2,
          name: 'Дроу',
          englishName: '',
          parentName: 'Эльф',
          source: 'PHB',
        },
      ],
    });
  });

  it('после выбора подклассов сохраняет уровни и добавляет новые', () => {
    const subclasses = [1, 2, 3].map((id) => ({
      id,
      name: `Подкласс ${id}`,
      englishName: '',
      classId: 4,
      className: 'Жрец',
      spellLevelType: 'CLASS_LEVEL',
    }));

    expect(
      mergeSubclassLinks(
        [
          { archetypeId: 1, level: 7 },
          { archetypeId: 2, level: 3 },
        ],
        [3, 2],
        2,
        subclasses,
      ),
    ).toEqual([
      { archetypeId: 2, level: 3 },
      { archetypeId: 3, level: 3 },
    ]);
  });
});

describe('hTML-редактор', () => {
  it('достаёт формулу из выделения', () => {
    expect(extractFormula('урон 2к6 + 1 огнём')).toBe('2к6 + 1');
    expect(extractFormula('без формулы')).toBe('');
  });

  it('описывает ошибку разметки', () => {
    const problem = {
      message: 'Ссылка внутри ссылки',
      start: 0,
      end: 3,
      context: 'Огненный шар',
    };

    expect(describeHtmlProblem(problem)).toBe(
      'Ссылка внутри ссылки — рядом с «Огненный шар»',
    );

    expect(getHtmlValidityMessage([problem])).toContain('ссылка внутри ссылки');

    expect(getHtmlValidityMessage([])).toBe('');
  });
});

describe('общее мастерской', () => {
  it('понимает ответ сохранения справочника и богов', () => {
    expect(parseSavedEntry({ name: { rus: 'А', eng: 'Alert' } })).toEqual({
      englishName: 'Alert',
    });

    expect(parseSavedEntry({ englishName: 'Tyr' })).toEqual({
      englishName: 'Tyr',
    });
  });

  it('берёт списки из групп фильтров', () => {
    const groups = parseFilterGroups({
      other: [
        { key: 'pantheon', values: [{ key: 3, label: 'Фаэрун' }] },
        { key: 'rank', values: [{ key: 'GREATER', label: 'Высший' }] },
      ],
    });

    expect(groups.get('pantheon')).toEqual([{ label: 'Фаэрун', value: '3' }]);
    expect(groups.get('rank')).toEqual([{ label: 'Высший', value: 'GREATER' }]);
    expect(parseFilterGroups(null).size).toBe(0);
  });

  it('разбирает требования и списки', () => {
    expect(getRequirementText('Нет')).toBe('');
    expect(getRequirementText(' Сила 13 ')).toBe('Сила 13');
    expect(splitList(' Общий, , Эльфийский ')).toEqual(['Общий', 'Эльфийский']);
  });
});

describe('редактор черт', () => {
  const FEAT = {
    id: 3,
    name: { rus: 'Бдительный', eng: 'Alert' },
    requirements: 'Нет',
    abilities: ['DEXTERITY'],
    skills: [],
    description: ['Текст {@b жирный}'],
    source: { shortName: 'PHB' },
  };

  it('заполняется записью справочника', () => {
    const feat = parseWorkshopFeat(FEAT);

    expect(createFeatForm(feat)).toMatchObject({
      name: 'Бдительный',
      englishName: 'Alert',
      requirement: '',
      level: null,
      abilities: ['DEXTERITY'],
      description: ['Текст {@b жирный}'],
    });

    expect(feat.source).toBe('PHB');
  });

  it('не отправляет пустые необязательные поля', () => {
    const payload = getFeatPayload(createFeatForm(), undefined);

    expect(payload.altName).toBeUndefined();
    expect(payload.level).toBeUndefined();
    expect(payload.requirement).toBeUndefined();
  });
});

describe('редактор особенностей', () => {
  it('заполняется записью и отправляет типы', () => {
    const option = parseWorkshopOption({
      id: 5,
      name: { rus: 'Мучительный взрыв', eng: 'Agonizing Blast' },
      prerequisite: 'Заговор мистический заряд',
      level: null,
      optionTypes: ['ELDRITCH_INVOCATION'],
      description: ['Текст {@i курсив}'],
    });

    const form = createOptionForm(option);

    expect(form.optionTypes).toEqual(['ELDRITCH_INVOCATION']);
    expect(form.description).toEqual(['Текст {@i курсив}']);

    expect(getOptionPayload(form, 'PHB')).toMatchObject({
      prerequisite: 'Заговор мистический заряд',
      level: undefined,
      source: 'PHB',
    });
  });
});

describe('редактор правил', () => {
  it('берёт страницу из источника', () => {
    const rule = parseWorkshopRule({
      id: 1,
      name: { rus: 'Укрытие', eng: 'Cover' },
      type: 'Бой',
      description: ['Текст {@b жирный}'],
      source: { shortName: 'PHB', page: 196 },
    });

    expect(rule).toMatchObject({ page: 196, source: 'PHB', type: 'Бой' });
    expect(createRuleForm(rule).description).toEqual(['Текст {@b жирный}']);
  });
});

describe('редактор богов', () => {
  it('отправляет пантеон числом', () => {
    const god = parseWorkshopGod({
      id: 9,
      name: 'Тир',
      englishName: 'Tyr',
      sex: 'MALE',
      rank: 'GREATER',
      alignment: 'LAWFUL_GOOD',
      domains: ['WAR'],
      pantheonId: 3,
      source: 'PHB',
    });

    const payload = getGodPayload(createGodForm(god), god.source);

    expect(payload).toMatchObject({
      pantheonId: 3,
      domains: ['WAR'],
      source: 'PHB',
      description: undefined,
      alternativeDescription: undefined,
    });
  });

  it('отправляет описание блоками разметки', () => {
    const god = parseWorkshopGod({
      id: 9,
      name: 'Тир',
      englishName: 'Tyr',
      sex: 'MALE',
      rank: 'GREATER',
      alignment: 'LAWFUL_GOOD',
      domains: ['WAR'],
      pantheonId: 3,
      description: ['Бог правосудия.', 'Покровитель {@i паладинов}.'],
    });

    expect(getGodPayload(createGodForm(god), undefined)).toMatchObject({
      description: ['Бог правосудия.', 'Покровитель {@i паладинов}.'],
      alternativeDescription: undefined,
    });
  });
});

describe('редактор предысторий', () => {
  const BACKGROUND = {
    id: 2,
    name: { rus: 'Отшельник', eng: 'Hermit' },
    skills: ['Медицина', 'Религия', 'Один навык на выбор'],
    equipments: ['Футляр для свитков', 'зимнее одеяло'],
    startGold: 5,
    languages: ['Общий'],
    description: ['Текст {@b жирный}.'],
    personalization: ['Отшельники живут уединённо.'],
    personalizationTables: [
      {
        type: 'TRAIT',
        tbody: [
          ['1', 'Спокойный'],
          ['2', 'Говорливый'],
        ],
      },
    ],
  };

  it('разбирает навыки из названий', () => {
    expect(getBackgroundSkills(['Медицина', 'ловкость рук', 'Любой'])).toEqual({
      values: ['MEDICINE', 'SLEIGHT_OF_HAND'],
      other: 'Любой',
    });
  });

  it('заполняется записью справочника', () => {
    const form = createBackgroundForm(parseWorkshopBackground(BACKGROUND));

    expect(form).toMatchObject({
      skills: ['MEDICINE', 'RELIGION'],
      otherSkills: 'Один навык на выбор',
      equipments: ['Футляр для свитков, зимнее одеяло'],
      languages: 'Общий',
      lifeStyle: undefined,
      description: ['Текст {@b жирный}.'],
      skillDescription: [],
      personalization: ['Отшельники живут уединённо.'],
      personalizationTables: [
        { type: 'TRAIT', values: ['Спокойный', 'Говорливый'] },
      ],
    });
  });

  it('отправляет языки списком и обрезает строки таблиц', () => {
    const form = createBackgroundForm(parseWorkshopBackground(BACKGROUND));

    form.languages = 'Общий, Дварфийский';
    form.personalizationTables = [{ type: 'IDEAL', values: [' Честь '] }];

    expect(getBackgroundPayload(form, undefined)).toMatchObject({
      languages: ['Общий', 'Дварфийский'],
      lifeStyle: undefined,
      description: ['Текст {@b жирный}.'],
      skillDescription: undefined,
      personalization: ['Отшельники живут уединённо.'],
      personalizationTables: [{ type: 'IDEAL', values: ['Честь'] }],
    });
  });

  it('предлагает первую свободную таблицу', () => {
    expect(findFreePersonalizationType([])).toBe('LIFE_IN_SECLUSION');

    expect(
      findFreePersonalizationType([{ type: 'LIFE_IN_SECLUSION', values: [] }]),
    ).toBe('EMPLOYMENT');
  });
});

describe('редактор оружия', () => {
  const WEAPON = {
    id: 4,
    name: { rus: 'Длинный лук', eng: 'Longbow' },
    typeRaw: 'WAR_RANGED',
    damageType: 'PIERCING',
    numberDice: 1,
    damageDice: 'd8',
    cost: 50,
    currency: 'GM',
    weight: 2,
    minDistance: 150,
    maxDistance: 600,
    propertyIds: [1, 3, 6],
    description: ['Лук {@roll 1к8}.'],
    source: { shortName: 'PHB' },
  };

  it('заполняется записью и отправляет свойства числами', () => {
    const form = createWeaponForm(parseWorkshopWeapon(WEAPON));

    expect(form).toMatchObject({
      type: 'WAR_RANGED',
      damageDice: 'd8',
      twoHandDamageDice: undefined,
      properties: ['1', '3', '6'],
    });

    expect(getWeaponPayload(form, 'PHB')).toMatchObject({
      properties: [1, 3, 6],
      cost: 50,
      ammo: undefined,
      description: ['Лук {@roll 1к8}.'],
      special: undefined,
    });
  });

  it('новое оружие — простое рукопашное, 1к6 дробящего', () => {
    expect(createWeaponForm()).toMatchObject({
      type: 'SIMPLE_MELE',
      damageType: 'BLUDGEONING',
      numberDice: 1,
      damageDice: 'd6',
      currency: 'GM',
    });
  });

  it('не принимает дальнюю дистанцию меньше ближней', () => {
    const form = createWeaponForm(parseWorkshopWeapon(WEAPON));

    form.maxDistance = 100;

    expect(weaponFormSchema.safeParse(form).success).toBe(false);
  });
});

describe('редактор доспехов', () => {
  it('сохраняет нулевую цену и помеху', () => {
    const armor = parseWorkshopArmor({
      id: 6,
      name: { rus: 'Щит', eng: 'Shield' },
      typeRaw: 'SHIELD',
      armorClassRaw: 2,
      cost: 0,
      weight: 6,
      disadvantage: true,
    });

    expect(getArmorPayload(createArmorForm(armor), undefined)).toMatchObject({
      type: 'SHIELD',
      armorClass: 2,
      cost: 0,
      stealthHindrance: true,
      forceRequirements: undefined,
    });

    expect(createArmorForm()).toMatchObject({ type: 'LIGHT', armorClass: 10 });
  });
});

describe('редактор снаряжения', () => {
  it('берёт коды категорий', () => {
    const item = parseWorkshopItem({
      id: 8,
      name: { rus: 'Верёвка', eng: 'Rope' },
      categoriesRaw: ['ADVENTURING_GEAR'],
      cost: 1,
      currency: 'GM',
      weight: 10,
      description: null,
    });

    expect(getItemPayload(createItemForm(item), undefined)).toMatchObject({
      categories: ['ADVENTURING_GEAR'],
      currency: 'GM',
      altName: undefined,
      description: undefined,
    });
  });
});

describe('редактор магических предметов', () => {
  it('заполняется записью справочника', () => {
    const item = parseWorkshopMagicItem({
      id: 10,
      name: { rus: 'Плащ защиты', eng: 'Cloak of Protection' },
      rarityRaw: 'UNCOMMON',
      typeRaw: 'SUBJECT',
      customization: true,
      costRaw: 3500,
      description: ['Текст {@b жирный}'],
    });

    expect(
      getMagicItemPayload(createMagicItemForm(item), undefined),
    ).toMatchObject({
      rarity: 'UNCOMMON',
      customization: true,
      cost: 3500,
      curse: false,
      special: undefined,
      weapons: [],
      armors: [],
      description: ['Текст {@b жирный}'],
    });
  });

  it('берёт основу из ссылок на оружие и доспехи', () => {
    const item = parseWorkshopMagicItem({
      id: 11,
      name: { rus: 'Меч +1', eng: 'Sword +1' },
      rarityRaw: 'UNCOMMON',
      typeRaw: 'MELE_WEAPON',
      detailType: [
        { name: 'длинный меч', type: 'weapon', url: '/weapons/longsword' },
        { name: 'кольчуга', type: 'armor', url: '/armors/chain_mail' },
        { name: 'двуручный меч', type: 'weapon', url: '/weapons/greatsword' },
        { name: 'любой меч' },
      ],
      description: ['Бонус +1'],
    });

    expect(
      getMagicItemPayload(createMagicItemForm(item), undefined),
    ).toMatchObject({
      weapons: ['longsword', 'greatsword'],
      armors: ['chain_mail'],
    });
  });

  it('предлагает оружие раздела по адресам страниц', () => {
    expect(
      parseBaseItemOptions(
        [
          {
            name: { rus: 'Длинный меч', eng: 'Longsword' },
            url: '/weapons/longsword',
          },
          { name: { rus: 'Чужой', eng: 'Other' }, url: '/armors/other' },
        ],
        '/weapons',
      ),
    ).toEqual([{ label: 'Длинный меч', value: 'longsword' }]);

    expect(getBaseItemUrl('/weapons/', '/weapons')).toBeUndefined();
  });
});

describe('редактор рас', () => {
  const race = parseWorkshopRace({
    id: 4,
    name: { rus: 'Высший эльф', eng: 'High' },
    parentId: 3,
    sizeRaw: 'MEDIUM',
    typeRaw: 'HUMANOID',
    speed: [{ value: 30 }, { name: 'летая', value: 0 }],
    fly: 0,
    darkvision: 60,
    view: true,
    abilities: [{ key: 'INTELLIGENCE', name: 'Интеллект', value: 1 }],
    features: [
      {
        id: 12,
        name: 'Заговор',
        englishName: null,
        description: ['Знает заговор {@spell Свет | url:/spells/light}.'],
        feature: false,
        replaceFeatureId: null,
      },
    ],
    description: ['Описание'],
    source: { shortName: 'PHB' },
  });

  it('заполняется записью справочника', () => {
    expect(race).toMatchObject({
      parentId: '3',
      speed: 30,
      abilities: [{ ability: 'INTELLIGENCE', bonus: 1 }],
      source: 'PHB',
    });
  });

  it('не отправляет нулевую скорость полёта и шлёт родителя числом', () => {
    expect(getRacePayload(createRaceForm(race), 'PHB')).toMatchObject({
      parentId: 3,
      fly: undefined,
      darkvision: 60,
      origin: undefined,
      description: ['Описание'],
      features: [
        {
          id: 12,
          englishName: undefined,
          description: ['Знает заговор {@spell Свет | url:/spells/light}.'],
          replaceFeatureId: undefined,
        },
      ],
    });
  });

  it('новая раса — средний гуманоид со скоростью 30', () => {
    expect(createRaceForm()).toMatchObject({
      size: 'MEDIUM',
      type: 'HUMANOID',
      speed: 30,
      view: true,
    });
  });

  it('не предлагает расу родительской для самой себя', () => {
    const options = parseRaceParentOptions(
      [
        { id: 3, name: { rus: 'Эльф', eng: 'Elf' } },
        { id: 4, name: { rus: 'Высший эльф', eng: 'High' } },
      ],
      4,
    );

    expect(options).toEqual([{ label: 'Эльф (Elf)', value: '3' }]);
  });
});

describe('редактор классов', () => {
  const heroClass = parseWorkshopClass({
    id: 2,
    name: { rus: 'Воин', eng: 'Fighter' },
    primaryAbilities: ['STRENGTH'],
    availableSkillsRaw: ['ATHLETICS'],
    spellcasterType: 'NONE',
    optionType: 'FIGHTING_STYLE',
    enabledArhitypeLevel: 3,
    sidekick: false,
    classTraits: [
      {
        id: 7,
        name: 'Второе дыхание',
        level: 1,
        description: ['Бонусным действием восстановите {@roll 1к10} хитов.'],
        optional: false,
      },
    ],
    tableColumns: [{ id: 5, name: 'Атаки', levels: [1, 1, null] }],
    description: ['Воин — мастер оружия.'],
    traits: {
      diceHp: 10,
      skillAvailableCount: 2,
      armor: ['Все доспехи, {@b щиты}'],
      equipment: ['{@b Кольчуга}'],
    },
    source: { shortName: 'PHB' },
  });

  it('берёт кость хитов и навыки из блока traits', () => {
    expect(heroClass).toMatchObject({
      diceHp: 10,
      skillAvailableCount: 2,
      armor: ['Все доспехи, {@b щиты}'],
      optionType: 'FIGHTING_STYLE',
    });
  });

  it('дополняет колонки таблицы до двадцати уровней', () => {
    expect(heroClass.tableColumns[0]?.levels).toHaveLength(20);
  });

  it('отправляет пустые ячейки нулями', () => {
    const payload = getClassPayload(createClassForm(heroClass), undefined);

    expect(payload).toMatchObject({
      spellAbility: undefined,
      weapon: undefined,
      description: ['Воин — мастер оружия.'],
      equipment: ['{@b Кольчуга}'],
      classTraits: [
        {
          id: 7,
          suffix: undefined,
          child: undefined,
          description: ['Бонусным действием восстановите {@roll 1к10} хитов.'],
        },
      ],
    });

    expect(payload.tableColumns).toEqual([
      expect.objectContaining({
        levels: [1, 1, ...Array.from({ length: 18 }, () => 0)],
      }),
    ]);
  });

  it('не отправляет пустое снаряжение', () => {
    const form = { ...createClassForm(heroClass), equipment: [] };

    expect(getClassPayload(form, undefined).equipment).toBeUndefined();
  });

  it('не принимает значение ячейки больше 127', () => {
    const column = { ...createClassTableColumn(), name: 'Ки' };

    column.levels[0] = 128;

    const form = {
      ...createClassForm(heroClass),
      tableColumns: [column],
    };

    expect(classFormSchema.safeParse(form).success).toBe(false);
  });
});

describe('редактор архетипов', () => {
  const archetype = parseWorkshopArchetype({
    id: 9,
    name: 'Чемпион',
    englishName: 'Champion',
    description: ['Описание'],
    level: 3,
    spellcasterType: null,
    optionType: 'MANEUVER',
    spellLevelType: null,
    traits: [
      {
        id: 1,
        name: 'Крит',
        level: 3,
        description: ['Критическое попадание на {@b 19–20}.'],
        optional: false,
      },
    ],
    tableColumns: [],
  });

  it('сохраняет особенности архетипа, которые форма не правит', () => {
    const form = createArchetypeForm(archetype);

    expect(archetypeFormSchema.safeParse(form).success).toBe(true);

    expect(getArchetypePayload(form, archetype)).toMatchObject({
      optionType: 'MANEUVER',
      spellcasterType: undefined,
      spellLevelType: 'CLASS_LEVEL',
    });
  });

  it('строит адрес правки архетипа', () => {
    expect(getArchetypeEditRoute('fighter', 'champion')).toBe(
      '/workshop/classes/fighter/champion/edit',
    );
  });
});

describe('редактор ширмы', () => {
  const screen = parseWorkshopScreen({
    id: 9,
    name: { rus: 'Укрытие', eng: 'Cover' },
    category: 'Бой',
    description: ['Текст'],
    icon: 'shield',
    order: 0,
    url: '/screens/cover',
    parent: {
      id: 2,
      name: { rus: 'Бой', eng: 'Combat' },
      url: '/screens/combat',
    },
  });

  it('сохраняет родителя и нулевой порядок', () => {
    expect(
      getScreenPayload(createScreenForm(screen), screen, ''),
    ).toMatchObject({
      name: 'Укрытие',
      englishName: 'Cover',
      altName: undefined,
      order: 0,
      source: undefined,
      parentId: 2,
    });
  });

  it('пустое описание не отправляет', () => {
    const form = { ...createScreenForm(screen), description: [] };

    expect(getScreenPayload(form, screen, '').description).toBeUndefined();

    expect(
      getScreenPayload(createScreenForm(screen), screen, '').description,
    ).toEqual(['Текст']);
  });

  it('отменяет правку на страницу раздела', () => {
    expect(getScreenReferenceRoute(screen)).toBe('/screens/cover');
  });
});

describe('редактор существ', () => {
  const creature = parseWorkshopCreature({
    id: 5,
    name: { rus: 'Гоблин', eng: 'Goblin' },
    size: { rus: 'Маленький', eng: 'small or medium', cell: '1' },
    type: { name: 'гуманоид', tags: ['гоблиноид'] },
    alignment: 'нейтрально-злой',
    armorClass: 15,
    armors: [
      { name: 'кожаный доспех', type: 'LEATHER', url: '/armors/leather' },
    ],
    hits: { average: 7, formula: '2к6', text: null },
    speed: [
      { value: 30 },
      { name: 'летая', value: 40, additional: 'парит' },
      { name: 'плавая', value: 20 },
    ],
    ability: { str: 8, dex: 14, con: 10, int: 10, wiz: 8, cha: 8 },
    savingThrows: [{ name: 'Ловкость', shortName: 'Лов', value: 4 }],
    skills: [
      { name: 'Скрытность', value: 6 },
      { name: 'Неведомое', value: 1 },
    ],
    damageImmunities: ['яд', 'неизвестный'],
    conditionImmunities: ['отравление'],
    senses: {
      passivePerception: '9',
      senses: [
        { name: 'тёмное зрение', value: 60 },
        {
          name: 'слепое зрение',
          value: 10,
          additional: 'слеп за пределами этого радиуса',
        },
      ],
    },
    languages: ['Общий', 'Гоблинский'],
    challengeRating: '1/4',
    actions: [
      {
        name: 'Скимитар',
        englishName: 'Scimitar',
        value: ['Атака {@roll к20 + 4 | text:+4 | label:Атака}.'],
        sharedUsageCount: 3,
      },
    ],
    legendary: { list: [{ name: 'Рывок', value: ['Бег.'] }], count: 3 },
    tags: [{ name: 'Гоблин', description: '<p>Старое.</p>' }],
    environment: ['лес', 'холмы'],
    source: { shortName: 'MM' },
  });

  it('переводит подписи карточки в коды бэкенда', () => {
    expect(creature).toMatchObject({
      size: 'SMALL_MEDIUM',
      type: 'HUMANOID',
      alignment: 'NEUTRAL_EVIL',
      armors: ['LEATHER'],
      diceCount: 2,
      fly: 40,
      hover: true,
      swim: 20,
      climb: null,
      savingThrows: [{ key: 'DEXTERITY', value: 4, additional: '' }],
      skills: [{ key: 'STEALTH', value: 6, additional: '' }],
      damageImmunities: ['POISON'],
      conditionImmunities: ['POISONED'],
      darkvision: 60,
      blindsight: 10,
      blindBeyond: true,
      languages: 'Общий, Гоблинский',
      tags: 'Гоблин',
      environment: ['FOREST', 'HILL'],
      source: 'MM',
    });
  });

  it('считает хиты по размеру и телосложению', () => {
    expect(getCreatureHits('MEDIUM', 14, 4)).toEqual({
      average: 26,
      formula: '4d8+8',
    });

    expect(getCreatureHits('SMALL', 8, 2)).toEqual({
      average: 5,
      formula: '2d6-2',
    });

    expect(getCreatureHits('LARGE', 10, null)).toEqual({
      average: 0,
      formula: '',
    });
  });

  it('собирает запрос в формате бестиария', () => {
    const payload = getCreaturePayload(createCreatureForm(creature), 5, 'MM');

    expect(payload).toMatchObject({
      id: 5,
      name: { rus: 'Гоблин', eng: 'Goblin', alt: undefined },
      hits: { average: 9, diceCount: 2, text: undefined },
      speed: [
        { value: 30 },
        { name: 'летая', value: 40, additional: 'парит' },
        { name: 'плавая', value: 20 },
      ],
      senses: {
        passivePerception: '9',
        senses: [
          { name: 'тёмное зрение', value: 60 },
          {
            name: 'слепое зрение',
            value: 10,
            additional: 'слеп за пределами этого радиуса',
          },
        ],
      },
      languages: ['Общий', 'Гоблинский'],
      actions: [
        {
          name: { rus: 'Скимитар', eng: 'Scimitar' },
          description: ['Атака {@roll к20 + 4 | text:+4 | label:Атака}.'],
        },
      ],
      legendary: {
        list: [{ name: 'Рывок', value: ['Бег.'] }],
        count: 3,
        description: undefined,
      },
      description: undefined,
      reaction: undefined,
      tags: ['Гоблин'],
      npc: false,
      source: 'MM',
    });
  });

  it('отправляет только изменённые описания оставшихся тегов', () => {
    const form = createCreatureForm(creature);

    expect(getCreaturePayload(form, 5, 'MM').tagDescriptions).toEqual([]);

    const changed = {
      ...form,
      tagDescriptions: form.tagDescriptions.map((tag) => ({
        ...tag,
        description: '<p>Новое.</p>',
      })),
    };

    expect(getCreaturePayload(changed, 5, 'MM').tagDescriptions).toEqual([
      { name: 'Гоблин', description: '<p>Новое.</p>' },
    ]);

    expect(
      getCreaturePayload({ ...changed, tags: '' }, 5, 'MM').tagDescriptions,
    ).toEqual([]);
  });

  it('новое существо — средний гуманоид без мировоззрения', () => {
    expect(createCreatureForm()).toMatchObject({
      size: 'MEDIUM',
      type: 'HUMANOID',
      alignment: 'WITHOUT',
      armorClass: 10,
      speed: 30,
      passivePerception: '10',
    });
  });
});

describe('источники', () => {
  const book = parseWorkshopBook({
    source: 'PHB',
    name: 'Книга игрока',
    englishName: "Player's Handbook",
    altName: null,
    type: 'OFFICAL',
    year: 2014,
  });

  it('разбирает источник для редактора', () => {
    expect(book).toEqual({
      source: 'PHB',
      name: 'Книга игрока',
      englishName: "Player's Handbook",
      altName: '',
      type: 'OFFICAL',
      year: 2014,
      description: [],
      cover: null,
    });
  });

  it('берёт адрес обложки из ответа загрузки', () => {
    expect(
      parseBookCover({
        url: '/s3/5e14/books/covers/phb.webp?v=1',
        editable: true,
      }),
    ).toBe('/s3/5e14/books/covers/phb.webp?v=1');
  });

  it('не отправляет пустые необязательные поля', () => {
    const form = bookFormSchema.parse({
      ...createBookForm(book),
      year: null,
    });

    expect(getBookPayload(form)).toEqual({
      name: 'Книга игрока',
      englishName: "Player's Handbook",
      altName: undefined,
      type: 'OFFICAL',
      year: undefined,
      description: undefined,
    });
  });

  it('отправляет описание блоками разметки', () => {
    const form = bookFormSchema.parse({
      ...createBookForm(book),
      description: ['Основная книга для игроков. См. {@b главу 1}.'],
    });

    expect(getBookPayload(form).description).toEqual([
      'Основная книга для игроков. См. {@b главу 1}.',
    ]);
  });

  it('требует тип источника', () => {
    expect(
      bookFormSchema.safeParse({ ...createBookForm(book), type: '' }).success,
    ).toBe(false);
  });
});

describe('вкладки и спойлеры редакторов', () => {
  it('находит вкладку поля по корню имени', () => {
    expect(getWorkshopFieldTab(CLASS_FIELD_TABS, 'classTraits.2.name')).toBe(
      CLASS_EDITOR_TAB.traits,
    );

    expect(getWorkshopFieldTab(CLASS_FIELD_TABS, 'armor')).toBe(
      CLASS_EDITOR_TAB.proficiencies,
    );

    expect(getWorkshopFieldTab(CLASS_FIELD_TABS, 'name')).toBeUndefined();
  });

  it('знает вкладку каждого поля существа, кроме общих над вкладками', () => {
    const withoutTab = Object.keys(createCreatureForm()).filter(
      (field) => !getWorkshopFieldTab(CREATURE_FIELD_TABS, field),
    );

    expect(withoutTab.sort()).toEqual([
      'altName',
      'englishName',
      'name',
      'npc',
    ]);
  });

  it('собирает номера элементов списка с ошибками', () => {
    expect(
      getWorkshopErrorIndexes(
        ['classTraits.0.name', 'description', 'classTraits.3.description'],
        'classTraits',
      ),
    ).toEqual([0, 3]);
  });

  it('сдвигает раскрытые элементы после удаления', () => {
    expect([...shiftIndexesAfterRemoval(new Set([0, 2, 4]), 2)]).toEqual([
      0, 3,
    ]);
  });
});

describe('ссылки в визуальном редакторе разметки', () => {
  it('сохраняют параметры кроме адреса (target:_blank)', () => {
    expect(
      classifyLinkMarker(
        '{@link сайт | url:https://example.com | target:_blank}',
      ),
    ).toEqual({
      kind: 'link',
      label: 'сайт',
      url: 'https://example.com',
      extra: 'target:_blank',
    });

    expect(classifyLinkMarker('{@spell шар | url:fireball}')).toEqual({
      kind: 'spell',
      label: 'шар',
      url: 'fireball',
      extra: '',
    });
  });
});
