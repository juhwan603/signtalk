import content from './signs.json';
import type { Sign } from '../domain/types';
import type { SignRepository } from '../domain/ports';
export const signs = content as Sign[];
export const signRepository: SignRepository = {
  all: () => signs,
  get: (id) => signs.find((s) => s.id === id),
};
