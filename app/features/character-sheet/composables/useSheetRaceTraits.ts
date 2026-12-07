import type { ComputedRef } from 'vue';

import type { RaceTrait } from '../model';

import { fetchCatalogRaw, parseRaceTraits } from '../model';
import { useCharacterSheet } from './useCharacterSheet';

/** Возвращаемое значение useSheetRaceTraits. */
export interface UseSheetRaceTraitsReturn {
  /** Умения расы листа; пусто, пока карточка не загружена или расы нет. */
  traits: ComputedRef<Array<RaceTrait>>;
}

/**
 * Умения расы открытого листа из карточки справочника. Карточка грузится
 * один раз на адрес и живёт, пока открыт лист; ошибка — умений просто нет.
 */
export const useSheetRaceTraits = createSharedComposable(
  (): UseSheetRaceTraitsReturn => {
    const { document } = useCharacterSheet();

    const loaded = shallowRef<ReadonlyMap<string, Array<RaceTrait>>>(new Map());

    const url = computed(() => document.value.race?.url ?? null);

    watch(
      url,
      async (next) => {
        if (!next || loaded.value.has(next)) {
          return;
        }

        try {
          const traits = parseRaceTraits(await fetchCatalogRaw(next));

          loaded.value = new Map(loaded.value).set(next, traits);
        } catch {
          loaded.value = new Map(loaded.value).set(next, []);
        }
      },
      { immediate: true },
    );

    const traits = computed(() =>
      url.value ? (loaded.value.get(url.value) ?? []) : [],
    );

    return { traits };
  },
);
