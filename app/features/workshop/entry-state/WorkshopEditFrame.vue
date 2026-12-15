<script setup lang="ts">
  import type { WorkshopImageType } from '../model';

  import { WorkshopFormCard } from '../form';
  import { WorkshopImages } from '../images';
  import {
    REVISION_TEXT,
    WORKSHOP_FRAME_EXTRAS_KEY,
    WORKSHOP_IMAGE_TEXT,
  } from '../model';
  import { WorkshopRevisions } from '../revisions';
  import WorkshopEntryState from './WorkshopEntryState.vue';

  /**
   * Правка записи: загрузка, форма из слота, картинки записи и история
   * изменений карточками. Картинки и история выводятся внутри формы над её кнопками —
   * их забирает панель кнопок, чтобы «Сохранить», «Предпросмотр» и «Отмена»
   * стояли в самом низу. Форма и история пересоздаются при смене версии
   * записи.
   */
  const {
    apiSection,
    entryId = undefined,
    version,
    isLoading,
    isNotFound,
    isError,
    hasRevisions = true,
    imageType = undefined,
  } = defineProps<{
    /** Раздел в ручках мастерской: `spells`, `items/magic`. */
    apiSection: string;
    /** Идентификатор загруженной записи; у источника это аббревиатура. */
    entryId?: number | string;
    version: number;
    isLoading: boolean;
    isNotFound: boolean;
    isError: boolean;
    /** У существ и источников истории изменений нет. */
    hasRevisions?: boolean;
    /** Раздел галереи записи; без него блока картинок нет. */
    imageType?: WorkshopImageType;
  }>();

  const emit = defineEmits<{
    reload: [];
  }>();

  const [DefineExtras, ReuseExtras] = createReusableTemplate();

  provide(WORKSHOP_FRAME_EXTRAS_KEY, ReuseExtras);

  function handleReload(): void {
    emit('reload');
  }
</script>

<template>
  <DefineExtras>
    <WorkshopFormCard
      v-if="imageType && typeof entryId === 'number'"
      :title="WORKSHOP_IMAGE_TEXT.title"
    >
      <WorkshopImages
        :type="imageType"
        :entry-id="entryId"
        is-title-hidden
      />
    </WorkshopFormCard>

    <WorkshopFormCard
      v-if="hasRevisions && typeof entryId === 'number'"
      :title="REVISION_TEXT.title"
    >
      <WorkshopRevisions
        :key="version"
        :api-section="apiSection"
        :entry-id="entryId"
        @restored="handleReload"
      />
    </WorkshopFormCard>
  </DefineExtras>

  <WorkshopEntryState
    :is-loading="isLoading"
    :is-not-found="isNotFound"
    :is-error="isError"
    @retry="handleReload"
  >
    <div
      v-if="entryId !== undefined"
      class="flex flex-col gap-8"
    >
      <slot />
    </div>
  </WorkshopEntryState>
</template>
