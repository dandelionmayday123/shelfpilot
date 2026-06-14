import Link from "next/link";
import type { ReactNode } from "react";
import { FileText, ImageIcon, LayoutTemplate, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  homeFeatureCardClass,
  homeFeatureCtaClass,
  homeFeatureCtaDisabledClass,
  homeFeatureDescClass,
  homeFeatureHeaderClass,
  homeFeatureIconWrapClass,
  homeFeatureTitleClass,
} from "./home-styles";

function FeatureIconWrap({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  return (
    <div className={cn(homeFeatureIconWrapClass, className)}>{children}</div>
  );
}

function FeatureCard({
  icon,
  iconClassName,
  title,
  description,
  cta,
}: {
  icon: ReactNode;
  iconClassName: string;
  title: string;
  description: ReactNode;
  cta: ReactNode;
}) {
  return (
    <div className={homeFeatureCardClass}>
      <div className={homeFeatureHeaderClass}>
        <FeatureIconWrap className={iconClassName}>{icon}</FeatureIconWrap>
        <div className="min-w-0 flex-1">
          <h3 className={homeFeatureTitleClass}>{title}</h3>
          <p className={homeFeatureDescClass}>{description}</p>
        </div>
      </div>
      {cta}
    </div>
  );
}

export function HomeFeatureCards() {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
      <FeatureCard
        cta={
          <button className={homeFeatureCtaDisabledClass} disabled type="button">
            即将推出
          </button>
        }
        description={
          <>
            生成高质量的产品图片
            <br />
            提升商品视觉吸引力
          </>
        }
        icon={<ImageIcon className="size-8" strokeWidth={1.75} />}
        iconClassName="bg-emerald-500/20 text-emerald-400"
        title="图片工作室"
      />

      <FeatureCard
        cta={
          <Link className={homeFeatureCtaClass} href="/queue">
            开始创作 →
          </Link>
        }
        description={
          <>
            生成专业的产品文案
            <br />
            优化你的 Listing 内容
          </>
        }
        icon={<FileText className="size-8" strokeWidth={1.75} />}
        iconClassName="bg-sky-500/20 text-sky-400"
        title="文案工作室"
      />

      <FeatureCard
        cta={
          <Link className={homeFeatureCtaClass} href="/image-plans">
            开始创作 →
          </Link>
        }
        description={
          <>
            上传竞品参考图
            <br />
            生成 卖点 / 场景 / 对比图方案
          </>
        }
        icon={<LayoutTemplate className="size-8" strokeWidth={1.75} />}
        iconClassName="bg-amber-500/20 text-amber-400"
        title="图需工作室"
      />

      <FeatureCard
        cta={
          <button className={homeFeatureCtaDisabledClass} disabled type="button">
            即将推出
          </button>
        }
        description={
          <>
            深度分析商品评论
            <br />
            洞察用户需求与痛点
          </>
        }
        icon={<MessageSquareText className="size-8" strokeWidth={1.75} />}
        iconClassName="bg-violet-500/20 text-violet-400"
        title="评论分析"
      />
    </div>
  );
}
