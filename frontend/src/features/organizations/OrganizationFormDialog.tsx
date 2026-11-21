import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import type { Organization } from "../../api/types";
import {
  apiRequest,
  errorMessage,
  fieldErrors,
  invalidateEverything,
} from "../../api/client";
import { Dialog } from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/forms/FormField";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Select";

function validWebsite(value: string): boolean {
  if (!value) return true;
  if (/\s/.test(value)) return false;
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name.")
    .max(120, "Keep the name to 120 characters or fewer."),
  website: z
    .string()
    .trim()
    .max(200, "Keep the website to 200 characters or fewer.")
    .refine(validWebsite, "Enter a valid website address."),
  industry: z
    .string()
    .trim()
    .max(80, "Keep the industry to 80 characters or fewer."),
  notes: z.string().max(2000, "Keep the notes to 2000 characters or fewer."),
});

type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = { name: "", website: "", industry: "", notes: "" };

export function OrganizationFormDialog({
  open,
  onOpenChange,
  organization,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Organization | null;
}) {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    reset(
      organization
        ? {
            name: organization.name,
            website: organization.website ?? "",
            industry: organization.industry ?? "",
            notes: organization.notes ?? "",
          }
        : EMPTY,
    );
  }, [open, organization, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    const payload = {
      name: values.name,
      website: values.website || null,
      industry: values.industry || null,
      notes: values.notes || null,
    };
    try {
      if (organization) {
        await apiRequest(`/organizations/${organization.id}`, {
          method: "PATCH",
          body: payload,
        });
        toast.success("Organization updated.");
      } else {
        await apiRequest("/organizations", { method: "POST", body: payload });
        toast.success("Organization created.");
      }
      invalidateEverything(queryClient);
      onOpenChange(false);
    } catch (error) {
      const errors = fieldErrors(error);
      let matched = false;
      for (const [field, message] of Object.entries(errors)) {
        if (field in schema.shape) {
          setError(field as keyof FormValues, { message });
          matched = true;
        }
      }
      if (!matched) {
        toast.error(errorMessage(error, "Couldn't save the organization."));
      }
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "New organization"}
      description="Companies you do business with."
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="organization-form" disabled={submitting}>
            {submitting ? "Saving…" : organization ? "Save changes" : "Create organization"}
          </Button>
        </div>
      }
    >
      <form id="organization-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <FormField
          label="Name"
          htmlFor="organization-name"
          error={errors.name?.message}
          required
        >
          <Input
            id="organization-name"
            autoFocus
            invalid={Boolean(errors.name)}
            {...register("name")}
          />
        </FormField>
        <FormField
          label="Website"
          htmlFor="organization-website"
          error={errors.website?.message}
          hint="Optional. A bare domain gets https://."
        >
          <Input
            id="organization-website"
            placeholder="northwind.example"
            invalid={Boolean(errors.website)}
            {...register("website")}
          />
        </FormField>
        <FormField
          label="Industry"
          htmlFor="organization-industry"
          error={errors.industry?.message}
        >
          <Input
            id="organization-industry"
            placeholder="Logistics"
            invalid={Boolean(errors.industry)}
            {...register("industry")}
          />
        </FormField>
        <FormField
          label="Notes"
          htmlFor="organization-notes"
          error={errors.notes?.message}
        >
          <Textarea
            id="organization-notes"
            placeholder="Anything worth remembering."
            invalid={Boolean(errors.notes)}
            {...register("notes")}
          />
        </FormField>
      </form>
    </Dialog>
  );
}
