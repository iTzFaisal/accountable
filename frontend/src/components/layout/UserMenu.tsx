import { useId } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, LogOut, Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useSession } from "../../app/SessionProvider";
import { useTheme } from "../../app/ThemeProvider";
import { useMe } from "../../features/sign-in/useMe";
import type { ThemeChoice } from "../../lib/theme";

const THEME_OPTIONS: { choice: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { choice: "light", label: "Light", icon: Sun },
  { choice: "dark", label: "Dark", icon: Moon },
  { choice: "system", label: "System", icon: Monitor },
];

const rowClass =
  "flex h-10 cursor-pointer items-center gap-3 rounded-[12px] px-3 text-[14px] text-ink outline-none data-[highlighted]:bg-hover-tint data-[highlighted]:text-ink";

function isThemeChoice(value: string): value is ThemeChoice {
  return THEME_OPTIONS.some((option) => option.choice === value);
}

function ThemeGroup() {
  const { choice, setChoice } = useTheme();
  const labelId = useId();
  return (
    <DropdownMenu.RadioGroup
      aria-labelledby={labelId}
      value={choice}
      onValueChange={(value) => {
        if (isThemeChoice(value)) setChoice(value);
      }}
      className="mt-2"
    >
      <DropdownMenu.Label
        id={labelId}
        className="px-3 pb-1 pt-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-muted"
      >
        Theme
      </DropdownMenu.Label>
      {THEME_OPTIONS.map(({ choice: option, label, icon: Icon }) => (
        <DropdownMenu.RadioItem
          key={option}
          value={option}
          // Choosing a theme applies it and keeps the menu open (G11).
          onSelect={(event) => event.preventDefault()}
          className={rowClass}
        >
          <Icon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
          <span className="flex-1">{label}</span>
          <DropdownMenu.ItemIndicator>
            <Check
              aria-hidden="true"
              className="h-[18px] w-[18px] text-primary-text"
              strokeWidth={1.75}
            />
          </DropdownMenu.ItemIndicator>
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
  );
}

export function UserMenu() {
  const me = useMe();
  const { signOut } = useSession();
  const name = me.data?.name;
  const email = me.data?.email ?? "";

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={name ? `User menu, ${name}` : "User menu"}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-[13px] font-semibold text-on-brand transition-colors duration-150 hover:bg-primary-hover"
        >
          <span aria-hidden="true">{me.data?.initials ?? ""}</span>
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[260px] rounded-[20px] bg-surface-raised p-2 shadow-floating"
        >
          <div className="px-3 pb-1 pt-2">
            <p className="truncate text-[14px] font-semibold text-ink">{name}</p>
            <p title={email} className="truncate text-[13px] text-ink-muted">
              {email}
            </p>
          </div>
          <ThemeGroup />
          <DropdownMenu.Item onSelect={() => void signOut()} className={`${rowClass} mt-2`}>
            <LogOut aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
