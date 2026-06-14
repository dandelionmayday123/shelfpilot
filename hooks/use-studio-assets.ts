"use client";

import useSWR from "swr";
import type { AssetsResponse } from "@/lib/types/image-studio";
import { fetcher } from "@/lib/utils";

export function studioAssetsKey(chatId: string) {
  return `/api/chat/${chatId}/assets`;
}

export function useStudioAssets(chatId: string) {
  return useSWR<AssetsResponse>(studioAssetsKey(chatId), fetcher, {
    revalidateOnFocus: true,
  });
}
