<script setup lang="ts">
  import type { FormSubmitEvent } from '@nuxt/ui';

  import type { SpellForm, WorkshopSpell } from '../model';

  import { spellDetailSchema } from '~character/model';
  import { SpellBody } from '~character/spells';

  import {
    useSpellLinks,
    useWorkshopPreview,
    useWorkshopSave,
  } from '../composables';
  import {
    WorkshopBaseInfo,
    WorkshopFormActions,
    WorkshopFormCard,
    WorkshopSourceSelect,
  } from '../form';
  import { MarkupEditor } from '../markup-editor';
  import {
    createSpellForm,
    getSpellPayload,
    getWorkshopSectionRoute,
    SPELL_EDITOR_TEXT,
    SPELL_FILTER_DAMAGE_TYPE_OPTIONS,
    SPELL_LINKS_TEXT,
    SPELL_MAX_LEVEL,
    SPELL_SCHOOL_OPTIONS,
    SPELL_TIME_UNIT_OPTIONS,
    spellFormSchema,
    SPELLS_WORKSHOP_KEY,
    WORKSHOP_CARD_TEXT,
    WORKSHOP_ICON,
    WORKSHOP_TEXT,
  } from '../model';
  import { WorkshopPreviewDrawer } from '../preview';
  import SpellDamageEditor from './SpellDamageEditor.vue';
  import SpellLinksEditor from './SpellLinksEditor.vue';

  /** Форма заклинания: без записи — создание нового. */
  const { spell = undefined } = defineProps<{
    spell?: WorkshopSpell;
  }>();

  const emit = defineEmits<{
    saved: [englishName: string];
  }>();

  const state = reactive<SpellForm>(createSpellForm(spell));
  const source = ref(spell?.source);

  const schoolItems = SPELL_SCHOOL_OPTIONS.map(({ label, value }) => ({
    label,
    value,
  }));

  const timeUnitItems = SPELL_TIME_UNIT_OPTIONS.map(({ label, value }) => ({
    label,
    value,
  }));

  const damageTypeItems = [...SPELL_FILTER_DAMAGE_TYPE_OPTIONS];

  // Старый бэкенд не присылает типы урона: тогда их нельзя затереть пустыми
  const isDamageTypeKnown = !spell || spell.damageType !== null;

  const isCantrip = computed(() => state.level === 0);

  const {
    links,
    options: linkOptions,
    isLoading: isLinksLoading,
    isReady: isLinksReady,
    isError: isLinksError,
  } = useSpellLinks(spell?.id);

  const isLinksDisabled = computed(() => !isLinksReady.value);

  /**
   * Тело запроса: связи уходят, только если они загружены, — иначе бэкенд
   * их не трогает.
   * @param form - проверенная форма
   */
  function getPayload(form: SpellForm): Record<string, unknown> {
    return getSpellPayload(
      form,
      source.value,
      isLinksReady.value ? links.value : undefined,
      isDamageTypeKnown,
    );
  }

  const cancelTo = getWorkshopSectionRoute(SPELLS_WORKSHOP_KEY);

  const { isSaving, save } = useWorkshopSave(
    SPELLS_WORKSHOP_KEY,
    () => spell?.id,
    {
      created: SPELL_EDITOR_TEXT.created,
      saved: SPELL_EDITOR_TEXT.saved,
      error: SPELL_EDITOR_TEXT.saveError,
    },
  );

  const editorForm = useTemplateRef('form');

  const {
    isPreviewOpen,
    previewEntry,
    isPreviewLoading,
    isPreviewError,
    showPreview,
  } = useWorkshopPreview(
    SPELLS_WORKSHOP_KEY,
    () => spell?.id,
    spellDetailSchema,
  );

  /**
   * Предпросмотр по текущим данным формы. С ошибками в форме он не
   * открывается: ошибки подсвечиваются у полей, как при сохранении.
   */
  async function openPreview(): Promise<void> {
    const data = await editorForm.value?.validate({
      transform: true,
      silent: true,
    });

    if (data) {
      await showPreview(getPayload(data));
    }
  }

  async function submit(event: FormSubmitEvent<SpellForm>): Promise<void> {
    const saved = await save(getPayload(event.data));

    if (saved) {
      emit('saved', saved.englishName);
    }
  }
</script>

