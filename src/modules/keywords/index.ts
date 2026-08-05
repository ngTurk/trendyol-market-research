import { prisma } from "../../lib/db/client";
import { config } from "../../lib/config/index";

export interface CreateKeywordInput {
  value: string;
  group?: string | null;
  maxResults?: number;
  enabled?: boolean;
}

export function listKeywords(filter?: { enabledOnly?: boolean }) {
  return prisma.keyword.findMany({
    where: filter?.enabledOnly ? { enabled: true } : undefined,
    orderBy: { createdAt: "asc" },
  });
}

export function listEnabledKeywords() {
  return listKeywords({ enabledOnly: true });
}

export function createKeyword(input: CreateKeywordInput) {
  return prisma.keyword.create({
    data: {
      value: input.value,
      group: input.group ?? null,
      maxResults: input.maxResults ?? config.resultsPerKeyword,
      enabled: input.enabled ?? true,
    },
  });
}

export function updateKeyword(
  id: string,
  input: Partial<Pick<CreateKeywordInput, "value" | "group" | "maxResults" | "enabled">>,
) {
  return prisma.keyword.update({ where: { id }, data: input });
}

export function deleteKeyword(id: string) {
  return prisma.keyword.delete({ where: { id } });
}

export function setKeywordEnabled(id: string, enabled: boolean) {
  return prisma.keyword.update({ where: { id }, data: { enabled } });
}
