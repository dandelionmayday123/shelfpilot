export type AssetKind = "uploaded" | "generated";

export interface Asset {
  id: string;
  chatId: string;
  kind: AssetKind;
  url: string;
  prompt?: string;
  /** Image model used when kind is `generated`. */
  modelId?: string;
  createdAt: string;
}

export interface AssetsResponse {
  assets: Asset[];
}
