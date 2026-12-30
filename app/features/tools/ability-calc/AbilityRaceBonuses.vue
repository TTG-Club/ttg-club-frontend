<script setup lang="ts">
  import type {
    AbilityKey,
    AbilityRace,
    AbilityRaceBase,
    AbilityRaceChoice,
    AbilitySplit,
  } from '../model';

  import {
    ABILITIES,
    ABILITY_CALC_TEXT,
    ABILITY_SPLITS,
    assignUnique,
    resolveRaceChoice,
  } from '../model';

  /**
   * Раса и подраса с их бонусами к характеристикам. Бонусы на выбор («к
   * одной», «+2 и +1 / +1 к трём») распределяются по ячейкам, каждой
   * ячейке — своя характеристика.
   */
  const { races } = defineProps<{
    races: Array<AbilityRace>;
  }>();

  const choice = defineModel<AbilityRaceChoice>({ required: true });

  /**
   * Пункт списка рас: название с книгой, как в старом SPA.
   * @param race - раса или подраса
   */
  function toItem(race: AbilityRaceBase) {
    const source = race.source?.shortName;

    return {
      label: source ? `${race.name.rus} (${source})` : race.name.rus,
      value: race.url,
    };
  }

  const raceItems = computed(() =>
    races.map(toItem).toSorted((a, b) => a.label.localeCompare(b.label, 'ru')),
  );

  const resolved = computed(() => resolveRaceChoice(races, choice.value));

  const subraceItems = computed(() => resolved.value.subraces.map(toItem));

  const abilityItems = computed(() =>
    ABILITIES.map((ability) => ({
      label: ability.name,
      value: ability.key,
      chip: resolved.value.keys.includes(ability.key)
        ? { color: 'primary' as const }
        : undefined,
    })),
  );

  const splitItems = [...ABILITY_SPLITS];

  /**
   * Меняет расу; подраса и бонусы выбираются заново.
   * @param raceUrl - раса; пусто — отменить выбор
   */
  function setRace(raceUrl: string | null | undefined): void {
    choice.value = { raceUrl: raceUrl ?? undefined, keys: [] };
  }

  /**
   * Меняет подрасу; бонусы распределяются заново.
   * @param subraceUrl - подраса; пусто — отменить выбор
   */
  function setSubrace(subraceUrl: string | null | undefined): void {
    choice.value = {
      raceUrl: choice.value.raceUrl,
      subraceUrl: subraceUrl ?? undefined,
      keys: [],
    };
  }

  /**
   * Меняет набор бонусов; они распределяются заново.
   * @param split - «+2 и +1» или «+1 к трём»
   */
  function setSplit(split: AbilitySplit): void {
    choice.value = { ...choice.value, split, keys: [] };
  }

  /**
   * Назначает характеристику ячейке бонуса.
   * @param index - ячейка
   * @param key - характеристика; пусто — снять
   */
  function assign(index: number, key: AbilityKey | null | undefined): void {
    choice.value = {
      ...choice.value,
      keys: assignUnique(resolved.value.keys, index, key ?? undefined),
    };
  }
</script>

<template>
  <div class="flex flex-col gap-4">
    <UFormField :label="ABILITY_CALC_TEXT.race">
      <USelectMenu
        :model-value="choice.raceUrl"
        :items="raceItems"
        :placeholder="ABILITY_CALC_TEXT.racePlaceholder"
        :disabled="!raceItems.length"
        value-key="value"
        clear
        class="w-full"
        @update:model-value="setRace"
      />
    </UFormField>

    <UFormField
      v-if="subraceItems.length"
      :label="ABILITY_CALC_TEXT.subrace"
    >
      <USelectMenu
        :model-value="choice.subraceUrl"
        :items="subraceItems"
        :placeholder="ABILITY_CALC_TEXT.subracePlaceholder"
        :search-input="false"
        value-key="value"
        clear
        class="w-full"
        @update:model-value="setSubrace"
      />
    </UFormField>

    <UFormField
      v-if="resolved.isSplit"
      :label="ABILITY_CALC_TEXT.split"
    >
      <USelect
        :model-value="resolved.split"
        :items="splitItems"
        :placeholder="ABILITY_CALC_TEXT.splitPlaceholder"
        class="w-full"
        @update:model-value="setSplit"
      />
    </UFormField>

    <UFormField
      v-if="resolved.slots.length"
      :label="ABILITY_CALC_TEXT.bonuses"
    >
      <div class="flex flex-col gap-2">
        <UFieldGroup
          v-for="(value, index) in resolved.slots"
          :key="index"
          class="w-full"
        >
          <UBadge
            :label="`+${value}`"
            color="neutral"
            variant="subtle"
            size="lg"
            class="w-12 shrink-0 justify-center"
          />

          <USelectMenu
            :model-value="resolved.keys[index]"
            :items="abilityItems"
            :placeholder="ABILITY_CALC_TEXT.bonusPlaceholder"
            :search-input="false"
            value-key="value"
            clear
            class="w-full"
            @update:model-value="assign(index, $event)"
          />
        </UFieldGroup>
      </div>
    </UFormField>
  </div>
</template>
