<script setup lang="ts">
  import type {
    FormError,
    FormErrorEvent,
    FormSubmitEvent,
    TabsItem,
  } from '@nuxt/ui';

  import type { RaceForm, WorkshopRace } from '../model';

  import { ActiveEffects } from '~active-effects/editor';
  import { EFFECT_FORM_CONTEXT, EFFECT_ORIGIN } from '~active-effects/model';
  import { raceDetailSchema } from '~character/model';
  import { RaceBody } from '~character/races';

  import {
    useRaceParentOptions,
    useWorkshopFormTabs,
    useWorkshopPreview,
    useWorkshopSave,
  } from '../composables';
  import {
    WorkshopBaseInfo,
    WorkshopFormActions,
    WorkshopFormCard,
    WorkshopSourceSelect,
  } from '../form';
  import { WorkshopImages } from '../images';
  import { MarkupEditor } from '../markup-editor';
  import { WorkshopMechanicsEditor } from '../mechanics';
  import {
    createRaceForm,
    getMechanicsFilledCount,
    getRacePayload,
    getRacePreviewPath,
    getWorkshopSectionRoute,
    MECHANICS_KIND,
    MECHANICS_TEXT,
    RACE_EDITOR_CARD_TEXT,
    RACE_EDITOR_TAB,
    RACE_EDITOR_TAB_TEXT,
    RACE_EDITOR_TEXT,
    RACE_FIELD_TABS,
    RACE_SIZE_OPTIONS,
    RACE_TYPE_OPTIONS,
    raceFormSchema,
    RACES_WORKSHOP_KEY,
    WORKSHOP_CARD_TEXT,
    WORKSHOP_FIELD_TEXT,
    WORKSHOP_ICON,
    WORKSHOP_IMAGE_TEXT,
    WORKSHOP_IMAGES_TAB,
    WORKSHOP_MECHANICS_TAB,
    WORKSHOP_TABS_UI,
    WORKSHOP_TEXT,
    WorkshopImageType,
  } from '../model';
  import { WorkshopPreviewDrawer } from '../preview';
  import RaceAbilitiesEditor from './RaceAbilitiesEditor.vue';
  import RaceFeaturesEditor from './RaceFeaturesEditor.vue';

  /** Форма расы: без записи — создание новой. */
  const { race = undefined } = defineProps<{
    race?: WorkshopRace;
  }>();

  const emit = defineEmits<{
    saved: [englishName: string];
  }>();

  const state = reactive<RaceForm>(createRaceForm(race));
  const source = ref(race?.source);

  const sizeItems = [...RACE_SIZE_OPTIONS];
  const typeItems = [...RACE_TYPE_OPTIONS];

  const { isLoading: isParentsLoading, options: parentItems } =
    useRaceParentOptions(race?.id);

  const cancelTo = getWorkshopSectionRoute(RACES_WORKSHOP_KEY);

  const { isSaving, save } = useWorkshopSave(
    RACES_WORKSHOP_KEY,
    () => race?.id,
    {
      created: RACE_EDITOR_TEXT.created,
      saved: RACE_EDITOR_TEXT.saved,
      error: RACE_EDITOR_TEXT.saveError,
    },
  );

  const editorForm = useTemplateRef('form');
  const featuresEditor = useTemplateRef('features');

  const { activeTab, openErrorTab } = useWorkshopFormTabs(
    RACE_FIELD_TABS,
    RACE_EDITOR_TAB.main,
  );

  /** Картинки есть только у сохранённой записи: им нужен её id. */
  const imagesEntryId = computed(() => {
    const id = race?.id;

    return typeof id === 'number' ? id : undefined;
  });

  const tabItems = computed<Array<TabsItem>>(() => [
    {
      label: RACE_EDITOR_TAB_TEXT.main,
      value: RACE_EDITOR_TAB.main,
      slot: RACE_EDITOR_TAB.main,
    },
    {
      label: RACE_EDITOR_TAB_TEXT.properties,
      value: RACE_EDITOR_TAB.properties,
      slot: RACE_EDITOR_TAB.properties,
    },
    {
      label: RACE_EDITOR_TAB_TEXT.features,
      value: RACE_EDITOR_TAB.features,
      slot: RACE_EDITOR_TAB.features,
      badge: state.features.length || undefined,
    },
    {
      label: MECHANICS_TEXT.title,
      value: WORKSHOP_MECHANICS_TAB.mechanics,
      slot: WORKSHOP_MECHANICS_TAB.mechanics,
      badge:
        getMechanicsFilledCount(state.mechanics, MECHANICS_KIND.race)
        || undefined,
    },
    {
      label: MECHANICS_TEXT.effectsTitle,
      value: WORKSHOP_MECHANICS_TAB.activeEffects,
      slot: WORKSHOP_MECHANICS_TAB.activeEffects,
      badge: state.activeEffects.length || undefined,
    },
    ...(imagesEntryId.value === undefined
      ? []
      : [
          {
            label: WORKSHOP_IMAGE_TEXT.title,
            value: WORKSHOP_IMAGES_TAB,
            slot: WORKSHOP_IMAGES_TAB,
          },
        ]),
  ]);

  /**
   * Показывает ошибки проверки: открывает их вкладку и раскрывает
   * особенности.
   * @param errors - ошибки формы
   */
  function revealErrors(errors: Array<FormError>): void {
    featuresEditor.value?.expandErrors(openErrorTab(errors));
  }

  /**
   * Ошибки при сохранении.
   * @param event - событие ошибки формы
   */
  function handleError(event: FormErrorEvent): void {
    revealErrors(event.errors);
  }

  const {
    isPreviewOpen,
    previewEntry,
    isPreviewLoading,
    isPreviewError,
    showPreview,
  } = useWorkshopPreview(RACES_WORKSHOP_KEY, () => race?.id, raceDetailSchema);

  /**
   * Предпросмотр по текущим данным формы. С ошибками в форме он не
   * открывается: ошибки подсвечиваются у полей, как при сохранении.
   */
  async function openPreview(): Promise<void> {
    const data = await editorForm.value?.validate({
      transform: true,
      silent: true,
    });

    if (!data) {
      revealErrors(editorForm.value?.getErrors() ?? []);

      return;
    }

    await showPreview(getRacePayload(data, source.value));
  }

  async function submit(event: FormSubmitEvent<RaceForm>): Promise<void> {
    const saved = await save(getRacePayload(event.data, source.value));

    if (saved) {
      emit('saved', saved.englishName);
    }
  }
