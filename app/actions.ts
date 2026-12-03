"use server";
import { cacheLife } from 'next/cache'
import { IUCNCategory } from "../generated/prisma/client"
import api from "./api/[[...route]]/route";

type OrderOption = { id: number; name: string };
type FamilyOption = { id: number; name: string };
type SearchOption = {
  id: number;
  scientificName: string;
  names: { name: string }[];
  genus: { name: string; family: { id: number } };
};
export type SpeciesDetails = {
  id: number;
  scientificName: string;
  IUCN?: IUCNCategory;
  cornellLabCode?: string;
  avibaseId?: string;
  inatId?: number;
  ebirdCode?: string;
  gbifId?: number;
  ncbiId?: number;
  birdlifeId?: number;
  macaulayCode?: string;
  size: unknown;
  images: {
    url: string;
    attribution: string;
    license: { name: string; url: string };
  }[];
  resourceUrls: {
    url: string;
    resource: { name: string }
  }[];
  genus: {
    name: string;
    family: { name: string; order: { name: string } };
  };
  names: { name: string }[];
};
export type LanguageDetails = {
  name: string;
  code: string;
  _count: { speciesNames: number }
};

const parseApiResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    throw new Error(`API request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
};

export const getOrderOptions = async (): Promise<OrderOption[]> => {
  return parseApiResponse(await api.request("/api/orders"));
};

export const getFamilyOptions = async (orderId: number): Promise<FamilyOption[]> => {
  const query = new URLSearchParams({ orderId: String(orderId) });
  return parseApiResponse(await api.request(`/api/family?${query}`));
};

export const getSearchOptions = async (
  searchValue: string,
  languageCode: string,
  orderId?: number,
  familyId?: number
): Promise<SearchOption[]> => {
  if (searchValue.trim() === "") return [];

  const query = new URLSearchParams({ searchValue, languageCode });
  if (orderId !== undefined) query.set("orderId", String(orderId));
  if (familyId !== undefined) query.set("familyId", String(familyId));

  return parseApiResponse(await api.request(`/api/species/search?${query}`));
};

export const getSpeciesByIds = async (
  ids: number[],
  languageCode: string,
): Promise<SpeciesDetails[]> => {
  const query = new URLSearchParams({ ids: ids.join(","), languageCode });
  return parseApiResponse(await api.request(`/api/species?${query}`));
};

export const getLanguages = async (): Promise<LanguageDetails[]> => {
  'use cache';
  cacheLife('max');

  return parseApiResponse(await api.request("/api/languages"));
};
