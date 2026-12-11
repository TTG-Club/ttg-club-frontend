import type { Ref, ShallowRef } from 'vue';

import type { SpellLinkOptions, SpellLinks } from '../model';

import { fetchSpellLinkOptions, fetchSpellLinks } from '../model';

/** Возвращаемое значение useSpellLinks. */
export interface UseSpellLinksReturn {
  /** Классы, подклассы и расы заклинания; правятся в форме. */
  links: Ref<SpellLinks>;
  options: ShallowRef<SpellLinkOptions>;
  isLoading: Ref<boolean>;
  /**
   * Связи и списки загружены. Иначе форма их не отправляет, и бэкенд
   * оставляет связи как были: пустой список их бы стёр.
   */
  isReady: Ref<boolean>;
  isError: Ref<boolean>;
}

/** Связи нового заклинания. */
function createEmptyLinks(): SpellLinks {
  return { classIds: [], subclasses: [], raceIds: [] };
}

/**
 * Классы, подклассы и расы заклинания и списки для их выбора.
 * @param spellId - идентификатор заклинания; без него — новое заклинание
 */
export function useSpellLinks(
  spellId: number | undefined,
): UseSpellLinksReturn {
  const links = ref<SpellLinks>(createEmptyLinks());

  const options = shallowRef<SpellLinkOptions>({
    classes: [],
    subclasses: [],
    races: [],
  });

  const isLoading = ref(false);
  const isReady = ref(false);
  const isError = ref(false);

  onMounted(async () => {
    isLoading.value = true;

    try {
      const [loadedOptions, loadedLinks] = await Promise.all([
        fetchSpellLinkOptions(),
        spellId === undefined
          ? Promise.resolve(createEmptyLinks())
          : fetchSpellLinks(spellId),
      ]);

      options.value = loadedOptions;
      links.value = loadedLinks;
      isReady.value = true;
    } catch {
      isError.value = true;
    } finally {
      isLoading.value = false;
    }
  });

  return { links, options, isLoading, isReady, isError };
}
