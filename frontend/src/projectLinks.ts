import {
  FaAppStoreIos,
  FaGooglePlay,
  FaMicrosoft,
  FaGithub,
} from "react-icons/fa";
import { SiHuawei } from "react-icons/si";
import { BookOpen, Download, Globe, Link2, MonitorPlay } from "lucide-react";

export const linkTypes = {
  google_play: {
    ar: "Google Play",
    en: "Google Play",
    icon: FaGooglePlay,
    host: "play.google.com",
  },
  app_store: {
    ar: "App Store",
    en: "App Store",
    icon: FaAppStoreIos,
    host: "apps.apple.com",
  },
  huawei_appgallery: {
    ar: "Huawei AppGallery",
    en: "Huawei AppGallery",
    icon: SiHuawei,
    host: "appgallery.huawei.com",
  },
  microsoft_store: {
    ar: "Microsoft Store",
    en: "Microsoft Store",
    icon: FaMicrosoft,
    host: "apps.microsoft.com",
  },
  github: { ar: "GitHub", en: "GitHub", icon: FaGithub, host: "github.com" },
  website: { ar: "موقع إلكتروني", en: "Website", icon: Globe },
  live_demo: { ar: "عرض تجريبي", en: "Live demo", icon: MonitorPlay },
  documentation: { ar: "التوثيق", en: "Documentation", icon: BookOpen },
  download: { ar: "تحميل", en: "Download", icon: Download },
  custom: { ar: "رابط مخصص", en: "Custom link", icon: Link2 },
};
export type ProjectLinkType = keyof typeof linkTypes;
export const linkKeys = Object.keys(linkTypes) as ProjectLinkType[];
export interface ProjectAdditionalLink {
  type: ProjectLinkType;
  label: string;
  labelEn?: string;
  url: string;
  isActive: boolean;
  order: number;
}

export function parseLink(value: string) {
  if (!/^https?:\/\/[^\s<>\\]+$/i.test(value.trim())) return;
  try {
    const url = new URL(value.trim());
    if (
      !url.username &&
      !url.password &&
      (url.hostname.includes(".") || url.hostname.startsWith("["))
    )
      return url;
  } catch {
    return;
  }
}

export function detectLink(value: string) {
  const host = parseLink(value)?.hostname;
  return (
    linkKeys.find((key) => {
      const entry = linkTypes[key];
      return "host" in entry && entry.host === host;
    }) ?? "custom"
  );
}
