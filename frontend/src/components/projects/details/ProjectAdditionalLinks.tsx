import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { localeFromPath } from "@/i18n";
import {
  linkKeys,
  linkTypes,
  parseLink,
  type ProjectAdditionalLink,
} from "@/projectLinks";

export default function ProjectAdditionalLinks({
  links = [],
}: {
  links?: ProjectAdditionalLink[];
}) {
  const [expanded, setExpanded] = useState(false);
  const locale = localeFromPath();
  const visible = links
    .filter(
      (link) =>
        link.isActive && parseLink(link.url) && linkKeys.includes(link.type),
    )
    .sort((a, b) => a.order - b.order);
  if (!visible.length) return null;
  return (
    <div className="grid min-w-0 gap-2 lg:w-80">
      {visible.slice(0, expanded ? visible.length : 4).map((link) => {
        const platform = linkTypes[link.type];
        const Icon = platform.icon;
        const label = (locale === "en" && link.labelEn?.trim()) || link.label;
        return (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex min-w-0 items-center gap-3 rounded-2xl border border-teal-200/80 bg-white/90 px-4 py-3 text-teal-800 shadow-sm transition hover:border-teal-500 hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-600 dark:bg-slate-900 dark:text-teal-200 dark:hover:bg-slate-800"
          >
            <Icon aria-hidden className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 text-start">
              <bdi className="block font-bold [overflow-wrap:anywhere]">
                {label}
              </bdi>
              {link.type !== "custom" && label !== platform[locale] && (
                <small className="block opacity-80">{platform[locale]}</small>
              )}
            </span>
            <ExternalLink
              aria-hidden
              className="size-4 shrink-0 opacity-60 group-hover:opacity-100"
            />
          </a>
        );
      })}
      {visible.length > 4 && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="rounded-xl py-2 text-sm font-bold text-teal-700 hover:underline focus-visible:ring-2 focus-visible:ring-teal-600 dark:text-teal-300"
        >
          {locale === "ar"
            ? expanded
              ? "عرض أقل"
              : "عرض بقية الروابط"
            : expanded
              ? "Show fewer"
              : "Show all links"}
        </button>
      )}
    </div>
  );
}
