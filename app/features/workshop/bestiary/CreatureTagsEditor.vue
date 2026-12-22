<script setup lang="ts">
  import type { CreatureTagDescription } from '../model';

  import { WorkshopFormCard } from '../form';
  import { WorkshopHtmlEditor } from '../html-editor';
  import {
    CREATURE_LIST_ICON,
    CREATURE_TAG_TEXT,
    hasCreatureTag,
  } from '../model';

  /**
   * Описания тегов существа: «Гноллы», «Дроу». Показываются только теги,
   * которые остались в поле тегов.
   */
  const { tags } = defineProps<{
    /** Поле тегов формы, через запятую. */
    tags: string;
  }>();

  const descriptions = defineModel<Array<CreatureTagDescription>>({
    required: true,
  });

  const visibleDescriptions = computed(() =>
    descriptions.value.filter((tag) => hasCreatureTag(tags, tag.name)),
  );

  /**
   * Заголовок карточки описания.
   * @param name - название тега
   */
  function getTitle(name: string): string {
    return `${CREATURE_TAG_TEXT.title}: ${name}`;
  }

  /**
   * Меняет описание тега.
   * @param name - название тега
   * @param description - описание в HTML
   */
  function changeDescription(name: string, description: string): void {
    descriptions.value = descriptions.value.map((tag) =>
      tag.name === name ? { ...tag, description } : tag,
    );
  }
</script>

<template>
  <WorkshopFormCard
    v-for="tag in visibleDescriptions"
    :key="tag.name"
    :title="getTitle(tag.name)"
  >
    <div class="flex flex-col gap-3">
      <UAlert
        :title="CREATURE_TAG_TEXT.shared"
        :icon="CREATURE_LIST_ICON.shared"
        color="warning"
        variant="subtle"
      />

      <WorkshopHtmlEditor
        :model-value="tag.description"
        @update:model-value="changeDescription(tag.name, $event)"
      />
    </div>
  </WorkshopFormCard>
</template>
