import type { ClassMechanicsDetail } from './mechanics';
import type {
  CatalogRef,
  SheetClassDetail,
  SheetDocument,
  SheetItem,
  SheetSource,
  SheetSpell,
  SourceKind,
} from './schema';
import type {
  CatalogOption,
  CatalogSearchSource,
  SheetChoice,
  SheetSize,
} from './types';

import { uniqBy } from 'es-toolkit';

import {
  featLinkSchema,
  FEATS_SECTION,
  optionLinkSchema,
  OPTIONS_SECTION,
} from '~character/model';

import { fetchCatalogRaw } from './api';
import { createSheetSpell, loadCatalogItem } from './catalog';
import { isSpellKind } from './choices';
import {
  enrichClassMechanicsDetail,
  enrichMechanicsSpells,
} from './grantedSpells';
import {
  applyMagicItemBase,
  getMagicItemBase,
  getMagicItemCharges,
} from './magicItems';
import {
  catalogMechanicsSchema,
  classMechanicsDetailSchema,
  featMechanicsDetailSchema,
  magicItemMechanicsDetailSchema,
  raceMechanicsDetailSchema,
} from './mechanics';
import { normalizeRaceTraitName } from './raceTraits';
import { sheetClassDetailSchema, sheetSpellDetailSchema } from './schema';
import {
  addSources,
  createSource,
  findSource,
  replaceSourceSpells,
  setSourceAnswers,
} from './sources';
import {
  findSheetSize,
  findSkillByName,
  getCharacterLevel,
  getRaceAbilityBonuses,
} from './utils';

/*
 * Загрузка записей справочника вместе с механикой: одна карточка читается
 * схемой раздела и схемой механики по отдельности, чтобы битая механика не
 * роняла остальное. Где механики нет, она собирается из прежних текстовых
 * полей — лист ведёт себя как до механики.
 */

/** Разделитель подписи записи в поиске. */
const CAPTION_SEPARATOR = ' · ';

/** Сегментов в адресе разновидности расы: `/races/elf/high`. */
const SUBRACE_URL_SEGMENTS = 3;

export const FEAT_SEARCH: CatalogSearchSource<typeof featLinkSchema> = {
  listUrl: FEATS_SECTION.listUrl,
  schema: featLinkSchema,
  toOptions: (feat) => [
    {
      name: feat.name.rus,
      url: feat.url,
      caption: [feat.requirements, feat.source?.shortName]
        .filter(Boolean)
        .join(CAPTION_SEPARATOR),
    },
  ],
};

export const OPTION_SEARCH: CatalogSearchSource<typeof optionLinkSchema> = {
  listUrl: OPTIONS_SECTION.listUrl,
  schema: optionLinkSchema,
  toOptions: (option) => [
    {
      name: option.name.rus,
      url: option.url,
      caption: option.source?.shortName ?? '',
    },
  ],
};

/** Карточка класса или архетипа: раздел и механика. */
export interface ClassDetails {
  detail: SheetClassDetail;
  mechanics: ClassMechanicsDetail;
}

/**
 * Карточка класса или архетипа вместе с механикой. Таблица заклинаний
 * архетипа вливается в его механику выданными заклинаниями, а выданные
 * заклинания находятся в справочнике.
 * @param url - адрес класса или архетипа
 */
export async function loadClassDetails(url: string): Promise<ClassDetails> {
  const raw = await fetchCatalogRaw(url);

  const mechanics = classMechanicsDetailSchema.safeParse(raw);

  return {
    detail: sheetClassDetailSchema.parse(raw),
    mechanics: mechanics.success
      ? await enrichClassMechanicsDetail(mechanics.data)
      : {
          id: null,
          mechanics: null,
          activeEffects: [],
          traits: null,
          archetypeSpellTable: null,
        },
  };
}

/** Что лист берёт из расы. */
export interface RaceSources {
  race: CatalogRef;
  speed: number | null;
  darkvision: number | null;
  /** Размер по карточке расы; null — не распознан. */
  size: SheetSize | null;
  /** Источник расы и источники её особенностей с механикой. */
  sources: Array<SheetSource>;
}

/**
 * Раса или разновидность с механикой. Без повышений в механике они
 * собираются из `abilities` с ключами, без чувств и скоростей — из полей
 * карточки.
 * @param option - выбранная запись
 * @param characterLevel - уровень персонажа
 */
