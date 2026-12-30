import { z } from "zod";

/**
 * Riot API 플랫폼(서버) 라우팅 값. summoner·league 등은 플랫폼 단위로 호출한다.
 * https://developer.riotgames.com/docs/lol#routing-values
 */
export const PLATFORMS = [
  "kr",
  "jp1",
  "na1",
  "br1",
  "la1",
  "la2",
  "euw1",
  "eun1",
  "tr1",
  "ru",
  "oc1",
  "sg2",
  "tw2",
  "vn2",
  "me1",
] as const;

export const PlatformSchema = z.enum(PLATFORMS);
export type Platform = z.infer<typeof PlatformSchema>;

/** Riot API 지역 라우팅 값. account·match 는 지역 단위로 호출한다. */
export const REGIONS = ["asia", "americas", "europe", "sea"] as const;

export const RegionSchema = z.enum(REGIONS);
export type Region = z.infer<typeof RegionSchema>;

const PLATFORM_TO_REGION: Readonly<Record<Platform, Region>> = {
  kr: "asia",
  jp1: "asia",
  na1: "americas",
  br1: "americas",
  la1: "americas",
  la2: "americas",
  euw1: "europe",
  eun1: "europe",
  tr1: "europe",
  ru: "europe",
  me1: "europe",
  oc1: "sea",
  sg2: "sea",
  tw2: "sea",
  vn2: "sea",
};

/** 플랫폼에 맞는 match-v5 지역을 돌려준다. */
export function regionOf(platform: Platform): Region {
  return PLATFORM_TO_REGION[platform];
}

export const DEFAULT_PLATFORM: Platform = "kr";
