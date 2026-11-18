import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import type { Contact } from "../../api/types";
import {
  apiRequest,
  errorMessage,
  fieldErrors,
  invalidateEverything,
} from "../../api/client";
import { useAllOrganizations } from "../../api/hooks";
import { Dialog } from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/forms/FormField";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { CONTACT_STATUSES } from "../../lib/stages";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name.")
    .max(120, "Keep the name to 120 characters or fewer."),
  email: z
    .string()
    .trim()
    .max(254, "Keep the email to 254 characters or fewer.")
    .refine(
      (value) => !value || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value),
      "Enter a valid email address.",
    ),
  phone: z.string().trim().max(40, "Keep the phone to 40 characters or fewer."),
  job_title: z.string().trim().max(120, "Keep the job title to 120 characters or fewer."),
  organization_id: z.string(),
  status: z.enum(["lead", "qualified", "customer"]),
});

type FormValues = z.infer<typeof schema>;

export function ContactFormDialog({
  open,
  onOpenChange,
  contact,
  defaultOrganizationId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact | null;
  defaultOrganizationId?: number | null;
}) {
  const queryClient = useQueryClient();
  const organizations = useAllOrganizations();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      job_title: "",
      organization_id: "",
      status: "lead",
    },
  });

  useEffect(() => {
    if (!open) return;
    reset(
      contact
        ? {
            name: contact.name,
            email: contact.email ?? "",
            phone: contact.phone ?? "",
            job_title: contact.job_title ?? "",
            organization_id: contact.organization ? String(contact.organization.id) : "",
            status: contact.status,
          }
        : {
            name: "",
            email: "",
            phone: "",
            job_title: "",
            organization_id: defaultOrganizationId
              ? String(defaultOrganizationId)
              : "",
            status: "lead",
          },
    );
  }, [open, contact, defaultOrganizationId, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    const payload = {
      name: values.name,
      email: values.email || null,
      phone: values.phone || null,
      job_title: values.job_title || null,
      organization_id: values.organization_id
        ? Number(values.organization_id)
        : null,
      status: values.status,
    };
    try {
      if (contact) {
        await apiRequest(`/contacts/${contact.id}`, {
          method: "PATCH",
          body: payload,
        });
        toast.success("Contact updated.");
      } else {
        await apiRequest("/contacts", { method: "POST", body: payload });
        toast.success("Contact created.");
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
        toast.error(errorMessage(error, "Couldn't save the contact."));
      }
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "New contact"}
      description="People you deal with, whether they are leads or customers."
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="contact-form" disabled={submitting}>
            {submitting ? "Saving…" : contact ? "Save changes" : "Create contact"}
          </Button>
        </div>
      }
    >
      <form id="contact-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <FormField
          label="Name"
          htmlFor="contact-name"
          error={errors.name?.message}
          required
        >
          <Input
            id="contact-name"
            autoFocus
            invalid={Boolean(errors.name)}
            {...register("name")}
          />
        </FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField
            label="Email"
            htmlFor="contact-email"
            error={errors.email?.message}
          >
            <Input
              id="contact-email"
              type="email"
              invalid={Boolean(errors.email)}
              {...register("email")}
            />
          </FormField>
          <FormField
            label="Phone"
            htmlFor="contact-phone"
            error={errors.phone?.message}
          >
            <Input
              id="contact-phone"
              invalid={Boolean(errors.phone)}
              {...register("phone")}
            />
          </FormField>
        </div>
        <FormField
          label="Job title"
          htmlFor="contact-job-title"
          error={errors.job_title?.message}
        >
          <Input
            id="contact-job-title"
            invalid={Boolean(errors.job_title)}
            {...register("job_title")}
          />
        </FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField
            label="Organization"
            htmlFor="contact-organization"
            error={errors.organization_id?.message}
          >
            <Select
              id="contact-organization"
              invalid={Boolean(errors.organization_id)}
              {...register("organization_id")}
            >
              <option value="">No organization</option>
              {(organizations.data ?? []).map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField
            label="Status"
            htmlFor="contact-status"
            error={errors.status?.message}
          >
            <Select id="contact-status" {...register("status")}>
              {CONTACT_STATUSES.map((status) => (
                <option key={status.key} value={status.key}>
                  {status.label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </form>
    </Dialog>
  );
}