<template>
  <UForm
    ref="form"
    :schema="spellFormSchema"
    :state="state"
    class="flex flex-col gap-8"
    @submit="submit"
  >
    <WorkshopBaseInfo
      v-model:name="state.name"
      v-model:english-name="state.englishName"
    >
      <WorkshopSourceSelect v-model="source" />
    </WorkshopBaseInfo>

    <WorkshopFormCard :title="WORKSHOP_CARD_TEXT.details">
      <div class="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
        <UFormField
          :label="SPELL_EDITOR_TEXT.level"
          :help="SPELL_EDITOR_TEXT.levelHelp"
          name="level"
          required
        >
          <UInputNumber
            v-model="state.level"
            :min="0"
            :max="SPELL_MAX_LEVEL"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.school"
          name="school"
          required
        >
          <USelect
            v-model="state.school"
            :items="schoolItems"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.additionalType"
          name="additionalType"
          class="col-span-2"
        >
          <UInput
            v-model="state.additionalType"
            class="w-full"
          />
        </UFormField>

        <div class="col-span-full flex flex-wrap items-center gap-x-6 gap-y-3">
          <UCheckbox
            v-model="state.ritual"
            :label="SPELL_EDITOR_TEXT.ritual"
          />

          <UCheckbox
            v-model="state.concentration"
            :label="SPELL_EDITOR_TEXT.concentration"
          />

          <UCheckbox
            v-model="state.verbalComponent"
            :label="SPELL_EDITOR_TEXT.verbal"
          />

          <UCheckbox
            v-model="state.somaticComponent"
            :label="SPELL_EDITOR_TEXT.somatic"
          />

          <UCheckbox
            v-model="state.consumable"
            :label="SPELL_EDITOR_TEXT.consumable"
          />
        </div>

        <UFormField
          :label="SPELL_EDITOR_TEXT.material"
          name="materialComponent"
          class="col-span-full"
        >
          <UInput
            v-model="state.materialComponent"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.timeNumber"
          name="timeNumber"
          required
        >
          <UInputNumber
            v-model="state.timeNumber"
            :min="1"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.timeUnit"
          name="timeUnit"
          required
        >
          <USelect
            v-model="state.timeUnit"
            :items="timeUnitItems"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.timeCondition"
          name="timeCondition"
          class="col-span-2"
        >
          <UInput
            v-model="state.timeCondition"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.range"
          name="range"
          required
          class="col-span-2"
        >
          <UInput
            v-model="state.range"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.duration"
          name="duration"
          required
          class="col-span-2"
        >
          <UInput
            v-model="state.duration"
            class="w-full"
          />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.damageType"
          :help="SPELL_EDITOR_TEXT.damageTypeHelp"
          name="damageType"
          class="col-span-full"
        >
          <USelectMenu
            v-model="state.damageType"
            :items="damageTypeItems"
            :placeholder="SPELL_EDITOR_TEXT.damageTypePlaceholder"
            :disabled="!isDamageTypeKnown"
            value-key="value"
            multiple
            class="w-full"
          />
        </UFormField>
      </div>
    </WorkshopFormCard>

    <WorkshopFormCard :title="WORKSHOP_CARD_TEXT.description">
      <div class="flex flex-col gap-3">
        <UFormField
          :label="SPELL_EDITOR_TEXT.description"
          name="description"
          required
        >
          <MarkupEditor v-model="state.description" />
        </UFormField>

        <UFormField
          :label="SPELL_EDITOR_TEXT.upper"
          name="upper"
        >
          <MarkupEditor v-model="state.upper" />
        </UFormField>
      </div>
    </WorkshopFormCard>

    <SpellDamageEditor
      v-model="state.damage"
      :is-cantrip="isCantrip"
    />

    <div class="flex flex-col gap-2">
      <UAlert
        v-if="isLinksError"
        :description="SPELL_LINKS_TEXT.loadError"
        :icon="WORKSHOP_ICON.error"
        color="warning"
        variant="subtle"
      />

      <SpellLinksEditor
        v-model="links"
        :options="linkOptions"
        :spell-level="state.level"
        :is-loading="isLinksLoading"
        :is-disabled="isLinksDisabled"
      />
    </div>

    <WorkshopFormActions
      :is-editing="!!spell"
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
        <SpellBody :spell="entry" />
      </template>
    </WorkshopPreviewDrawer>
  </UForm>
</template>
