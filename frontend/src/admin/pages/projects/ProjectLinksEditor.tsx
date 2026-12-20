import { useRef } from "react";
import {
  Controller,
  useFieldArray,
  useWatch,
  type FieldErrors,
  type UseFormReturn,
} from "react-hook-form";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { detectLink, linkKeys, linkTypes, parseLink } from "@/projectLinks";
import type { ProjectFormData } from "./ProjectForm";

type Props = Pick<
  UseFormReturn<ProjectFormData>,
  "control" | "register" | "setValue"
> & {
  errors: FieldErrors<ProjectFormData>["additionalLinks"];
};

export default function ProjectLinksEditor({
  control,
  register,
  setValue,
  errors,
}: Props) {
  const { fields, append, remove, move } = useFieldArray({
    control,
    name: "additionalLinks",
  });
  const links = useWatch({ control, name: "additionalLinks" });
  const manual = useRef(new Set<string>());
  return (
    <section className="space-y-3 text-sm text-slate-200">
      <h3 className="font-bold">
        الروابط الإضافية للمشروع{" "}
        <span className="text-xs text-slate-400" lang="en">
          Additional Project Links
        </span>
      </h3>
      <p className="text-slate-300">
        أضف روابط التطبيقات والمتاجر والعروض التجريبية وأي وجهات إضافية مرتبطة
        بهذا المشروع.
      </p>
      {!fields.length && (
        <p className="rounded-lg border border-dashed border-slate-600 p-4 text-center text-slate-400">
          لا توجد روابط إضافية
        </p>
      )}
      {fields.map((field, i) => {
        const current = links?.[i] ?? field;
        const Icon = linkTypes[current.type].icon;
        const error = errors?.[i];
        const path = `additionalLinks.${i}` as const;
        return (
          <fieldset
            key={field.id}
            className="min-w-0 space-y-3 rounded-xl border border-slate-600 bg-slate-900/40 p-4"
          >
            <legend className="px-2">رابط {i + 1}</legend>
            <div className="flex flex-wrap items-center gap-2">
              <Icon aria-hidden className="size-5 text-emerald-400" />
              <Controller
                control={control}
                name={`${path}.type`}
                render={({ field: input }) => (
                  <select
                    {...input}
                    aria-label="نوع الرابط"
                    className="min-w-0 rounded-lg bg-slate-700 p-2"
                    onChange={(e) => {
                      manual.current.add(field.id);
                      input.onChange(e);
                    }}
                  >
                    {linkKeys.map((key) => (
                      <option key={key} value={key}>
                        {linkTypes[key].ar}
                      </option>
                    ))}
                  </select>
                )}
              />
              <Controller
                control={control}
                name={`${path}.isActive`}
                render={({ field: input }) => (
                  <Switch
                    aria-label="تفعيل الرابط"
                    checked={input.value}
                    onCheckedChange={input.onChange}
                  />
                )}
              />
              {current.isActive ? "مفعّل" : "مخفي"}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                اسم الرابط بالعربية
                <Input {...register(`${path}.label`)} />
                <span className="text-red-300">{error?.label?.message}</span>
              </label>
              <label>
                اسم الرابط بالإنجليزية (اختياري)
                <Input dir="ltr" {...register(`${path}.labelEn`)} />
                <span className="text-red-300">{error?.labelEn?.message}</span>
              </label>
            </div>
            <label className="block">
              عنوان URL
              <Input
                dir="ltr"
                placeholder="https://"
                {...register(`${path}.url`, {
                  onChange: (e) => {
                    if (!field.url && !manual.current.has(field.id))
                      setValue(`${path}.type`, detectLink(e.target.value), {
                        shouldDirty: true,
                      });
                  },
                })}
              />
              <span className="text-red-300">{error?.url?.message}</span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                aria-label="تحريك لأعلى"
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                aria-label="تحريك لأسفل"
                disabled={i === fields.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown />
              </Button>
              {parseLink(current.url) && (
                <a
                  className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                  href={current.url.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={16} /> معاينة
                </a>
              )}
              <Button
                type="button"
                variant="ghost"
                className="ms-auto text-red-300"
                onClick={() => remove(i)}
              >
                <Trash2 /> حذف الرابط
              </Button>
            </div>
          </fieldset>
        );
      })}
      <Button
        type="button"
        className="bg-emerald-700 hover:bg-emerald-600"
        onClick={() =>
          append({
            type: "custom",
            label: "",
            labelEn: "",
            url: "",
            isActive: true,
          })
        }
      >
        <Plus /> إضافة رابط
      </Button>
    </section>
  );
}
