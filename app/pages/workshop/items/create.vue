<script setup lang="ts">
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { ItemEditor } from '~workshop/items';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { ITEM_EDITOR_TEXT, ITEMS_WORKSHOP_KEY } from '~workshop/model';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: ITEM_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(ITEMS_WORKSHOP_KEY);
</script>

<template>
  <WorkshopEditorLayout
    :title="ITEM_EDITOR_TEXT.createTitle"
    :section-key="ITEMS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <ItemEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