</script>

<template>
  <UForm
    ref="form"
    :schema="raceFormSchema"
    :state="state"
    class="flex flex-col gap-8"
    @submit="submit"
    @error="handleError"
  >
    <WorkshopBaseInfo
      v-model:name="state.name"
      v-model:english-name="state.englishName"
      v-model:alt-name="state.altName"
    >
      <UFormField
        :label="RACE_EDITOR_TEXT.parent"
        :help="RACE_EDITOR_TEXT.parentHelp"
        name="parentId"
      >
        <USelectMenu
          v-model="state.parentId"
          :items="parentItems"
          :loading="isParentsLoading"
          :placeholder="WORKSHOP_FIELD_TEXT.selectPlaceholder"
          value-key="value"
          class="w-full"
          clear
        />
      </UFormField>

      <WorkshopSourceSelect v-model="source" />
    </WorkshopBaseInfo>

    <!-- Вкладки не размонтируются: поля скрытых вкладок остаются в форме,
      и сохранение проверяет их наравне с открытой -->
    <UTabs
      v-model="activeTab"
      :items="tabItems"
      :unmount-on-hide="false"
      :ui="WORKSHOP_TABS_UI"
      variant="pill"
    >
      <template #main>
        <div class="grid gap-8">
          <WorkshopFormCard :title="WORKSHOP_CARD_TEXT.details">
            <div class="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
              <UFormField
                :label="RACE_EDITOR_TEXT.size"
                name="size"
                required
                class="col-span-2"
              >
                <USelect
                  v-model="state.size"
                  :items="sizeItems"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="RACE_EDITOR_TEXT.creatureType"
                name="type"
                required
                class="col-span-2"
              >
                <USelect
                  v-model="state.type"
                  :items="typeItems"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="RACE_EDITOR_TEXT.minAge"
                name="minAge"
              >
                <UInputNumber
                  v-model="state.minAge"
                  :min="0"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="RACE_EDITOR_TEXT.maxAge"
                name="maxAge"
              >
                <UInputNumber
                  v-model="state.maxAge"
                  :min="0"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="WORKSHOP_FIELD_TEXT.page"
                name="page"
              >
                <UInputNumber
                  v-model="state.page"
                  :min="1"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="RACE_EDITOR_TEXT.icon"
                name="icon"
              >
                <UInput
                  v-model="state.icon"
                  class="w-full"
                />
              </UFormField>

              <div class="col-span-full flex flex-wrap gap-x-6 gap-y-3">
                <UCheckbox
                  v-model="state.origin"
                  :label="RACE_EDITOR_TEXT.origin"
                  name="origin"
                />

                <UCheckbox
                  v-model="state.view"
                  :label="RACE_EDITOR_TEXT.view"
                  name="view"
                />
              </div>
            </div>
          </WorkshopFormCard>

          <WorkshopFormCard :title="WORKSHOP_CARD_TEXT.description">
            <UFormField
              :label="WORKSHOP_FIELD_TEXT.description"
              name="description"
              required
            >
              <MarkupEditor v-model="state.description" />
            </UFormField>
          </WorkshopFormCard>
        </div>
      </template>

      <template #properties>
        <div class="grid gap-8">
          <WorkshopFormCard :title="RACE_EDITOR_CARD_TEXT.movement">
            <div class="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-5">
              <UFormField
                :label="RACE_EDITOR_TEXT.speed"
                name="speed"
                required
              >
                <UInputNumber
                  v-model="state.speed"
                  :min="0"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="RACE_EDITOR_TEXT.darkvision"
                name="darkvision"
              >
                <UInputNumber
                  v-model="state.darkvision"
                  :min="0"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="RACE_EDITOR_TEXT.fly"
                name="fly"
              >
                <UInputNumber
                  v-model="state.fly"
                  :min="0"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="RACE_EDITOR_TEXT.climb"
                name="climb"
              >
                <UInputNumber
                  v-model="state.climb"
                  :min="0"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                :label="RACE_EDITOR_TEXT.swim"
                name="swim"
              >
                <UInputNumber
                  v-model="state.swim"
                  :min="0"
                  class="w-full"
                />
              </UFormField>
            </div>
          </WorkshopFormCard>

          <RaceAbilitiesEditor v-model="state.abilities" />
        </div>
      </template>

      <template #features>
        <div class="grid gap-8">
          <RaceFeaturesEditor
            ref="features"
            v-model="state.features"
          />
        </div>
      </template>

      <template #mechanics>
        <div class="grid gap-8">
          <WorkshopMechanicsEditor
            v-model="state.mechanics"
            :kind="MECHANICS_KIND.race"
          />
        </div>
      </template>

      <template #activeEffects>
        <div class="grid gap-8">
          <ActiveEffects
            v-model="state.activeEffects"
            :context="EFFECT_FORM_CONTEXT.feature"
            :origin="EFFECT_ORIGIN.feature"
            :title="MECHANICS_TEXT.effectsTitle"
          />
        </div>
      </template>

      <template #images>
        <div class="grid gap-8">
          <WorkshopFormCard :title="WORKSHOP_IMAGE_TEXT.title">
            <WorkshopImages
              v-if="imagesEntryId !== undefined"
              :type="WorkshopImageType.RACE"
              :entry-id="imagesEntryId"
              is-title-hidden
            />
          </WorkshopFormCard>
        </div>
      </template>
    </UTabs>

    <WorkshopFormActions
      :is-editing="!!race"
      :is-saving="isSaving"
      :cancel-to="cancelTo"
    >
      <UButton
        :label="WORKSHOP_TEXT.preview"
        :icon="WORKSHOP_ICON.preview"
        :loading="isPreviewLoading"
        color="neutral"
        variant="soft"
        @click.left.exact.prevent="openPreview"
      />
    </WorkshopFormActions>

    <WorkshopPreviewDrawer
      v-model:open="isPreviewOpen"
      :entry="previewEntry"
      :is-loading="isPreviewLoading"
      :is-error="isPreviewError"
    >
      <template #default="{ entry }">
        <RaceBody
          :race="entry"
          :path="getRacePreviewPath(entry, state.englishName)"
        />
      </template>
    </WorkshopPreviewDrawer>
  </UForm>
</template>
