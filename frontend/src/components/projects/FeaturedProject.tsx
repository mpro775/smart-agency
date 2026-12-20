import ResponsiveImage from "@/components/ui/ResponsiveImage";
import { tr } from "@/i18n";
import { useRef } from "react";
import { motion } from "framer-motion";
import { FiExternalLink, FiArrowLeft } from "react-icons/fi";
import { FileText, Star } from "lucide-react";
import { useLocale } from "@/localization/LocaleLayout";
import { Link } from "react-router-dom";
import type {
  Project,
  Technology,
  ProjectCategoryRef,
} from "../../admin/types";
import ProjectTechTags from "./ProjectTechTags";

interface FeaturedProjectProps {
  project: Project;
}

function getTechNames(technologies: Technology[] | string[]): string[] {
  return technologies.map((t) => (typeof t === "string" ? t : t.name));
}

function getProjectImage(project: Project): string {
  return (
    project.images?.cover ||
    project.images?.gallery?.[0] ||
    "https://via.placeholder.com/1200x680"
  );
}

function getCategoryLabels(project: Project): string[] {
  if (Array.isArray(project.categoryIds)) {
    return project.categoryIds
      .map((c) =>
        typeof c === "object" && c !== null
          ? (c as ProjectCategoryRef).label
          : null,
      )
      .filter(Boolean) as string[];
  }
  return [];
}

export default function FeaturedProject({ project }: FeaturedProjectProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const techNames = getTechNames(project.technologies || []);
  const projectImage = getProjectImage(project);
  const { localePath } = useLocale();
  const detailUrl = localePath(`/projects/${project.slug || project._id}`);
  const categoryLabels = getCategoryLabels(project);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    containerRef.current.style.setProperty(
      "--fmx",
      `${e.clientX - rect.left}px`,
    );
    containerRef.current.style.setProperty(
      "--fmy",
      `${e.clientY - rect.top}px`,
    );
  };

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
      viewport={{ once: true }}
      onMouseMove={handleMouseMove}
      className="group relative overflow-hidden rounded-3xl border border-slate-200/60 bg-white shadow-[0_4px_24px_rgba(0,0,0,0.04)] hover:shadow-[0_20px_50px_rgba(0,128,128,0.12)] transition-shadow duration-500 mb-12"
      data-cursor="hover"
    >
      {/* Spotlight */}
      <div
        className="absolute inset-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{
          background:
            "radial-gradient(700px circle at var(--fmx) var(--fmy), rgba(0,128,128,0.10), transparent 50%)",
        }}
      />

      {/* Top accent */}
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[var(--smart-primary)] via-[var(--smart-primary-light)] to-[var(--smart-primary)] opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-20 rounded-t-3xl" />

      <div className="flex flex-col lg:flex-row">
        <div className="flex min-w-0 flex-col bg-gradient-to-br from-teal-50 via-slate-50 to-teal-100/60 p-3 sm:p-5 lg:w-[55%]">
          <div className="mb-3 flex items-center justify-between gap-2 sm:mb-5">
            <Link
              to={detailUrl}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--smart-primary-dark)] px-3.5 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-teal-900 focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
            >
              <FileText size={17} aria-hidden />
              {tr("دراسة حالة")}
            </Link>
            {project.clientLogo && (
              <ResponsiveImage
                src={project.clientLogo}
                alt={project.clientName || ""}
                sizes="112px"
                className="h-10 w-28 max-w-[42%] rounded-xl border border-teal-900/10 bg-white px-2.5 py-1.5 object-contain"
              />
            )}
          </div>
          <Link
            to={detailUrl}
            className="my-auto block overflow-hidden rounded-2xl bg-white shadow-[0_8px_24px_rgba(0,75,75,0.09)] ring-1 ring-teal-900/10 focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <ResponsiveImage
              src={projectImage}
              alt={project.title}
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="aspect-video w-full object-contain transition-transform duration-500 motion-safe:hover:scale-[1.025]"
            />
          </Link>
        </div>

        <div className="flex min-w-0 flex-col justify-center p-5 sm:p-7 lg:w-[45%] lg:p-8">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {project.isFeatured && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800">
                <Star size={14} fill="currentColor" aria-hidden />
                {tr("مشروع مميز")}
              </span>
            )}
            {categoryLabels.map(label => (
              <span key={label} className="rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800">
                {label}
              </span>
            ))}
          </div>

          <Link to={detailUrl} className="block group/title mb-3">
            <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 group-hover/title:text-[var(--smart-primary)] transition-colors duration-300 leading-snug">
              {project.title}
            </h2>
          </Link>

          <p className="text-slate-600 leading-relaxed mb-5 text-[15px]">
            {project.summary}
          </p>

          {techNames.length > 0 && (
            <div className="mb-5">
              <p className="text-xs text-slate-600 font-medium mb-2">
                {tr("التقنيات المستخدمة")}
              </p>
              <ProjectTechTags technologies={project.technologies} max={4} />
            </div>
          )}

          {project.stats && project.stats.length > 0 && (
            <div className="mb-5 p-4 bg-slate-50/80 rounded-xl border border-slate-100/80">
              <div className="flex flex-wrap justify-center gap-3">
                {project.stats.slice(0, 4).map((stat, i) => (
                  <div key={i} className="min-w-0 flex-[1_1_4.5rem] text-center [overflow-wrap:anywhere]">
                    <span className="block text-lg font-bold text-teal-800">
                      {stat.value}
                    </span>
                    <span className="text-xs text-slate-500">{stat.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500 mb-6">
            {project.industry && (
              <span className="inline-flex items-center gap-1.5">
                <svg
                  className="w-4 h-4 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                  />
                </svg>
                {project.industry}
              </span>
            )}
            {project.year && <span>{project.year}</span>}
            {project.duration && <span>{project.duration}</span>}
            {project.clientName && (
              <span className="inline-flex items-center gap-1.5">
                <svg
                  className="w-4 h-4 text-slate-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
                {project.clientName}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 [&>a]:justify-center max-sm:[&>a]:w-full">
            <Link
              to={detailUrl}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,var(--smart-primary),var(--smart-primary-dark))] text-white font-semibold shadow-[0_8px_30px_rgba(0,128,128,0.3)] hover:shadow-[0_12px_40px_rgba(0,128,128,0.4)] transition-all hover:scale-[1.03]"
            >
              {tr("عرض دراسة الحالة")}
              <FiArrowLeft className="w-4 h-4 directional-arrow" />
            </Link>
            {project.projectUrl && (
              <a
                href={project.projectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 hover:border-slate-300 transition-all hover:scale-[1.03] shadow-sm"
              >
                <FiExternalLink className="w-4 h-4" />
                {tr("زيارة المشروع")}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Bottom accent */}
      <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[var(--smart-primary)]/0 via-[var(--smart-primary)] to-[var(--smart-primary)]/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-b-3xl" />
    </motion.div>
  );
}
