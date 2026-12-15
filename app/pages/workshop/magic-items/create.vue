<script setup lang="ts">
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { MagicItemEditor } from '~workshop/magic-items';
  import {
    MAGIC_ITEM_EDITOR_TEXT,
    MAGIC_ITEMS_WORKSHOP_KEY,
  } from '~workshop/model';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: MAGIC_ITEM_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(MAGIC_ITEMS_WORKSHOP_KEY);
</script>

<template>
  <WorkshopEditorLayout
    :title="MAGIC_ITEM_EDITOR_TEXT.createTitle"
    :section-key="MAGIC_ITEMS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <MagicItemEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
