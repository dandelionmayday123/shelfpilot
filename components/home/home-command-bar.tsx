import { ArrowRight, Search } from "lucide-react";
import {
  homeCommandBarClass,
  homeCommandInputClass,
  homeSubmitButtonClass,
} from "./home-styles";

export function HomeCommandBar() {
  return (
    <div className={homeCommandBarClass}>
      <Search className="size-5 shrink-0 text-zinc-500" strokeWidth={2} />
      <input
        className={homeCommandInputClass}
        placeholder="询问 AI，或输入你想完成的任务..."
        readOnly
        type="text"
      />
      <button aria-label="提交" className={homeSubmitButtonClass} type="button">
        <ArrowRight className="size-5" strokeWidth={2.25} />
      </button>
    </div>
  );
}
