import type { RevisionOperation } from './constants';

/** Ревизия записи. */
export interface RevisionInfo {
  revision: number;
  operation: RevisionOperation;
  username: string;
  /** Дата ревизии строкой ISO. */
  createdAt: string;
}

/** Книга в выборе источника: подпись и аббревиатура. */
export interface BookSourceOption {
  label: string;
  /** Аббревиатура книги (`MM`): по ней бэкенд ищет источник. */
  value: string;
}

/** Ответ мастерской после сохранения: адрес записи строится из него. */
export interface SavedEntry {
  englishName: string;
}

/** Вариант выбора в форме: подпись и значение для бэкенда. */
export interface SelectOption {
  label: string;
  value: string;
}

/** Запись в окне выбора мастерской. */
export interface WorkshopPickerEntry {
  id: number;
  name: string;
  /** Английское название; пусто, если его нет. */
  englishName: string;
  /** Аббревиатура книги-источника. */
  source?: string;
  /** Группа для фильтра: класс подкласса, основная раса разновидности. */
  group?: string;
}
