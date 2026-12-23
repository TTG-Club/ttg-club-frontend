import type {
  CatalogSearchSource,
  ChoiceKind,
  SheetChoice,
  SheetChoiceOption,
  SheetDocument,
  SheetSource,
} from '../model';

import { range, uniq } from 'es-toolkit';

import {
  decorateChoiceOptions,
  FEAT_SEARCH,
  getChoiceContext,
  getSearchedChoiceKinds,
  getStaticChoiceOptions,
  loadClassDetails,
  OPTION_SEARCH,
  SPELL_LEVEL,
  SPELL_SEARCH,
  toChoiceAnswer,
  TOOL_SEARCH,
  WEAPON_SEARCH,
  withChoiceOptionDetail,
} from '../model';
import { useCatalogSearch } from './useCatalogSearch';

/** Числовые идентификаторы классов по адресу: для фильтра заклинаний. */
const classIdCache = new Map<string, number | null>();

/**
 * Числовой идентификатор класса — фильтр заклинаний по классу ждёт его, а
 * механика называет класс адресом.
 * @param url - адрес класса
 */
async function resolveClassId(url: string): Promise<number | null> {
  if (!classIdCache.has(url)) {
    try {
      classIdCache.set(url, (await loadClassDetails(url)).mechanics.id ?? null);
    } catch {
      classIdCache.set(url, null);
    }
  }

  return classIdCache.get(url) ?? null;
}

/**
 * Круги заклинаний для фильтра поиска по ограничению выбора.
 * @param choice - выбор заклинания или заговора
 */
function getSpellLevels(choice: SheetChoice): Array<number> {
  const filter = choice.spellFilter;

  if (filter?.level !== null && filter?.level !== undefined) {
    return [filter.level];
  }

  if (filter?.maxLevel) {
    return range(SPELL_LEVEL.min + 1, filter.maxLevel + 1);
  }

  return [];
}

/**
 * Раздел справочника, в котором ищут варианты вида; null — поиск не нужен.
 * @param kind - вид выбора
 */
function getKindSearch(kind: ChoiceKind): CatalogSearchSource | null {
  switch (kind) {
    case 'spell':
    case 'cantrip': {
      return SPELL_SEARCH;
    }
    case 'feat': {
      return FEAT_SEARCH;
    }
    case 'option': {
      return OPTION_SEARCH;
    }
    case 'tool': {
      return TOOL_SEARCH;
    }
    case 'weapon': {
      return WEAPON_SEARCH;
    }
    default: {
      return null;
    }
  }
}

/**
 * Варианты выбора: перечисленные записью и значения вида — сразу, заклинания,
 * черты, особенности и инструменты без списка — поиском по справочнику.
 * Заклинания ищутся с фильтром круга, школы и класса из ограничения выбора.
 * У смешанного выбора («навык или инструмент») есть и то и другое.
 * @param document - лист или черновик мастера
 * @param source - источник выбора
 * @param choice - выбор
 */
export function useChoicePool(
  document: MaybeRefOrGetter<SheetDocument>,
  source: MaybeRefOrGetter<SheetSource>,
  choice: MaybeRefOrGetter<SheetChoice>,
) {
  const classIds = ref<Array<number>>([]);

  const context = computed(() =>
    getChoiceContext(toValue(document), toValue(source), toValue(choice)),
  );

  const staticOptions = computed(() => {
    const currentChoice = toValue(choice);

    return (
      getStaticChoiceOptions(currentChoice, context.value)?.map((option) =>
        withChoiceOptionDetail(currentChoice.kinds, option),
      ) ?? []
    );
  });

  /** Виды, варианты которых ищут в справочнике: их не больше двух. */
  const searchKinds = computed(() =>
    getSearchedChoiceKinds(toValue(choice), context.value).filter(
      (kind) => getKindSearch(kind) !== null,
    ),
  );

  /**
   * Раздел поиска вида с ограничениями выбора.
   * @param kind - вид выбора
   */
  function getSearchSource(kind: ChoiceKind | undefined): CatalogSearchSource {
    const base = (kind && getKindSearch(kind)) || SPELL_SEARCH;

    if (base !== SPELL_SEARCH) {
      return base;
    }

    const currentChoice = toValue(choice);
    const levels = getSpellLevels(currentChoice);
    const schools = currentChoice.spellFilter?.schools ?? [];

    return {
      ...base,
      filter: {
        ...(levels.length ? { level: levels } : {}),
        ...(schools.length ? { school: schools } : {}),
        ...(classIds.value.length ? { class: classIds.value } : {}),
      },
    };
  }

  const needsSearch = computed(() => searchKinds.value.length > 0);

  // «Инструмент или оружие» ищется сразу в двух разделах
  const primary = useCatalogSearch(() => getSearchSource(searchKinds.value[0]));

  const secondary = useCatalogSearch(() =>
    getSearchSource(searchKinds.value[1]),
  );

  const searchTerm = computed({
    get: () => primary.searchTerm.value,
    set: (term: string) => {
      primary.searchTerm.value = term;
      secondary.searchTerm.value = searchKinds.value[1] ? term : '';
    },
  });

  const isLoading = computed(
    () => primary.isLoading.value || secondary.isLoading.value,
  );

  /** Найденное поиском: у заклинаний и черт значение — адрес, у прочего — название. */
  const searchOptions = computed<Array<SheetChoiceOption>>(() => {
    const currentChoice = toValue(choice);
    const found = [primary.options.value, secondary.options.value];

    return searchKinds.value.flatMap((kind, index) => {
      const byName = kind === 'tool' || kind === 'weapon';

      return decorateChoiceOptions(
        currentChoice,
        context.value,
        (found[index] ?? []).map((option) =>
          withChoiceOptionDetail(
            currentChoice.kinds,
            {
              value: toChoiceAnswer(
                currentChoice,
                kind,
                byName ? option.name : option.url,
              ),
              label: option.name,
              caption: option.caption,
            },
            option.url,
          ),
        ),
      );
    });
  });

  /** Сбрасывает поиск, например при закрытии окна. */
  function reset(): void {
    primary.reset();
    secondary.reset();
  }

  watch(
    () => {
      const currentChoice = toValue(choice);
      const filter = currentChoice.spellFilter;

      const fromChoice = filter?.classesFromChoiceKey
        ? (toValue(source).choiceAnswers[filter.classesFromChoiceKey] ?? [])
        : [];

      return uniq([
        ...(filter?.classes ?? []).map((ref) => ref.url),
        ...fromChoice,
      ])
        .filter(Boolean)
        .join('|');
    },
    async (joined) => {
      const urls = joined ? joined.split('|') : [];
      const ids = await Promise.all(urls.map(resolveClassId));

      classIds.value = ids.filter((id): id is number => id !== null);
    },
    { immediate: true },
  );

  return {
    staticOptions,
    searchOptions,
    needsSearch,
    searchKinds,
    searchTerm,
    isLoading,
    reset,
  };
}
