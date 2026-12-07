import type { SessionToken } from '@/domain/auth';
import {
  petCardGradeIds,
  petShowcaseLimit,
  petShowcasePresetNameLimit,
  petShowcasePresetSlots,
} from '@/domain/pet';
import type {
  PetCardCollectionPort,
  PetCardBatchResult,
  PetCardLevelProgress,
  PetCardOpening,
  PetCardOwned,
  PetCardPlayPort,
  PetCardPlayState,
  PetShowcasePresets,
} from '@/domain/pet';
import { createPetCardCatalogLoader } from './card-catalog';
import { collectedCard, id, list, number, record, text } from './decode';
import { createPetRequest } from './request';

function opening(value: unknown): PetCardOpening {
  const data = record(value);
  return {
    id: id(data.id),
    poolId: text(data.poolId),
    poolName: text(data.poolName),
    openedAt: text(data.openedAt),
    cards: list(data.cards, (item) => {
      const pull = record(item);
      const grade = petCardGradeIds.find((value) => value === pull.grade);
      return {
        cardId: text(pull.cardId),
        name: text(pull.name),
        duplicate: pull.duplicate === true,
        ...(grade && { grade }),
      };
    }),
  };
}

function owned(value: unknown): PetCardOwned {
  const card = record(value);
  return {
    cardId: text(card.cardId),
    stars: number(card.stars),
    duplicates: number(card.duplicates),
    showcased: card.showcased === true,
    upgradeCost: card.upgradeCost == null ? null : number(card.upgradeCost),
  };
}

function batch(value: unknown): PetCardBatchResult | null {
  if (value == null) return null;
  const result = record(value);
  const openedPacks = number(result.openedPacks);
  if (openedPacks > 0) {
    return {
      type: 'open',
      openedPacks,
      newCards: number(result.newCards),
      duplicateCards: number(result.duplicateCards),
    };
  }
  return {
    type: 'upgrade',
    upgradedCards: number(result.upgradedCards),
    addedStars: number(result.addedStars),
    spentDuplicates: number(result.spentDuplicates),
  };
}

function showcasePresets(value: unknown): PetShowcasePresets {
  const data = record(value);
  const items = list(data.items, (value) => {
    const preset = record(value);
    const slot = petShowcasePresetSlots.find((slot) => slot === preset.slot);
    const name = text(preset.name).trim();
    const cardIds = list(preset.cardIds, text);
    if (
      slot === undefined ||
      !name ||
      name.length > petShowcasePresetNameLimit ||
      !cardIds.length ||
      cardIds.length > petShowcaseLimit ||
      cardIds.some((id) => !id) ||
      new Set(cardIds).size !== cardIds.length
    )
      throw new Error('展示柜预设数据无效');
    return { slot, name, cardIds };
  });
  if (new Set(items.map(({ slot }) => slot)).size !== items.length)
    throw new Error('展示柜预设槽位重复');
  const selectedSlot = items.find(({ slot }) => slot === data.selectedSlot)?.slot ?? null;
  return { items, selectedSlot };
}

function state(value: unknown): PetCardPlayState {
  const data = record(value);
  return {
    day: text(data.day),
    freeRemaining: number(data.freeRemaining),
    opened: number(data.opened),
    level: number(data.level),
    xpToNext: number(data.xpToNext),
    balance: number(data.balance),
    stock: list(data.stock, (entry) => {
      const stock = record(entry);
      return {
        poolId: text(stock.poolId),
        quantity: number(stock.quantity),
        opened: number(stock.opened),
      };
    }),
    collection: list(data.collection, owned),
    pending: data.pending == null ? null : opening(data.pending),
    batch: batch(data.batch),
    ...(data.showcasePresets == null
      ? {}
      : { showcasePresets: showcasePresets(data.showcasePresets) }),
  };
}

function levelProgress(value: unknown): PetCardLevelProgress | null {
  if (value == null) return null;
  const data = record(value);
  const level = number(data.level, -1);
  const completed = number(data.completed, -1);
  const required = number(data.required, -1);
  if (
    ![level, completed, required].every(Number.isSafeInteger) ||
    level < 1 ||
    completed < 0 ||
    required < 0 ||
    (required === 0 ? completed !== 0 : completed >= required)
  )
    throw new Error('抽卡等级进度数据无效');
  return { level, completed, required };
}

export function createPetCardPlay(
  baseUrl: string,
  token: () => SessionToken | null,
  onExpired: () => void,
): PetCardPlayPort & PetCardCollectionPort {
  const request = createPetRequest(baseUrl, token, onExpired);
  return {
    catalog: createPetCardCatalogLoader(baseUrl),
    async state(signal) {
      return state(await request('pet/cards/state', signal));
    },
    async collection(userId, page, signal) {
      const query = new URLSearchParams({ userId, page: String(page) });
      const data = record(await request(`pet/cards/collection?${query}`, signal));
      const total = number(data.total, -1);
      if (!Number.isSafeInteger(total) || total < 0) throw new Error('卡片收藏总数无效');
      const items = list(data.items, (item) => collectedCard(item, baseUrl));
      const progress = levelProgress(data.progress);
      return { items, total, ...(progress && { summary: progress }) };
    },
    async submit(action, requestId, signal) {
      return state(await request('pet/cards/actions', signal, { ...action, requestId }));
    },
    async history(cursor, signal) {
      const query = cursor ? '?' + new URLSearchParams({ before: cursor }) : '';
      const data = record(await request('pet/cards/history' + query, signal));
      return {
        items: list(data.items, opening),
        nextCursor: data.nextCursor == null ? null : id(data.nextCursor),
      };
    },
  };
}
