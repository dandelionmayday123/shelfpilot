"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/lib/i18n/provider";

export type ProductFormValue = {
  name: string;
  brand: string;
  marketplace: string;
  sellingPoints: string[];
  attributes: { key: string; value: string }[];
  targetAudience: string;
  useCases: string;
  rawDescription: string;
};

export function emptyProductForm(): ProductFormValue {
  return {
    name: "",
    brand: "",
    marketplace: "US",
    sellingPoints: [],
    attributes: [],
    targetAudience: "",
    useCases: "",
    rawDescription: "",
  };
}

export function ProductFormPanel({
  value,
  onChange,
  showRawDescription = false,
}: {
  value: ProductFormValue;
  onChange: (next: ProductFormValue) => void;
  showRawDescription?: boolean;
}) {
  const { t } = useTranslation();

  const patch = (partial: Partial<ProductFormValue>) =>
    onChange({ ...value, ...partial });

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label className="text-xs" htmlFor="product-name">
            {t("catalog.form.name")}
          </Label>
          <Input
            id="product-name"
            onChange={(e) => patch({ name: e.target.value })}
            placeholder={t("catalog.form.namePlaceholder")}
            value={value.name}
          />
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs" htmlFor="product-brand">
            {t("catalog.form.brand")}
          </Label>
          <Input
            id="product-brand"
            onChange={(e) => patch({ brand: e.target.value })}
            value={value.brand}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label className="text-xs" htmlFor="product-marketplace">
            {t("catalog.form.marketplace")}
          </Label>
          <Input
            id="product-marketplace"
            onChange={(e) => patch({ marketplace: e.target.value })}
            value={value.marketplace}
          />
        </div>
        <div className="grid gap-1.5">
          <Label className="text-xs" htmlFor="product-audience">
            {t("catalog.form.targetAudience")}
          </Label>
          <Input
            id="product-audience"
            onChange={(e) => patch({ targetAudience: e.target.value })}
            value={value.targetAudience}
          />
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label className="text-xs" htmlFor="product-selling-points">
          {t("catalog.form.sellingPoints")}
        </Label>
        <Textarea
          id="product-selling-points"
          onChange={(e) =>
            patch({ sellingPoints: e.target.value.split("\n") })
          }
          rows={4}
          value={value.sellingPoints.join("\n")}
        />
      </div>

      <div className="grid gap-1.5">
        <Label className="text-xs">{t("catalog.form.attributes")}</Label>
        <div className="grid gap-2">
          {value.attributes.map((attr, idx) => (
            <div className="flex gap-2" key={idx}>
              <Input
                className="flex-1"
                onChange={(e) => {
                  const next = [...value.attributes];
                  next[idx] = { ...next[idx], key: e.target.value };
                  patch({ attributes: next });
                }}
                placeholder={t("catalog.form.attrKey")}
                value={attr.key}
              />
              <Input
                className="flex-1"
                onChange={(e) => {
                  const next = [...value.attributes];
                  next[idx] = { ...next[idx], value: e.target.value };
                  patch({ attributes: next });
                }}
                placeholder={t("catalog.form.attrValue")}
                value={attr.value}
              />
              <Button
                onClick={() =>
                  patch({
                    attributes: value.attributes.filter((_, i) => i !== idx),
                  })
                }
                size="sm"
                type="button"
                variant="ghost"
              >
                ×
              </Button>
            </div>
          ))}
          <Button
            className="justify-self-start"
            onClick={() =>
              patch({
                attributes: [...value.attributes, { key: "", value: "" }],
              })
            }
            size="sm"
            type="button"
            variant="outline"
          >
            {t("catalog.form.addAttr")}
          </Button>
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label className="text-xs" htmlFor="product-use-cases">
          {t("catalog.form.useCases")}
        </Label>
        <Input
          id="product-use-cases"
          onChange={(e) => patch({ useCases: e.target.value })}
          value={value.useCases}
        />
      </div>

      {showRawDescription ? (
        <div className="grid gap-1.5">
          <Label className="text-xs" htmlFor="product-raw">
            {t("catalog.form.rawDescription")}
          </Label>
          <Textarea
            id="product-raw"
            onChange={(e) => patch({ rawDescription: e.target.value })}
            rows={3}
            value={value.rawDescription}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Serializes form state into the POST /api/catalog payload shape. */
export function serializeProductForm(value: ProductFormValue) {
  const attributes: Record<string, string> = {};
  for (const { key, value: v } of value.attributes) {
    const k = key.trim();
    if (k) {
      attributes[k] = v.trim();
    }
  }
  return {
    name: value.name.trim(),
    brand: value.brand.trim() || null,
    marketplace: value.marketplace.trim() || "US",
    rawDescription: value.rawDescription.trim() || null,
    sellingPoints: value.sellingPoints
      .map((s) => s.trim())
      .filter(Boolean),
    attributes,
    targetAudience: value.targetAudience.trim() || null,
    useCases: value.useCases
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
