<script setup lang="ts">
  import type { AbilityScores } from '../model';

  import { isEqual } from 'es-toolkit';

  import { RACES_SECTION } from '~character/model';
  import { useSectionCopy } from '~section/composables';
  import { SectionLayout } from '~section/layout';
  import { buildListRequest, SECTION_PAGE_SIZE_ALL } from '~section/model';

  import {
    ABILITY_CALC_TEXT,
    ABILITY_METHODS,
    ABILITY_SETTINGS_DEFAULT,
    abilityRacesSchema,
    buildAssignedScores,
    getRollKeys,
    getRollValues,
    resolveRaceChoice,
    TOOLS_ICON,
  } from '../model';
  import AbilityPointBuy from './AbilityPointBuy.vue';
  import AbilityRaceBonuses from './AbilityRaceBonuses.vue';
  import AbilityRandom from './AbilityRandom.vue';
  import AbilitySettingsModal from './AbilitySettingsModal.vue';
  import AbilityStandard from './AbilityStandard.vue';
  import AbilityTable from './AbilityTable.vue';
  import {
    buildScoresQuery,
    buildSettingsQuery,
    parseAbilityQuery,
  } from './model';

  const api = useApi();
  const route = useRoute();
  const router = useRouter();
  const siteConfig = useSiteConfig();
  const { copyLink } = useSectionCopy();

  /**
   * Калькулятор характеристик: слева раса с бонусами, справа способ
   * получить значения и итог с модификаторами. У каждого способа свои
   * значения, переключение их не сбрасывает. Настройки и выбор можно открыть
   * по ссылке.
   */
  const { data: races } = await useAsyncData(
    'tools-ability-calc-races',
    async () =>
      abilityRacesSchema.parse(
        await api(RACES_SECTION.listUrl, {
          method: 'POST',
          body: buildListRequest({
            page: 0,
            size: SECTION_PAGE_SIZE_ALL,
            order: RACES_SECTION.order,
          }),
        }),
      ),
    { deep: false },
  );

  const shared = parseAbilityQuery(route.query);

  const settings = ref(shared.settings);
  const isSettingsOpen = ref(false);

  const method = ref(shared.state.method);
  const race = ref(shared.state.race);
  const rolls = ref(shared.state.rolls);
  const randomKeys = ref(shared.state.randomKeys);
  const pointBuySelected = ref(shared.state.pointBuy);
  const standardKeys = ref(shared.state.standardKeys);

  const methodItems = ABILITY_METHODS.map((item) => ({
    label: item.label,
    value: item.value,
    slot: item.value,
  }));

  // Начальные значения нужны серверу: таблица из ссылки готова сразу
  const random = ref<AbilityScores>(
    buildAssignedScores(
      getRollValues(shared.state.rolls, shared.settings.isRollOrder),
      getRollKeys(shared.state.randomKeys, shared.settings.isRollOrder),
    ),
  );

  const pointBuy = ref<AbilityScores>(shared.state.pointBuy);

  const standard = ref<AbilityScores>(
    buildAssignedScores(shared.settings.standard, shared.state.standardKeys),
  );

  const bonuses = computed(
    () => resolveRaceChoice(races.value ?? [], race.value).bonuses,
  );

  const isCustomized = computed(
    () => !isEqual(settings.value, ABILITY_SETTINGS_DEFAULT),
  );

  const scores = computed(() => {
    if (method.value === 'pointBuy') {
      return pointBuy.value;
    }

    return method.value === 'standard' ? standard.value : random.value;
  });

  function openSettings(): void {
    isSettingsOpen.value = true;
  }

  /**
   * Копирует ссылку на калькулятор.
   * @param query - параметры ссылки
   */
  function copyQueryLink(query: Record<string, string>): Promise<void> {
    const { fullPath } = router.resolve({ path: route.path, query });

    return copyLink(`${siteConfig.url}${fullPath}`);
  }

  function copySettings(): Promise<void> {
    return copyQueryLink(buildSettingsQuery(settings.value));
  }

  function copyScores(): Promise<void> {
    return copyQueryLink(
      buildScoresQuery({
        settings: settings.value,
        state: {
          method: method.value,
          race: race.value,
          rolls: rolls.value,
          randomKeys: randomKeys.value,
          pointBuy: pointBuySelected.value,
          standardKeys: standardKeys.value,
        },
      }),
    );
  }
</script>

<template>
  <SectionLayout
    :title="ABILITY_CALC_TEXT.title"
    is-full-width
  >
    <template #controls>
      <AbilityRaceBonuses
        v-model="race"
        :races="races ?? []"
      />
    </template>

    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap gap-3">
        <UChip
          :show="isCustomized"
          inset
        >
          <UButton
            :label="ABILITY_CALC_TEXT.settings"
            :icon="TOOLS_ICON.settings"
            color="neutral"
            variant="subtle"
            @click.left.exact.prevent="openSettings"
          />
        </UChip>

        <UButton
          :label="ABILITY_CALC_TEXT.copyScores"
          :icon="TOOLS_ICON.link"
          color="neutral"
          variant="subtle"
          @click.left.exact.prevent="copyScores"
        />

        <!-- Не в окне настроек: оно держит фокус, и копирование без -->
        <!-- Clipboard API кладёт в буфер пустую строку -->
        <UButton
          :label="ABILITY_CALC_TEXT.copySettings"
          :icon="TOOLS_ICON.link"
          :disabled="!isCustomized"
          color="neutral"
          variant="subtle"
          @click.left.exact.prevent="copySettings"
        />
      </div>

      <UTabs
        v-model="method"
        :items="methodItems"
        :unmount-on-hide="false"
        :aria-label="ABILITY_CALC_TEXT.methods"
        :ui="{ content: 'pt-4' }"
      >
        <template #random>
          <AbilityRandom
            v-model="random"
            v-model:rolls="rolls"
            v-model:keys="randomKeys"
            :is-roll-order="settings.isRollOrder"
          />
        </template>

        <template #pointBuy>
          <AbilityPointBuy
            v-model="pointBuy"
            v-model:selected="pointBuySelected"
            :settings="settings.pointBuy"
          />
        </template>

        <template #standard>
          <AbilityStandard
            v-model="standard"
            v-model:keys="standardKeys"
            :values="settings.standard"
          />
        </template>
      </UTabs>

      <AbilityTable
        :scores="scores"
        :bonuses="bonuses"
      />

      <AbilitySettingsModal
        v-model="settings"
        v-model:open="isSettingsOpen"
        :is-customized="isCustomized"
      />
    </div>
  </SectionLayout>
</template>
