import { useEffect, useRef, useState } from "react";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import type { Contact, Deal, Organization, StageKey } from "../../api/types";
import { apiRequest, errorMessage, fieldErrors, invalidateEverything } from "../../api/client";
import { useAllContacts, useAllOrganizations, useMeta } from "../../api/hooks";
import { Dialog } from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/forms/FormField";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { STAGES, defaultProbability, isOpenStage } from "../../lib/stages";
import { centsToDollars, dollarsToCents } from "../../lib/money";
import { formatDateInput } from "../../lib/dates";
import { format } from "date-fns";

const PROBABILITY_MESSAGE = "Probability must be between 0 and 100.";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name.")
    .max(120, "Keep the name to 120 characters or fewer."),
  organization_id: z.string().min(1, "Choose an organization."),
  main_contact_id: z.string(),
  stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
  value: z
    .string()
    .trim()
    .min(1, "Enter a value of 0 or more.")
    .refine((value) => {
      const cents = dollarsToCents(value);
      return cents !== null && cents >= 0;
    }, "Enter a value of 0 or more."),
  probability: z
    .string()
    .trim()
    .min(1, PROBABILITY_MESSAGE)
    .refine((value) => {
      const parsed = Number(value);
      return /^\d+$/.test(value) && Number.isInteger(parsed) && parsed >= 0 && parsed <= 100;
    }, PROBABILITY_MESSAGE),
  close_date: z.string().min(1, "Choose a close date."),
});

type FormValues = z.infer<typeof schema>;

function formDefaults({
  deal,
  defaultStage,
  defaultOrganizationId,
  today,
}: {
  deal?: Deal | null;
  defaultStage: StageKey;
  defaultOrganizationId?: number | null;
  today: string;
}): FormValues {
  const stage = deal?.stage ?? defaultStage;
  return {
    name: deal?.name ?? "",
    organization_id: deal?.organization?.id
      ? String(deal.organization.id)
      : defaultOrganizationId
        ? String(defaultOrganizationId)
        : "",
    main_contact_id: deal?.main_contact ? String(deal.main_contact.id) : "",
    stage,
    value: deal ? centsToDollars(deal.value_cents) : "",
    probability: String(deal ? deal.probability : defaultProbability(stage)),
    close_date: deal ? formatDateInput(deal.close_date) : today,
  };
}

function useDealForm({
  open,
  onOpenChange,
  deal,
  defaultStage,
  defaultOrganizationId,
  today,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal | null;
  defaultStage: StageKey;
  defaultOrganizationId?: number | null;
  today: string;
}) {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const initialStage = deal?.stage ?? defaultStage;
  const previousStage = useRef<StageKey>(initialStage);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      ...formDefaults({ deal, defaultStage, defaultOrganizationId, today }),
      stage: initialStage,
      probability: String(defaultProbability(initialStage)),
    },
  });
  const { control, handleSubmit, register, reset, setError, setValue } = form;

  useEffect(() => {
    if (!open) return;
    const stage = deal?.stage ?? defaultStage;
    previousStage.current = stage;
    reset(formDefaults({ deal, defaultStage, defaultOrganizationId, today }));
  }, [open, deal, defaultStage, defaultOrganizationId, today, reset]);

  const stage = useWatch({ control, name: "stage" });
  const closeDateLocked = !isOpenStage(stage) && (!deal || deal.stage !== stage);
  const stageRegistration = register("stage");

  const onStageChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    stageRegistration.onChange(event);
    const next = event.target.value as StageKey;
    if (next !== previousStage.current) {
      previousStage.current = next;
      setValue("probability", String(defaultProbability(next)));
      setValue("close_date", today);
    }
  };

  const submit = handleSubmit(async (values) => {
    setSubmitting(true);
    const valueCents = dollarsToCents(values.value);
    const payload = {
      name: values.name,
      organization_id: Number(values.organization_id),
      main_contact_id: values.main_contact_id ? Number(values.main_contact_id) : null,
      stage: values.stage,
      value_cents: valueCents ?? 0,
      probability: Number(values.probability),
      close_date: values.close_date,
    };
    try {
      const result = deal
        ? await apiRequest<Deal>(`/deals/${deal.id}`, { method: "PATCH", body: payload })
        : await apiRequest<Deal>("/deals", { method: "POST", body: payload });
      if (result.promoted_contact) {
        toast.success(`${result.promoted_contact.name} is now a customer.`);
      } else {
        toast.success(deal ? "Deal updated." : "Deal created.");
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
        toast.error(errorMessage(error, "Couldn't save the deal."));
      }
    } finally {
      setSubmitting(false);
    }
  });

  return {
    form,
    closeDateLocked,
    stageRegistration,
    onStageChange,
    submitting,
    submit,
  };
}

