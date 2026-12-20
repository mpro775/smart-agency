import publicApi from "./api";
import type { Project } from "../admin/types";
import type { ApiResponse, PaginatedResponse } from "@/types/api";

export interface ProjectFilters {
  page?: number;
  limit?: number;
  categoryIds?: string[];
  industry?: string;
  featured?: boolean;
  isFeatured?: boolean;
  search?: string;
  tech?: string;
}

export interface ProjectCategoryOption {
  _id: string;
  key?: string;
  name: string;
  nameEn?: string;
  count?: number;
}

// Older localized API responses exposed ObjectId as twelve indexed BSON bytes.
function objectId(value: unknown): string | undefined {
  if (typeof value === "string") {
    return /^[a-f0-9]{24}$/i.test(value) ? value : undefined;
  }
  if (!value || typeof value !== "object" || !("buffer" in value)) return;
  const bytes = value.buffer;
  if (!bytes || typeof bytes !== "object" || Object.keys(bytes).length !== 12) return;
  let hex = "";
  for (let index = 0; index < 12; index++) {
    const byte = (bytes as Record<number, unknown>)[index];
    if (typeof byte !== "number" || !Number.isInteger(byte) || byte < 0 || byte > 255) return;
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

export const publicProjectsService = {
  // Get all published projects with optional filters
  getAll: async (
    filters?: ProjectFilters
  ): Promise<PaginatedResponse<Project>> => {
    const params = new URLSearchParams();
    if (filters?.page) params.append("page", String(filters.page));
    if (filters?.limit) params.append("limit", String(filters.limit));
    if (filters?.categoryIds?.length) params.append("categoryIds", filters.categoryIds.join(","));
    if (filters?.industry) params.append("industry", filters.industry);
    if (filters?.featured !== undefined)
      params.append("featured", String(filters.featured));
    if (filters?.isFeatured !== undefined)
      params.append("isFeatured", String(filters.isFeatured));
    if (filters?.search) params.append("search", filters.search);
    if (filters?.tech) params.append("tech", filters.tech);

    const response = await publicApi.get<ApiResponse<Project[]>>(
      `/projects?${params.toString()}`
    );
    return {
      data: response.data.data ?? [],
      meta: response.data.meta ?? { total: 0, page: 1, limit: 10, totalPages: 0 },
    };
  },

  // Get featured projects
  getFeatured: async (): Promise<Project[]> => {
    const response = await publicApi.get<ApiResponse<Project[]>>(
      "/projects/featured"
    );
    return response.data.data ?? [];
  },

  // Get project by slug
  getBySlug: async (slug: string): Promise<Project> => {
    const response = await publicApi.get<ApiResponse<Project>>(
      `/projects/slug/${slug}`
    );
    return response.data.data;
  },

  // Get project by ID
  getById: async (id: string): Promise<Project> => {
    const response = await publicApi.get<ApiResponse<Project>>(
      `/projects/${id}`
    );
    return response.data.data;
  },

  // Get available categories with counts
  getCategories: async (): Promise<ProjectCategoryOption[]> => {
    const response = await publicApi.get<ApiResponse<ProjectCategoryOption[]>>(
      "/projects/categories"
    );
    return response.data.data ?? [];
  },

  getProjects(filters?: ProjectFilters) {
    return this.getAll(filters);
  },

  getFeaturedProjects() {
    return this.getFeatured();
  },

  getProjectBySlug(slug: string) {
    return this.getBySlug(slug);
  },

  getRelatedProjects: async (project: Project): Promise<Project[]> => {
    const categories = Array.isArray(project.categoryIds) ? project.categoryIds : [];
    const primaryCategoryId = categories
      .map((category) => objectId(typeof category === "string" ? category : category?._id))
      .find((id) => id !== undefined);

    const response = await publicProjectsService.getAll({
      limit: 4,
      categoryIds: primaryCategoryId ? [primaryCategoryId] : undefined,
    });

    const currentId = objectId(project._id);
    return response.data.filter((item) => {
      const itemId = objectId(item._id);
      return currentId && itemId ? itemId !== currentId : item.slug !== project.slug;
    });
  },
};
