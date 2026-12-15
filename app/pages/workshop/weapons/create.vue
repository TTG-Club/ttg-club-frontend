<script setup lang="ts">
  import { useWorkshopCreatePage } from '~workshop/composables';
  import { WorkshopAccessGate } from '~workshop/gate';
  import { WorkshopEditorLayout } from '~workshop/layout';
  import { WEAPON_EDITOR_TEXT, WEAPONS_WORKSHOP_KEY } from '~workshop/model';
  import { WeaponEditor } from '~workshop/weapons';

  definePageMeta({ layout: 'section' });

  // Служебная страница, поисковикам она не нужна
  useSeoMeta({
    title: WEAPON_EDITOR_TEXT.createTitle,
    robots: 'noindex, nofollow',
  });

  const handleSaved = useWorkshopCreatePage(WEAPONS_WORKSHOP_KEY);
</script>

<template>
  <WorkshopEditorLayout
    :title="WEAPON_EDITOR_TEXT.createTitle"
    :section-key="WEAPONS_WORKSHOP_KEY"
  >
    <WorkshopAccessGate>
      <!-- Редактор разбирает разметку средствами браузера -->
      <ClientOnly>
        <WeaponEditor @saved="handleSaved" />
      </ClientOnly>
    </WorkshopAccessGate>
  </WorkshopEditorLayout>
</template>