export async function loadRaceSources(
  option: CatalogOption,
  characterLevel: number,
): Promise<RaceSources> {
  const detail = raceMechanicsDetailSchema.parse(
    await fetchCatalogRaw(option.url),
  );

  const own = detail.mechanics;
  const fixed = getRaceAbilityBonuses(detail.abilities ?? []);

  const parsed = catalogMechanicsSchema.parse({
    ...own,
    // С вариантами повышения прежние фиксированные прибавки карточки не
    // подставляются: правило расы целиком описано механикой
    abilityBonuses:
      own?.abilityBonuses?.length || own?.abilityBonusVariants?.length
        ? own?.abilityBonuses
        : Object.entries(fixed).map(([ability, bonus]) => ({
            abilities: [ability],
            bonus,
          })),
    modifiers: own?.modifiers ?? {
      senses: detail.darkvision
        ? [{ type: 'DARKVISION', range: detail.darkvision }]
        : null,
      speed:
        detail.fly || detail.climb || detail.swim
          ? { fly: detail.fly, climb: detail.climb, swim: detail.swim }
          : null,
    },
  });

  // У разновидности свои особенности есть и в `features`, и в `skills`: без
  // отсева повторов выборы и счётчики завелись бы дважды
  const traits = uniqBy(
    [...detail.features, ...detail.skills].filter(
      (feature) => feature.mechanics || feature.activeEffects.length,
    ),
    (feature) => normalizeRaceTraitName(feature.name),
  );

  // Справочник заклинаний грузится один раз, сколько бы записей его ни ждали
  const [mechanics, ...traitMechanics] = await Promise.all(
    [parsed, ...traits.map((feature) => feature.mechanics)].map(
      enrichMechanicsSpells,
    ),
  );

  const kind: SourceKind =
    option.url.split('/').filter(Boolean).length >= SUBRACE_URL_SEGMENTS
      ? 'subrace'
      : 'race';

  const race = createSource({
    kind,
    name: detail.name.rus,
    url: option.url,
    characterLevel,
    mechanics: mechanics ?? null,
    activeEffects: detail.activeEffects,
  });

  const features = traits.map((feature, index) =>
    createSource({
      kind: 'raceFeature',
      name: feature.name,
      url: option.url,
      parentId: race.id,
      characterLevel,
      mechanics: traitMechanics[index] ?? feature.mechanics,
      activeEffects: feature.activeEffects,
    }),
  );

  return {
    race: { name: detail.name.rus, url: option.url },
    speed: detail.speed?.[0]?.value ?? null,
    darkvision: detail.darkvision ?? null,
    size: findSheetSize(detail.size),
    sources: [race, ...features],
  };
}

/** Что лист берёт из предыстории. */
export interface BackgroundSources {
  background: CatalogRef;
  languages: Array<string>;
  source: SheetSource;
}

/**
 * Предыстория с механикой. Без навыков в механике они берутся по названиям
 * из карточки.
 * @param option - выбранная запись
 * @param characterLevel - уровень персонажа
 */
export async function loadBackgroundSources(
  option: CatalogOption,
  characterLevel: number,
): Promise<BackgroundSources> {
  const detail = featMechanicsDetailSchema.parse(
    await fetchCatalogRaw(option.url),
  );

  const own = detail.mechanics;
  const hasSkills = Boolean(own?.proficiencies?.skills?.length);

  const withSkills = hasSkills
    ? own
    : catalogMechanicsSchema.parse({
        ...own,
        proficiencies: {
          ...own?.proficiencies,
          skills: (detail.skills ?? []).flatMap((name) => {
            const key = findSkillByName(name);

            return key ? [key] : [];
          }),
        },
      });

  const mechanics = await enrichMechanicsSpells(withSkills);

  return {
    background: { name: detail.name.rus, url: option.url },
    languages: own?.proficiencies?.languages?.length
      ? []
      : (detail.languages ?? []),
    source: createSource({
      kind: 'background',
      name: detail.name.rus,
      url: option.url,
      characterLevel,
      mechanics,
      activeEffects: detail.activeEffects,
    }),
  };
}

/** Где источник черты или особенности появился на листе. */
export interface FeatSourcePlacement {
  parentId?: string | null;
  choiceKey?: string | null;
  classId?: string | null;
  level?: number | null;
  characterLevel: number;
}

/**
 * Черта или особенность класса (воззвание, манёвр, боевой стиль) с
 * механикой.
 * @param kind - вид источника
 * @param url - адрес записи
 * @param placement - откуда источник появился
 */
export async function loadFeatSource(
  kind: 'feat' | 'option',
  url: string,
  placement: FeatSourcePlacement,
): Promise<SheetSource> {
  const detail = featMechanicsDetailSchema.parse(await fetchCatalogRaw(url));

  return createSource({
    kind,
    name: detail.name.rus,
    url,
    ...placement,
    mechanics: await enrichMechanicsSpells(detail.mechanics),
    activeEffects: detail.activeEffects,
  });
}

/**
 * Заклинание по адресу: круг, школа, ритуал и концентрация.
 * @param url - адрес заклинания
 * @param name - название из ссылки
 */
export async function loadSpellByUrl(
  url: string,
  name: string,
): Promise<SheetSpell> {
  const raw = await fetchCatalogRaw(url);
  const detail = sheetSpellDetailSchema.parse(raw);
  const named = featMechanicsDetailSchema.pick({ name: true }).safeParse(raw);

  return {
    ...createSheetSpell(named.success ? named.data.name.rus : name, url),
    level: detail.level,
    school: detail.school ?? '',
    isRitual: Boolean(detail.ritual),
    isConcentration: Boolean(detail.concentration),
  };
}

