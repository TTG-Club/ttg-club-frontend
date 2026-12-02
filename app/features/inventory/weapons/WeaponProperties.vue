<script setup lang="ts">
  import type { WeaponProperty } from '../model';

  import { DetailTooltip } from '~content/detail-tooltip';

  import { WEAPON_TEXT } from '../model';

  /**
   * Свойства оружия через запятую. Клик по свойству открывает его описание
   * из ширмы в дровере, как ссылки в тексте.
   */
  const { properties } = defineProps<{
    properties: Array<WeaponProperty>;
  }>();
</script>

<template>
  <span>
    <template
      v-for="(property, index) in properties"
      :key="property.name"
    >
      <DetailTooltip
        v-if="property.url"
        type="screen"
        :url="property.url"
        :title="property.name"
      >
        <NuxtLink
          class="text-link hover:text-link-hover"
          :to="property.url"
        >
          {{ property.name }}
        </NuxtLink>
      </DetailTooltip>

      <span v-else>{{ property.name }}</span>

      <UTooltip
        v-if="property.twoHandDice"
        :text="WEAPON_TEXT.twoHanded"
      >
        <span> ({{ property.twoHandDice }})</span>
      </UTooltip>

      <span v-if="property.distance">
        ({{ WEAPON_TEXT.distance }} {{ property.distance }})
      </span>

      <span v-if="index < properties.length - 1">, </span>
    </template>
  </span>
</template>
