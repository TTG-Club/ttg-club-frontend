<script setup lang="ts">
  import type { ContentDescription } from '~content/model';

  import type {
    CatalogRow,
    HitPointsGainMode,
    SheetDocument,
    SheetSpell,
  } from '../model';

  import { ContentRender } from '~content/render';

  import { useLevelUpWizard } from '../composables';
  import {
    createSpellCatalogPreset,
    findSource,
    formatModifier,
    getAbilityModifier,
    getChoiceAnswers,
    getClassFeatureSourceUrl,
    getHitPointGain,
    getSheetStats,
    getSourceChoices,
    getSourceLevel,
    HIT_POINTS_GAIN_LABELS,
    HIT_POINTS_GAIN_MODES,
    isAbilityImprovementFeature,
    LEVEL_UP_TEXT,
    loadCatalogSpell,
    SHEET_ICON,
    SPELL_ADD_TEXT,
    SPELL_CATALOG_SOURCE,
    WIZARD_SECTION_CLASS,
    WIZARD_SECTION_TITLE_CLASS,
  } from '../model';
  import SheetAbilityImprovement from './SheetAbilityImprovement.vue';
  import SheetCatalogAddModal from './SheetCatalogAddModal.vue';
  import SheetSourceChoices from './SheetSourceChoices.vue';

  /** Раздел шага: хиты, подкласс, умения, увеличение, заклинания. */
  type StepPart =
    'hitPoints' | 'subclass' | 'features' | 'improvement' | 'spells';

  /**
   * Тело шага мастера уровня: хиты за уровень, подкласс на его уровне,
   * умения уровня карточками с выборами и описанием, «Увеличение характеристик»
   * (характеристики или черта) и новые заклинания из справочника. Работает
   * с текущим шагом общего мастера; набор разделов задаёт родитель — окно
   * нового класса раскладывает их по вкладкам.
   */
  const {
    parts = ['hitPoints', 'subclass', 'features', 'improvement', 'spells'],
    isCollapsed = false,
  } = defineProps<{
    parts?: ReadonlyArray<StepPart>;
    /** Карточки умений сначала свёрнуты: у нового класса их много. */
    isCollapsed?: boolean;
  }>();

  const wizard = useLevelUpWizard();

  const { isLoading, currentStep, draft, sheetClass, archetypeOptions } =
    wizard;

  const isSpellPickerOpen = ref(false);
  /** Карточки, которые игрок свернул или развернул против исходного вида. */
  const toggledIds = ref<ReadonlySet<string>>(new Set());

  /**
   * Раздел показан.
   * @param part - раздел шага
   */
  function hasPart(part: StepPart): boolean {
    return parts.includes(part);
  }

  /** Хиты нового основного класса не выбирают: максимум кости, дальше среднее. */
  const primaryHint = computed(() => {
    const step = currentStep.value;

    if (!step?.isPrimary) {
      return '';
    }

    return step.classLevel > 1
      ? LEVEL_UP_TEXT.hitPointsPrimary
      : LEVEL_UP_TEXT.hitPointsFirst;
  });

  const constitution = computed(() =>
    currentStep.value
      ? getAbilityModifier(
          getSheetStats(currentStep.value.before).abilities.CONSTITUTION,
        )
      : 0,
  );

  const constitutionLabel = computed(
    () =>
      `${LEVEL_UP_TEXT.constitution}: ${formatModifier(constitution.value)} ${LEVEL_UP_TEXT.perLevel}`,
  );

  /**
   * Пояснение способа прироста хитов.
   * @param mode - способ прироста
   * @param hitDie - кость хитов класса
   */
  function getModeDescription(mode: HitPointsGainMode, hitDie: number): string {
    return mode === 'roll'
      ? `1к${hitDie} ${LEVEL_UP_TEXT.hitPointsRollHint}`
      : `+${getHitPointGain(mode, hitDie, constitution.value, null, false)} ${LEVEL_UP_TEXT.hitPointsPerLevel}`;
  }

  const modeOptions = computed(() =>
    HIT_POINTS_GAIN_MODES.map((mode) => ({
      value: mode,
      label: HIT_POINTS_GAIN_LABELS[mode],
      description: getModeDescription(mode, currentStep.value?.hitDie ?? 0),
    })),
  );

  const isRollMode = computed(
    () => currentStep.value?.hitPointsMode === 'roll',
  );

  const isRollPending = computed(
    () => isRollMode.value && currentStep.value?.roll === null,
  );

  const rollLabel = computed(() => {
    const action = isRollPending.value
      ? LEVEL_UP_TEXT.rollDie
      : LEVEL_UP_TEXT.rerollDie;

    return `${action} 1к${currentStep.value?.hitDie ?? ''}`;
  });

  const rolledLabel = computed(() =>
    isRollMode.value && currentStep.value?.roll
      ? `${LEVEL_UP_TEXT.rolled}: ${currentStep.value.roll} ${formatModifier(constitution.value)}`
      : '',
  );

  /**
   * Карточка умения с видом, зависящим от того, что в ней есть.
   * @param card - содержимое карточки
   * @param card.id - ключ карточки
   */
  function toCard<
    Card extends {
      id: string;
      description: ContentDescription | null;
      hasChoices: boolean;
    },
  >(
    card: Card,
  ): Card & { hasBody: boolean; isExpanded: boolean; chevron: string } {
    const hasBody = card.hasChoices || Boolean(card.description?.length);
    const isExpanded = hasBody && isCollapsed === toggledIds.value.has(card.id);

    return {
      ...card,
      hasBody,
      isExpanded,
      chevron: isExpanded ? 'tabler:chevron-up' : 'tabler:chevron-down',
    };
  }

  /**
   * Карточки шага: новые умения, взятые раньше, у которых вырос выбор, и
   * повторы умений, растущие с уровнем, — у них есть только описание.
   */
  const featureCards = computed(() => {
    const step = currentStep.value;

    if (!step) {
      return [];
    }

    const owner = step.after.classes.find(
      (candidate) => candidate.id === step.classId,
    );

    const entries = new Map(
      step.features.map((entry) => [
        getClassFeatureSourceUrl(
          owner?.url ?? null,
          entry.id.slice(step.classId.length + 1),
        ),
        entry,
      ]),
    );

    const sourceCards = [...step.sourceIds, ...step.grownSourceIds].flatMap(
      (id) => {
        const source = findSource(draft.value, id);

        if (!source || source.kind === 'class' || isImprovementFeature(id)) {
          return [];
        }

        const entry = entries.get(source.url ?? '');

        entries.delete(source.url ?? '');

        const choices = getSourceChoices(
          source,
          getSourceLevel(draft.value, source),
        );

        return [
          toCard({
            id,
            sourceId: id,
            name: source.name,
            badge: getCardBadge(entry?.className, source.level),
            description: entry?.description ?? null,
            hasChoices: choices.length > 0,
            pending: choices.filter(
              (choice) =>
                getChoiceAnswers(source, choice).length < choice.count,
            ).length,
          }),
        ];
      },
    );

    return [
      ...sourceCards,
      ...[...entries.values()].map((entry) =>
        toCard({
          id: entry.id,
          sourceId: null,
          name: entry.name,
          badge: getCardBadge(entry.className, entry.level),
          description: entry.description,
          hasChoices: false,
          pending: 0,
        }),
      ),
    ];
  });

  /**
   * «Увеличение характеристик» как умение: оно спрашивается своим разделом.
   * @param id - источник умения
   */
  function isImprovementFeature(id: string): boolean {
    return isAbilityImprovementFeature(findSource(draft.value, id)?.name ?? '');
  }

  /**
   * Чьё умение и какого уровня.
   * @param className - класс или подкласс
   * @param level - уровень умения
   */
  function getCardBadge(
    className: string | undefined,
    level: number | null,
  ): string {
    return [
      className ?? currentStep.value?.className,
      level ? `${level} ${LEVEL_UP_TEXT.levelWord}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  const spellGrowth = computed(() => currentStep.value?.spellGrowth ?? null);

  /** Раздел заклинаний: класс узнаёт новые или у него есть ячейки. */
  const isSpellStep = computed(() => {
    const growth = spellGrowth.value;

    return Boolean(
      growth && (growth.cantrips || growth.spells || growth.maxLevel),
    );
  });

  const spellGrowthLabel = computed(() => {
    const growth = spellGrowth.value;

    if (!growth) {
      return '';
    }

    return [
      growth.cantrips
        ? `${LEVEL_UP_TEXT.newCantrips}: +${growth.cantrips}`
        : '',
      growth.spells ? `${LEVEL_UP_TEXT.newSpells}: +${growth.spells}` : '',
      growth.maxLevel
        ? `${LEVEL_UP_TEXT.maxSpellLevel}: ${growth.maxLevel}`
        : '',
    ]
      .filter(Boolean)
      .join(' · ');
  });

  /** Заклинания, добавленные этим шагом. */
  const stepSpells = computed(() => {
    const step = currentStep.value;

    if (!step) {
      return [];
    }

    const before = new Set(step.before.spells.map((spell) => spell.id));

    return draft.value.spells.filter((spell) => !before.has(spell.id));
  });

  const spellUrls = computed(() =>
    draft.value.spells.flatMap((spell) => (spell.url ? [spell.url] : [])),
  );

  const spellPreset = computed(() =>
    createSpellCatalogPreset(
      sheetClass.value ? [sheetClass.value.name] : [],
      spellGrowth.value?.maxLevel ?? 0,
    ),
  );

  /**
   * Способ прироста хитов.
   * @param value - выбранное в списке
   */
  function setMode(value: unknown): void {
    const mode = HIT_POINTS_GAIN_MODES.find((candidate) => candidate === value);

    if (mode) {
      wizard.setHitPointsMode(mode);
    }
  }

  /**
   * Подкласс шага.
   * @param url - адрес архетипа
   */
  function setSubclass(url: string): void {
    void wizard.setSubclass(url);
  }

  /**
   * Черта вместо увеличения характеристик.
   * @param sourceId - источник увеличения
   * @param url - адрес черты
   */
  function setFeat(sourceId: string, url: string): void {
    void wizard.setImprovementFeat(sourceId, url);
  }

  /**
   * Черновик после ответа на выбор.
   * @param next - новый черновик
   */
  function setDraft(next: SheetDocument): void {
    wizard.setDraft(next);
  }

  /**
   * Сворачивает или разворачивает карточку умения.
   * @param id - ключ карточки
   */
  function toggleCard(id: string): void {
    const next = new Set(toggledIds.value);

    if (!next.delete(id)) {
      next.add(id);
    }

    toggledIds.value = next;
  }

  /**
   * Заклинание справочника для листа.
   * @param row - строка окна добавления
   */
  function loadSpell(row: CatalogRow): Promise<SheetSpell> {
    return loadCatalogSpell({ name: row.name, url: row.url, caption: '' });
  }

  /** Вид дровера описания: у окна заклинаний он один. */
  function getSpellPreviewType(): 'spell' {
    return 'spell';
  }

  /**
   * Добавляет заклинания шага в черновик.
   * @param spells - загруженные заклинания
   */
  function addSpells(spells: Array<SheetSpell>): void {
    setDraft({ ...draft.value, spells: [...draft.value.spells, ...spells] });
  }

  /**
   * Убирает заклинание, добавленное шагом.
   * @param id - заклинание листа
   */
  function removeSpell(id: string): void {
    setDraft({
      ...draft.value,
      spells: draft.value.spells.filter((spell) => spell.id !== id),
    });
  }

  function openSpellPicker(): void {
    isSpellPickerOpen.value = true;
  }
</script>

<template>
  <div
    v-if="currentStep"
    class="flex flex-col gap-3"
  >
    <section
      v-if="hasPart('hitPoints')"
      :class="WIZARD_SECTION_CLASS"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-x-2">
        <h4 :class="WIZARD_SECTION_TITLE_CLASS">
          {{ LEVEL_UP_TEXT.hitPoints }}
        </h4>

        <span class="text-xs text-dimmed">{{ constitutionLabel }}</span>
      </div>

      <p
        v-if="primaryHint"
        class="text-sm text-muted"
      >
        {{ primaryHint }}
      </p>

      <template v-else>
        <URadioGroup
          :model-value="currentStep.hitPointsMode"
          :items="modeOptions"
          variant="list"
          color="primary"
          @update:model-value="setMode"
        />

        <UButton
          v-if="isRollMode"
          :label="rollLabel"
          :icon="SHEET_ICON.dice"
          color="primary"
          variant="soft"
          block
          @click.left.exact.prevent="wizard.rollHitDie()"
        />

        <span
          v-if="rolledLabel"
          class="text-sm text-muted"
        >
          {{ rolledLabel }}
        </span>
      </template>

      <div class="flex items-center justify-between text-sm">
        <span class="text-muted">{{ LEVEL_UP_TEXT.hitPointsMax }}</span>

        <span
          v-if="isRollPending"
          class="text-dimmed italic"
        >
          {{ LEVEL_UP_TEXT.rollPending }}
        </span>

        <span
          v-else
          class="font-bold text-highlighted"
        >
          +{{ currentStep.hitPointGain }}
        </span>
      </div>
    </section>

    <section
      v-if="hasPart('subclass') && currentStep.isSubclassStep"
      :class="WIZARD_SECTION_CLASS"
    >
      <h4 :class="WIZARD_SECTION_TITLE_CLASS">
        {{ LEVEL_UP_TEXT.subclass }}
      </h4>

      <USelectMenu
        :model-value="currentStep.subclass?.url"
        :items="archetypeOptions"
        value-key="value"
        :placeholder="LEVEL_UP_TEXT.subclassPlaceholder"
        :loading="isLoading"
        :disabled="isLoading"
        class="w-full"
        @update:model-value="setSubclass"
      />
    </section>

    <section
      v-if="hasPart('features')"
      class="flex flex-col gap-2"
    >
      <h4 :class="WIZARD_SECTION_TITLE_CLASS">
        {{ LEVEL_UP_TEXT.features }}
      </h4>

      <p
        v-if="!featureCards.length"
        class="text-xs text-dimmed italic"
      >
        {{ LEVEL_UP_TEXT.noFeatures }}
      </p>

      <div
        v-for="card in featureCards"
        :key="card.id"
        class="rounded-lg border border-default/50 bg-elevated/20"
      >
        <button
          type="button"
          class="flex w-full flex-wrap items-center gap-2 rounded-lg p-3 text-left transition-colors"
          :class="{ 'cursor-pointer hover:bg-elevated/40': card.hasBody }"
          :aria-expanded="card.isExpanded"
          :disabled="!card.hasBody"
          @click.left.exact.prevent="toggleCard(card.id)"
        >
          <UIcon
            v-if="card.hasBody"
            :name="card.chevron"
            class="size-4 shrink-0 text-muted"
          />

          <span class="min-w-0 grow text-sm font-bold text-highlighted">
            {{ card.name }}
          </span>

          <UBadge
            v-if="card.pending"
            :label="LEVEL_UP_TEXT.pendingBadge"
            color="warning"
            variant="subtle"
            size="sm"
          />

          <UBadge
            :label="card.badge"
            color="neutral"
            variant="subtle"
            size="sm"
          />
        </button>

        <div
          v-if="card.isExpanded"
          class="flex flex-col gap-3 border-t border-default/50 p-3"
        >
          <SheetSourceChoices
            v-if="card.sourceId"
            :document="draft"
            :source-id="card.sourceId"
            @change="setDraft"
          />

          <div
            v-if="card.description"
            class="flex flex-col gap-1"
          >
            <span :class="WIZARD_SECTION_TITLE_CLASS">
              {{ LEVEL_UP_TEXT.featureDescription }}
            </span>

            <ContentRender :content="card.description" />
          </div>
        </div>
      </div>
    </section>

    <template v-if="hasPart('improvement')">
      <SheetAbilityImprovement
        v-for="(id, index) in currentStep.improvementSourceIds"
        :key="index"
        :document="draft"
        :source-id="id"
        :is-loading="isLoading"
        @change="setDraft"
        @feat="setFeat(id, $event)"
        @reset="wizard.resetImprovement(id)"
      />
    </template>

    <section
      v-if="hasPart('spells') && isSpellStep"
      :class="WIZARD_SECTION_CLASS"
    >
      <h4 :class="WIZARD_SECTION_TITLE_CLASS">
        {{ LEVEL_UP_TEXT.spells }}
      </h4>

      <p
        v-if="spellGrowthLabel"
        class="text-sm text-toned"
      >
        {{ spellGrowthLabel }}
      </p>

      <div
        v-if="stepSpells.length"
        class="flex flex-wrap gap-1.5"
      >
        <UBadge
          v-for="spell in stepSpells"
          :key="spell.id"
          :label="spell.name"
          color="primary"
          variant="subtle"
          trailing-icon="tabler:x"
          class="cursor-pointer"
          @click.left.exact.prevent="removeSpell(spell.id)"
        />
      </div>

      <UButton
        :label="LEVEL_UP_TEXT.addSpells"
        :icon="SHEET_ICON.add"
        color="neutral"
        variant="outline"
        size="sm"
        class="self-start"
        @click.left.exact.prevent="openSpellPicker"
      />
    </section>

    <SheetCatalogAddModal
      v-model:open="isSpellPickerOpen"
      :title="SPELL_ADD_TEXT.title"
      :source="SPELL_CATALOG_SOURCE"
      :taken-urls="spellUrls"
      :taken-label="SPELL_ADD_TEXT.added"
      :loader="loadSpell"
      :preview-type="getSpellPreviewType"
      :preset="spellPreset"
      @add="addSpells"
    />
  </div>
</template>