/**
 * Магический предмет с механикой: настройка, заряды, эффекты и магический
 * бонус +N вместе с оружием или доспехом основы.
 * @param option - выбранная запись
 */
export async function loadMagicItem(option: CatalogOption): Promise<SheetItem> {
  const [item, raw] = await Promise.all([
    loadCatalogItem('magic', option),
    fetchCatalogRaw(option.url),
  ]);

  const parsed = magicItemMechanicsDetailSchema.safeParse(raw);

  if (!parsed.success) {
    return item;
  }

  const detail = parsed.data;
  const baseRef = getMagicItemBase(detail);

  // Основа не загрузилась — предмет всё равно добавляется, без её характеристик.
  const base = baseRef
    ? await loadCatalogItem(baseRef.kind, baseRef.option).catch(() => null)
    : null;

  return applyMagicItemBase(
    {
      ...item,
      requiresAttunement: Boolean(detail.customization),
      activeEffects: detail.mechanics?.activeEffects ?? [],
      passive: detail.mechanics?.passive ?? '',
      charges: getMagicItemCharges(detail),
    },
    detail,
    base,
  );
}

/**
 * Адрес ли значение варианта: у вариантов, описанных только в тексте умения
 * (тотемное животное, вид местности), карточки справочника нет.
 * @param value - значение варианта
 */
function isCatalogUrl(value: string): boolean {
  return value.startsWith('/');
}

/**
 * Отмечает заклинания листа всегда подготовленными: «Фирменное заклинание»
 * выбирают из своей книги, а не получают новым.
 * @param document - лист персонажа
 * @param removedUrls - заклинания, с которых отметка снимается
 * @param addedUrls - заклинания, которые отметку получают
 */
function setSpellsAlwaysPrepared(
  document: SheetDocument,
  removedUrls: ReadonlyArray<string>,
  addedUrls: ReadonlyArray<string>,
): SheetDocument {
  return {
    ...document,
    spells: document.spells.map((spell) => {
      if (!spell.url) {
        return spell;
      }

      if (addedUrls.includes(spell.url)) {
        return { ...spell, alwaysPrepared: true, isPrepared: true };
      }

      // Выданное источником остаётся подготовленным и без выбора
      return removedUrls.includes(spell.url) && !spell.isGranted
        ? { ...spell, alwaysPrepared: false }
        : spell;
    }),
  };
}

/**
 * Ответ на выбор источника вместе с тем, что ответ тянет из справочника:
 * выбранные заклинания ложатся в книгу с пометкой источника, выбранные черты
 * и особенности становятся дочерними источниками со своей механикой. Вариант
 * без карточки в справочнике (тотемное животное, вид местности) и заклинание
 * «из своей книги» остаются только ответом.
 * Работает на любом документе — и на листе, и на черновике мастера.
 * @param document - лист персонажа или черновик
 * @param sourceId - идентификатор источника
 * @param choice - выбор
 * @param values - выбранные значения
 * @param labels - подписи значений (названия заклинаний и черт)
 */
export async function answerSourceChoice(
  document: SheetDocument,
  sourceId: string,
  choice: SheetChoice,
  values: ReadonlyArray<string>,
  labels: Readonly<Record<string, string>>,
): Promise<SheetDocument> {
  const source = findSource(document, sourceId);

  if (!source) {
    return document;
  }

  const previous = source.choiceAnswers[choice.key] ?? [];
  const added = values.filter((value) => !previous.includes(value));
  const removed = previous.filter((value) => !values.includes(value));
  const answered = setSourceAnswers(document, sourceId, choice.key, values);

  if (isSpellKind(choice.kind) && choice.onlyIfProficient) {
    return choice.alwaysPrepared
      ? setSpellsAlwaysPrepared(answered, removed, added)
      : answered;
  }

  if (isSpellKind(choice.kind)) {
    const spells = await Promise.all(
      added.map(async (url) => ({
        ...(await loadSpellByUrl(url, labels[url] ?? url)),
        alwaysPrepared: choice.alwaysPrepared,
        isPrepared: choice.alwaysPrepared,
      })),
    );

    return replaceSourceSpells(answered, sourceId, removed, spells);
  }

  if (choice.kind === 'option' || choice.kind === 'feat') {
    const characterLevel = getCharacterLevel(answered.classes);

    const children = await Promise.all(
      added.filter(isCatalogUrl).map((url) =>
        loadFeatSource(choice.kind === 'feat' ? 'feat' : 'option', url, {
          parentId: sourceId,
          choiceKey: choice.key,
          classId: source.classId,
          level: source.level,
          characterLevel,
        }),
      ),
    );

    return addSources(answered, children);
  }

  return answered;
}
