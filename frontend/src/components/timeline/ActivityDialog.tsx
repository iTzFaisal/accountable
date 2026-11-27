import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import type { Activity, ActivityInput, ActivityTimelineItem } from "../../api/types";
import { apiRequest, errorMessage, fieldErrors, invalidateEverything } from "../../api/client";
import { Dialog } from "../ui/Dialog";
import { Button } from "../ui/Button";
import { FormField } from "../forms/FormField";
import { Input } from "../ui/Input";
import { Textarea } from "../ui/Select";
import { cn } from "../../lib/cn";
import {
  fromDateTimeInput,
  isDateTimeInput,
  nowDateTimeInput,
  toDateTimeInput,
} from "../../lib/dates";

const schema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: z
    .string()
    .trim()
    .min(1, "Enter a description.")
    .max(2000, "Keep the description to 2000 characters or fewer."),
  occurred_at: z.string().refine(isDateTimeInput, "Choose when this happened."),
  follow_up_date: z.string(),
  follow_up_done: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

const TYPES = [
  { key: "note", label: "Note" },
  { key: "call", label: "Call" },
  { key: "email", label: "Email" },
] as const;

export function ActivityDialog({
  open,
  onOpenChange,
  parentType,
  parentId,
  activity,
  defaultType = "note",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parentType: "contact" | "deal";
  parentId: number;
  activity?: Activity | ActivityTimelineItem | null;
  defaultType?: "note" | "call" | "email";
}) {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: defaultType,
      description: "",
      occurred_at: nowDateTimeInput(),
      follow_up_date: "",
      follow_up_done: false,
    },
  });

  const followUpDate = useWatch({ control, name: "follow_up_date" });
  const selectedType = useWatch({ control, name: "type" });

  useEffect(() => {
    if (!open) return;
    if (activity) {
      reset({
        type: activity.type,
        description: activity.description,
        occurred_at: toDateTimeInput(activity.occurred_at),
        follow_up_date: activity.follow_up_date ?? "",
        follow_up_done: activity.follow_up_done,
      });
    } else {
      reset({
        type: defaultType,
        description: "",
        occurred_at: nowDateTimeInput(),
        follow_up_date: "",
        follow_up_done: false,
      });
    }
  }, [open, activity, defaultType, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    const payload: ActivityInput = {
      type: values.type,
      description: values.description,
      occurred_at: fromDateTimeInput(values.occurred_at),
      follow_up_date: values.follow_up_date || null,
      follow_up_done: Boolean(values.follow_up_date) && values.follow_up_done,
    };
    try {
      if (activity) {
        await apiRequest(`/activities/${activity.id}`, {
          method: "PATCH",
          body: payload,
        });
        toast.success("Activity updated.");
      } else {
        await apiRequest(`/${parentType}s/${parentId}/activities`, {
          method: "POST",
          body: payload,
        });
        toast.success("Activity logged.");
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
        toast.error(errorMessage(error, "Couldn't save the activity."));
      }
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? "Edit activity" : "Log activity"}
      description={
        activity
          ? "Update what happened or mark the follow-up done."
          : "Record a note, call or email on this record."
      }
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="activity-form" disabled={submitting}>
            {submitting ? "Saving…" : activity ? "Save changes" : "Log activity"}
          </Button>
        </div>
      }
    >
      <form id="activity-form" className="space-y-4" onSubmit={onSubmit} noValidate>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-semibold text-ink">Type</legend>
          <div className="inline-flex items-center gap-1 rounded-[12px] bg-surface-muted p-1">
            {TYPES.map((entry) => (
              <label
                key={entry.key}
                className={cn(
                  "cursor-pointer rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus",
                  selectedType === entry.key
                    ? "bg-surface text-ink shadow-control"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                <input type="radio" value={entry.key} className="sr-only" {...register("type")} />
                {entry.label}
              </label>
            ))}
          </div>
        </fieldset>

        <FormField
          label="Description"
          htmlFor="activity-description"
          error={errors.description?.message}
          required
        >
          <Textarea
            id="activity-description"
            placeholder="What happened?"
            invalid={Boolean(errors.description)}
            {...register("description")}
          />
        </FormField>

        <FormField
          label="When"
          htmlFor="activity-occurred-at"
          error={errors.occurred_at?.message}
          required
        >
          <Input
            id="activity-occurred-at"
            type="datetime-local"
            invalid={Boolean(errors.occurred_at)}
            {...register("occurred_at")}
          />
        </FormField>

        <FormField
          label="Follow-up date"
          htmlFor="activity-follow-up"
          error={errors.follow_up_date?.message}
          hint="Optional. It appears on the dashboard until marked done."
        >
          <Input
            id="activity-follow-up"
            type="date"
            invalid={Boolean(errors.follow_up_date)}
            {...register("follow_up_date", {
              onChange: (event) => {
                if (!event.target.value) setValue("follow_up_done", false);
              },
            })}
          />
        </FormField>

        {activity && followUpDate ? (
          <label className="flex items-center gap-2.5 text-[13px] text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-control-line accent-primary"
              {...register("follow_up_done")}
            />
            Follow-up done
          </label>
        ) : null}
      </form>
    </Dialog>
  );
}
