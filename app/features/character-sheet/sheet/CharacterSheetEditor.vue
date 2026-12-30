<script setup lang="ts">
  import type { SheetTab } from '../model';

  import {
    useCharacterSheet,
    useSheetClassData,
    useSheetEditors,
    useSheetEditRequests,
    useSheetPresence,
    useSheetRollDialogs,
    useSheetStats,
  } from '../composables';
  import {
    SheetArmorClassModal,
    SheetHealthModal,
    SheetHealthQuickModal,
    SheetResourcesModal,
    SheetSpeedModal,
  } from '../dialogs';
  import {
    CHARACTER_SHEET_ROUTE,
    fetchSavedSheets,
    formatModifier,
    getSharedSheetRoute,
    ROLL_ACTION_LABELS,
    SHEET_BODY_LABELS,
    SHEET_DEFAULT_TAB,
    SHEET_EDIT_ACCESS_TEXT,
    SHEET_EDIT_ICON,
    SHEET_ICON,
    SHEET_LABELS,
    SHEET_READONLY_TEXT,
    SHEET_RIGHT_COLUMN_GAP,
    SHEET_TEXT,
    SHEET_WIDE_MIN_WIDTH,
  } from '../model';
  import SheetAbilities from './SheetAbilities.vue';
  import SheetDefencesPanel from './SheetDefencesPanel.vue';
  import SheetEditRequestsBanner from './SheetEditRequestsBanner.vue';
  import SheetEffects from './SheetEffects.vue';
  import SheetExhaustionPanel from './SheetExhaustionPanel.vue';
  import SheetFeatures from './SheetFeatures.vue';
  import SheetHeader from './SheetHeader.vue';
  import SheetHealthPanel from './SheetHealthPanel.vue';
  import SheetInventory from './SheetInventory.vue';
  import SheetNotes from './SheetNotes.vue';
  import SheetPersonality from './SheetPersonality.vue';
  import SheetProficienciesPanel from './SheetProficienciesPanel.vue';
  import SheetResourcesPanel from './SheetResourcesPanel.vue';
  import SheetSavingThrowsPanel from './SheetSavingThrowsPanel.vue';
  import SheetSkillsPanel from './SheetSkillsPanel.vue';
  import SheetSpeedTile from './SheetSpeedTile.vue';
  import SheetSpells from './SheetSpells.vue';
  import SheetStatTile from './SheetStatTile.vue';
  import SheetTabs from './SheetTabs.vue';

  /**
   * Лист персонажа целиком, в раскладке new.ttg.club: шапка, слева — плитки
   * показателей, здоровье, истощение, спасброски, владения, защиты, ресурсы и
   * навыки; справа — ряд характеристик и вкладки снаряжения, заклинаний,
   * особенностей, эффектов, личности и заметок. На узком листе сводка уходит
   * во вкладку «Основное», и разделы листаются свайпом. Правки сохраняются
   * сами. Лист, открытый по ссылке (`shareToken`), — только для чтения.
   */
  const { id = '', shareToken = '' } = defineProps<{
    /** Свой лист. */
    id?: string;
    /** Секрет ссылки: чужой лист только для чтения. */
    shareToken?: string;
  }>();

  const {
    sheetId,
    document,
    loadStatus,
    name,
    isLocked,
    isReadonly,
    isEditor,
    load,
    loadShared,
    ensureEditable,
    discardChanges,
  } = useCharacterSheet();

  const toast = useToast();

  /** Лист открыт на правку: отмечается на сервере, правки сливаются. */
  const editableSheetId = computed(() =>
    loadStatus.value === 'ready' && !isReadonly.value
      ? (sheetId.value ?? '')
      : '',
  );

  /** Лист свой: запросы на правки и управление доступом — только здесь. */
  const isOwnSheet = computed(
    () => Boolean(editableSheetId.value) && !isEditor.value,
  );

  // Совместная правка: пока лист открыт на правку (владельцем или
  // редактором), он отмечается на сервере, и по версии из ответа
  // автосохранение подтягивает чужие правки. Редактору отметка заодно
  // сообщает, что право отозвали
  const { otherUsers, isAccessLost } = useSheetPresence(
    editableSheetId,
    isEditor,
  );

  const presenceLabel = computed(() =>
    otherUsers.value.length
      ? `${SHEET_EDIT_ACCESS_TEXT.presence} ${otherUsers.value
          .map((user) => user.displayName)
          .join(', ')}`
      : '',
  );

  // Запросы на правки своего листа показываются баннером над ним.
  // Перечитываются при открытии листа и когда изменилась сводка входящих
  // запросов: новый запрос мог прийти, пока лист открыт. Цикла нет: решение
  // по запросу перечитывает сводку, сводка — список, а загрузка списка
  // сводку уже не трогает
  const { load: loadEditors } = useSheetEditors();
  const { count: incomingEditRequests } = useSheetEditRequests();

  watch(
    [editableSheetId, isOwnSheet, incomingEditRequests],
    ([currentSheetId, ownSheet]) => {
      if (ownSheet && currentSheetId) {
        void loadEditors(currentSheetId);
      }
    },
    { immediate: true },
  );

  /**
   * Право на правки отозвали, пока лист был открыт: несохранённое сохранить
   * уже нельзя, лист переоткрывается на просмотр по сохранённой ссылке, а без
   * неё (ссылку тоже отключили) — возвращаемся к списку листов.
   * @param lostSheetId - лист, к которому пропал доступ
   */
  async function leaveRevokedSheet(lostSheetId: string): Promise<void> {
    discardChanges();

    toast.add({
      title: SHEET_EDIT_ACCESS_TEXT.revokedTitle,
      description: SHEET_EDIT_ACCESS_TEXT.revokedDescription,
      color: 'warning',
      icon: SHEET_EDIT_ICON.revoked,
    });

    try {
      const { items } = await fetchSavedSheets();

      const saved = items.find(
        (item) => item.sheetId === lostSheetId && item.available,
      );

      await navigateTo(
        saved ? getSharedSheetRoute(saved.shareToken) : CHARACTER_SHEET_ROUTE,
        { replace: true },
      );
    } catch {
      await navigateTo(CHARACTER_SHEET_ROUTE, { replace: true });
    }
  }

  watch(
    () => isEditor.value && isAccessLost.value,
    (isLost) => {
      if (isLost && sheetId.value) {
        void leaveRevokedSheet(sheetId.value);
      }
    },
  );

  const notFoundTitle = computed(() =>
    shareToken ? SHEET_READONLY_TEXT.notFound : SHEET_TEXT.notFound,
  );

  const notFoundDescription = computed(() =>
    shareToken
      ? SHEET_READONLY_TEXT.notFoundDescription
      : SHEET_TEXT.notFoundDescription,
  );

  const { stats } = useSheetStats();
  const { openCheckDialog } = useSheetRollDialogs();

  // Механика классов грузится вместе с листом и живёт, пока он открыт
  useSheetClassData();

  const activeTab = ref<SheetTab>(SHEET_DEFAULT_TAB);
  const isArmorClassOpen = ref(false);
  const isSpeedOpen = ref(false);
  const isHealthOpen = ref(false);
  const isHealthQuickOpen = ref(false);
  const isResourcesOpen = ref(false);

  const proficiencyLabel = computed(() =>
    formatModifier(stats.value.proficiencyBonus),
  );

  /**
   * Раскладка плиток. Четыре встают в ряд (на телефоне — 2×2). Пятая,
   * пассивная Внимательность, идёт в тот же ряд, а где пять не влезают — три
   * плитки и под ними две.
   */
  const statTilesClass = computed(() =>
    document.value.showPassivePerception
      ? 'grid-cols-6 gap-2 *:col-span-2 *:nth-[n+4]:col-span-3 @min-[35rem]/tiles:grid-cols-5 @min-[35rem]/tiles:*:col-span-1 @min-[35rem]/tiles:*:nth-[n+4]:col-span-1 @min-[38rem]/tiles:gap-4'
      : 'grid-cols-2 gap-4 @md/tiles:grid-cols-4',
  );

  const initiativeLabel = computed(() =>
    formatModifier(stats.value.initiative),
  );

  useSeoMeta({
    title: () => name.value || SHEET_TEXT.title,
  });

  /** Загружает свой лист или лист по ссылке. */
  function loadSheet(): void {
    if (shareToken) {
      void loadShared(shareToken);
    } else if (id) {
      void load(id);
    }
  }

  watch(() => [id, shareToken], loadSheet, { immediate: true });

  // Раскладка зависит от ширины самого листа (контейнерные запросы `@5xl`), а
  // не окна. Меряем корень: он есть и до загрузки листа, поэтому к первой
  // отрисовке сетки ширина уже известна и сводка сразу встаёт на место
  const rootRef = useTemplateRef<HTMLElement>('root');
  const { width: rootWidth } = useElementSize(rootRef);

  const isWide = computed(() => rootWidth.value >= SHEET_WIDE_MIN_WIDTH);

  const [DefineSummary, ReuseSummary] = createReusableTemplate();

  // Высота вкладок в широком режиме равна левой колонке без ряда
  // характеристик: трек `1fr` высоту не ограничивает, и длинный список
  // заклинаний раздувал бы правую колонку. Внутри вкладки прокручиваются
  const leftColumnRef = useTemplateRef<HTMLElement>('leftColumn');
  const abilitiesRef = useTemplateRef<HTMLElement>('abilities');
  const { height: leftColumnHeight } = useElementSize(leftColumnRef);
  const { height: abilitiesHeight } = useElementSize(abilitiesRef);

  const tabsStyle = computed(() => {
    if (!isWide.value || leftColumnHeight.value <= 0) {
      return undefined;
    }

    const maxHeight = Math.max(
      0,
      Math.round(
        leftColumnHeight.value - abilitiesHeight.value - SHEET_RIGHT_COLUMN_GAP,
      ),
    );

    return { maxHeight: `${maxHeight}px` };
  });

  function retry(): void {
    loadSheet();
  }

  function openArmor(): void {
    if (!ensureEditable()) {
      return;
    }

    isArmorClassOpen.value = true;
  }

  function openSpeed(): void {
    if (!ensureEditable()) {
      return;
    }

    isSpeedOpen.value = true;
  }

  /**
   * Хиты: на запертом (игровом) листе — быстрое окно урона и лечения, на
   * отпертом — полная настройка здоровья.
   */
  function openHealth(): void {
    if (isReadonly.value) {
      ensureEditable();

      return;
    }

    if (isLocked.value) {
      isHealthQuickOpen.value = true;

      return;
    }

    isHealthOpen.value = true;
  }

  function openResources(): void {
    if (!ensureEditable()) {
      return;
    }

    isResourcesOpen.value = true;
  }

  /**
   * Окно броска инициативы: по правилам она идёт от Ловкости.
   * @param event - клик: Shift — с преимуществом, Ctrl/Cmd — с помехой
   */
  function rollInitiative(event: MouseEvent): void {
    void openCheckDialog({
      title: SHEET_LABELS.initiative,
      rollLabel: SHEET_LABELS.initiative,
      modifier: stats.value.initiative,
      ability: 'DEXTERITY',
      actionLabel: ROLL_ACTION_LABELS.initiative,
      context: { kind: 'initiative' },
      event,
    });
  }
