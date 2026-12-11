<script setup lang="ts">
  import type { SpellLinkOptions, SpellLinks } from '../model';

  import {
    getDefaultSubclassLevel,
    SPELL_LINKS_TEXT,
    SPELL_SUBCLASS_MAX_LEVEL,
    SPELL_SUBCLASS_SPELL_LEVEL_TYPE,
    WORKSHOP_ICON,
  } from '../model';

  /**
   * Кому доступно заклинание: списки заклинаний классов, таблицы заклинаний
   * подклассов (с уровнем) и расы. Пока списки не загружены, поля закрыты.
   */
  const { options, spellLevel, isLoading, isDisabled } = defineProps<{
    options: SpellLinkOptions;
    /** Круг заклинания: от него уровень нового подкласса. */
    spellLevel: number;
    isLoading: boolean;
    isDisabled: boolean;
  }>();

  const links = defineModel<SpellLinks>({ required: true });

  /** Строка подкласса в списке: подпись и единица уровня. */
  interface SubclassRowView {
    key: string;
    label: string;
    levelUnit: string;
  }

  const classItems = computed(() =>
    options.classes.map((heroClass) => ({
      label: heroClass.name,
      value: heroClass.id,
      description: heroClass.source,
    })),
  );

  const raceItems = computed(() =>
    options.races.map((race) => ({
      label: race.parentName ? `${race.parentName}: ${race.name}` : race.name,
      value: race.id,
      description: race.source,
    })),
  );

  const subclassesById = computed(
    () =>
      new Map(options.subclasses.map((subclass) => [subclass.id, subclass])),
  );

  const subclassItems = computed(() => {
    const added = new Set(
      links.value.subclasses.map((link) => link.archetypeId),
    );

    return options.subclasses.map((subclass) => ({
      label: `${subclass.className}: ${subclass.name}`,
      value: subclass.id,
      description: subclass.source,
      disabled: added.has(subclass.id),
    }));
  });

  const subclassRows = computed<Array<SubclassRowView>>(() =>
    links.value.subclasses.map((link, index) => {
      const subclass = subclassesById.value.get(link.archetypeId);

      return {
        key: `${link.archetypeId}-${index}`,
        label: subclass
          ? `${subclass.className}: ${subclass.name}`
          : `#${link.archetypeId}`,
        levelUnit:
          subclass?.spellLevelType === SPELL_SUBCLASS_SPELL_LEVEL_TYPE
            ? SPELL_LINKS_TEXT.spellLevel
            : SPELL_LINKS_TEXT.classLevel,
      };
    }),
  );

  /** Выбор в списке добавления: после добавления он снова пуст. */
  const subclassToAdd = ref<number>();

  /**
   * Добавляет подкласс с уровнем по кругу заклинания.
   * @param archetypeId - выбранный подкласс
   */
  function addSubclass(archetypeId: number | undefined): void {
    const subclass =
      archetypeId === undefined
        ? undefined
        : subclassesById.value.get(archetypeId);

    if (subclass) {
      links.value.subclasses.push({
        archetypeId: subclass.id,
        level: getDefaultSubclassLevel(spellLevel, subclass),
      });
    }

    subclassToAdd.value = undefined;
  }

  /**
   * Меняет уровень подкласса.
   * @param index - номер строки
   * @param level - новый уровень; пустое поле его не меняет
   */
  function updateSubclassLevel(index: number, level: number | null): void {
    const link = links.value.subclasses[index];

    if (link && level !== null) {
      link.level = level;
    }
  }

  /**
   * Убирает подкласс.
   * @param index - номер строки
   */
  function removeSubclass(index: number): void {
    links.value.subclasses.splice(index, 1);
  }
</script>

<template>
  <div class="flex flex-col gap-3 rounded-lg border border-default p-3">
    <span class="text-sm font-semibold text-highlighted">
      {{ SPELL_LINKS_TEXT.title }}
    </span>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <UFormField :label="SPELL_LINKS_TEXT.classes">
        <USelectMenu
          v-model="links.classIds"
          :items="classItems"
          :loading="isLoading"
          :disabled="isDisabled"
          :placeholder="SPELL_LINKS_TEXT.placeholder"
          value-key="value"
          class="w-full"
          multiple
        />
      </UFormField>

      <UFormField :label="SPELL_LINKS_TEXT.races">
        <USelectMenu
          v-model="links.raceIds"
          :items="raceItems"
          :loading="isLoading"
          :disabled="isDisabled"
          :placeholder="SPELL_LINKS_TEXT.placeholder"
          value-key="value"
          class="w-full"
          multiple
        />
      </UFormField>
    </div>

    <UFormField
      :label="SPELL_LINKS_TEXT.subclasses"
      :help="SPELL_LINKS_TEXT.subclassesHelp"
    >
      <div class="flex flex-col gap-2">
        <div
          v-for="(row, index) in subclassRows"
          :key="row.key"
          class="flex items-center gap-2"
        >
          <span class="min-w-0 grow truncate text-sm">{{ row.label }}</span>

          <UInputNumber
            :model-value="links.subclasses[index]?.level"
            :min="1"
            :max="SPELL_SUBCLASS_MAX_LEVEL"
            :disabled="isDisabled"
            class="w-24 shrink-0"
            @update:model-value="updateSubclassLevel(index, $event)"
          />

          <span class="w-28 shrink-0 text-xs text-muted">
            {{ row.levelUnit }}
          </span>

          <UButton
            :icon="WORKSHOP_ICON.remove"
            :aria-label="SPELL_LINKS_TEXT.removeSubclass"
            :disabled="isDisabled"
            color="error"
            variant="ghost"
            @click.left.exact.prevent="removeSubclass(index)"
          />
        </div>

        <USelectMenu
          :model-value="subclassToAdd"
          :items="subclassItems"
          :loading="isLoading"
          :disabled="isDisabled"
          :placeholder="SPELL_LINKS_TEXT.addSubclass"
          value-key="value"
          class="w-full"
          @update:model-value="addSubclass"
        />
      </div>
    </UFormField>
  </div>
</template>
