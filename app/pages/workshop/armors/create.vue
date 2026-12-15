<script setup lang="ts">
  import { ArmorEditor } from '~workshop/armors';
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { ARMOR_EDITOR_TEXT, ARMORS_WORKSHOP_KEY } from '~workshop/model';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: ARMOR_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(ARMORS_WORKSHOP_KEY);
</script>

<template>
  <WorkshopEditorLayout
    :title="ARMOR_EDITOR_TEXT.createTitle"
    :section-key="ARMORS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <ArmorEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