</script>

<template>
  <div
    ref="root"
    class="@container mx-auto flex w-full max-w-350 flex-col gap-4 p-4"
  >
    <div
      v-if="loadStatus === 'pending' || loadStatus === 'idle'"
      class="flex flex-col gap-4"
    >
      <USkeleton class="h-24 w-1/2 rounded-lg" />

      <USkeleton class="h-24 w-full rounded-xl" />

      <USkeleton class="h-96 w-full rounded-xl" />
    </div>

    <UEmpty
      v-else-if="loadStatus === 'notFound'"
      :icon="SHEET_ICON.empty"
      :title="notFoundTitle"
      :description="notFoundDescription"
      variant="naked"
      class="py-16"
    >
      <template #actions>
        <UButton
          :label="SHEET_TEXT.backToList"
          :to="CHARACTER_SHEET_ROUTE"
        />
      </template>
    </UEmpty>

    <UEmpty
      v-else-if="loadStatus === 'error'"
      :icon="SHEET_ICON.empty"
      :title="SHEET_TEXT.sheetLoadFailed"
      variant="naked"
      class="py-16"
    >
      <template #actions>
        <UButton
          :label="SHEET_TEXT.retry"
          @click.left.exact.prevent="retry"
        />
      </template>
    </UEmpty>

    <template v-else>
      <SheetHeader />

      <span
        v-if="presenceLabel"
        class="flex items-center gap-1.5 text-xs text-muted"
      >
        <UIcon
          :name="SHEET_EDIT_ICON.presence"
          class="size-4 shrink-0"
        />

        <span class="truncate">{{ presenceLabel }}</span>
      </span>

      <SheetEditRequestsBanner
        v-if="isOwnSheet && sheetId"
        :sheet-id="sheetId"
      />

      <div class="relative flex items-center justify-center py-1">
        <div
          class="h-px w-full bg-linear-to-r from-transparent via-primary/40 to-transparent"
        />

        <div
          class="absolute size-2 rotate-45 border border-primary bg-default"
        />
      </div>

      <!-- Плитки показателей — общим рядом над колонками. На телефоне колонки
        схлопываются в display:contents, и блоки идут во всю ширину в порядке
        order-* -->
      <DefineSummary>
        <div class="grid grid-cols-2 gap-4">
          <div class="@container/tiles col-span-full">
            <div
              class="grid"
              :class="statTilesClass"
            >
              <SheetStatTile
                :label="SHEET_BODY_LABELS.proficiencyBonus"
                :value="proficiencyLabel"
              />

              <SheetStatTile
                :label="SHEET_BODY_LABELS.armorClass"
                :short-label="SHEET_BODY_LABELS.armorClassShort"
                :value="stats.armorClass"
                :icon="SHEET_ICON.shield"
                interactive
                :press-label="SHEET_BODY_LABELS.armorClassPress"
                @press="openArmor"
              />

              <SheetSpeedTile @edit="openSpeed" />

              <SheetStatTile
                :label="SHEET_BODY_LABELS.initiative"
                :value="initiativeLabel"
                interactive
                @press="rollInitiative"
              />

              <UTooltip
                v-if="document.showPassivePerception"
                :text="SHEET_LABELS.passivePerception"
              >
                <SheetStatTile
                  :label="SHEET_BODY_LABELS.passivePerceptionShort"
                  :value="stats.passivePerception"
                  :icon="SHEET_ICON.perception"
                  :aria-label="SHEET_LABELS.passivePerception"
                />
              </UTooltip>
            </div>
          </div>

          <div class="flex flex-col gap-4 max-sm:contents">
            <SheetHealthPanel
              class="max-sm:order-1 max-sm:col-span-full"
              @edit="openHealth"
            />

            <SheetExhaustionPanel class="max-sm:order-2 max-sm:col-span-full" />

            <SheetSavingThrowsPanel
              class="max-sm:order-5 max-sm:col-span-full"
            />

            <SheetProficienciesPanel
              class="max-sm:order-6 max-sm:col-span-full"
            />

            <SheetDefencesPanel class="max-sm:order-7 max-sm:col-span-full" />
          </div>

          <div class="flex flex-col gap-4 max-sm:contents">
            <SheetResourcesPanel
              class="max-sm:order-3 max-sm:col-span-full"
              @edit="openResources"
            />

            <SheetSkillsPanel
              class="grow max-sm:order-4 max-sm:col-span-full"
            />
          </div>
        </div>
      </DefineSummary>

      <div
        class="grid grid-cols-1 gap-4 @5xl:grid-cols-12 @5xl:grid-rows-[min-content_1fr]"
      >
        <div
          ref="abilities"
          class="@5xl:col-span-6 @5xl:col-start-7 @5xl:row-start-1"
        >
          <SheetAbilities />
        </div>

        <div
          v-if="isWide"
          ref="leftColumn"
          class="@5xl:col-span-6 @5xl:col-start-1 @5xl:row-span-2 @5xl:row-start-1 @5xl:self-start"
        >
          <ReuseSummary />
        </div>

        <SheetTabs
          v-model="activeTab"
          :has-main-tab="!isWide"
          :style="tabsStyle"
          class="@5xl:col-span-6 @5xl:col-start-7 @5xl:row-start-2 @5xl:min-h-0"
        >
          <template #main>
            <ReuseSummary />
          </template>

          <template #inventory>
            <SheetInventory />
          </template>

          <template #spells>
            <SheetSpells />
          </template>

          <template #features>
            <SheetFeatures />
          </template>

          <template #effects>
            <SheetEffects />
          </template>

          <template #personality>
            <SheetPersonality />
          </template>

          <template #notes>
            <SheetNotes />
          </template>
        </SheetTabs>
      </div>

      <SheetArmorClassModal v-model:open="isArmorClassOpen" />

      <SheetSpeedModal v-model:open="isSpeedOpen" />

      <SheetHealthModal v-model:open="isHealthOpen" />

      <SheetHealthQuickModal v-model:open="isHealthQuickOpen" />

      <SheetResourcesModal v-model:open="isResourcesOpen" />
    </template>
  </div>
</template>
