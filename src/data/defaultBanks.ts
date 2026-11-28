import { Bank } from '../types';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultBanks(): Bank[] {
  return [
    // Дима
    {
      id: 'dima-tbank',
      name: 'Т-Банк',
      owner: 'Дима',
      limit: 3,
      note: 'На кредитку действуют все кэшбэки',
      categories: [],
    },
    {
      id: 'dima-alfa',
      name: 'Альфа',
      owner: 'Дима',
      limit: 2,
      note: '',
      categories: [],
    },
    {
      id: 'dima-ozon',
      name: 'Озон',
      owner: 'Дима',
      limit: 4,
      note: '',
      categories: [],
    },
    {
      id: 'dima-yandex',
      name: 'Яндекс',
      owner: 'Дима',
      limit: 4,
      note: '',
      categories: [],
    },
    {
      id: 'dima-vtb',
      name: 'ВТБ',
      owner: 'Дима',
      limit: 3,
      note: '',
      categories: [],
    },
    {
      id: 'dima-sber',
      name: 'Сбер',
      owner: 'Дима',
      limit: 5,
      note: 'На кредитку не действует 1% на все. Но можно оплатить с дебетовой и перенести на кредитку',
      categories: [],
    },
    // Аня
    {
      id: 'anya-alfa',
      name: 'Альфа',
      owner: 'Аня',
      limit: 2,
      note: '',
      categories: [],
    },
    {
      id: 'anya-ozon',
      name: 'Озон',
      owner: 'Аня',
      limit: 3,
      note: '',
      categories: [],
    },
    {
      id: 'anya-apelsin',
      name: 'Апельсин',
      owner: 'Аня',
      limit: 3,
      note: '',
      categories: [],
    },
  ];
}