function DealFields({
  form,
  organizations,
  contacts,
  closeDateLocked,
  stageRegistration,
  onStageChange,
}: {
  form: UseFormReturn<FormValues>;
  organizations: Organization[];
  contacts: Contact[];
  closeDateLocked: boolean;
  stageRegistration: ReturnType<UseFormReturn<FormValues>["register"]>;
  onStageChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
}) {
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <>
      <FormField label="Name" htmlFor="deal-name" error={errors.name?.message} required>
        <Input id="deal-name" invalid={Boolean(errors.name)} {...register("name")} />
      </FormField>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          label="Organization"
          htmlFor="deal-organization"
          error={errors.organization_id?.message}
          required
        >
          <Select
            id="deal-organization"
            invalid={Boolean(errors.organization_id)}
            {...register("organization_id")}
          >
            <option value="">Choose an organization</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField
          label="Main contact"
          htmlFor="deal-main-contact"
          error={errors.main_contact_id?.message}
        >
          <Select
            id="deal-main-contact"
            invalid={Boolean(errors.main_contact_id)}
            {...register("main_contact_id")}
          >
            <option value="">No main contact</option>
            {contacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {contact.name}
                {contact.organization ? ` — ${contact.organization.name}` : ""}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Stage" htmlFor="deal-stage" required>
          <Select id="deal-stage" {...stageRegistration} onChange={onStageChange}>
            {STAGES.map((entry) => (
              <option key={entry.key} value={entry.key}>
                {entry.label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Value (USD)" htmlFor="deal-value" error={errors.value?.message} required>
          <Input
            id="deal-value"
            inputMode="decimal"
            placeholder="24000"
            invalid={Boolean(errors.value)}
            {...register("value")}
          />
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          label="Probability (%)"
          htmlFor="deal-probability"
          error={errors.probability?.message}
          required
        >
          <Input
            id="deal-probability"
            type="number"
            min={0}
            max={100}
            step={1}
            invalid={Boolean(errors.probability)}
            {...register("probability")}
          />
        </FormField>
        <FormField
          label="Close date"
          htmlFor="deal-close-date"
          error={errors.close_date?.message}
          hint={closeDateLocked ? "The close date will be set to today." : undefined}
          required
        >
          <Input
            id="deal-close-date"
            type="date"
            disabled={closeDateLocked}
            invalid={Boolean(errors.close_date)}
            {...register("close_date")}
          />
        </FormField>
      </div>
    </>
  );
}

export function DealFormDialog({
  open,
  onOpenChange,
  deal,
  defaultStage = "new",
  defaultOrganizationId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal | null;
  defaultStage?: StageKey;
  defaultOrganizationId?: number | null;
}) {
  const organizations = useAllOrganizations();
  const contacts = useAllContacts();
  const meta = useMeta();
  const today = meta.data?.today ?? format(new Date(), "yyyy-MM-dd");
  const { form, closeDateLocked, stageRegistration, onStageChange, submitting, submit } =
    useDealForm({
      open,
      onOpenChange,
      deal,
      defaultStage,
      defaultOrganizationId,
      today,
    });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={deal ? "Edit deal" : "New deal"}
      description="A potential sale, with its stage, value and close date."
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="deal-form" disabled={submitting}>
            {submitting ? "Saving…" : deal ? "Save changes" : "Create deal"}
          </Button>
        </div>
      }
    >
      <form id="deal-form" className="space-y-4" noValidate onSubmit={submit}>
        <DealFields
          form={form}
          organizations={organizations.data ?? []}
          contacts={contacts.data ?? []}
          closeDateLocked={closeDateLocked}
          stageRegistration={stageRegistration}
          onStageChange={onStageChange}
        />
      </form>
    </Dialog>
  );
}
