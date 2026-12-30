import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "../lib/cn";
import { Command, CommandInput, CommandItem, CommandList } from "./ui/command";
import { field } from "./ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

/** A record that exists, or the name of one to add. */
export type Choice = { id: number | null; name: string };

type Props = {
  id: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  value: Choice | null;
  onChange: (choice: Choice | null) => void;
  options: Choice[];
  /** What's shown before anything is chosen, such as "Choose an organization" */
  placeholder: string;
  /** Offers to add a name that isn't listed */
  canAdd?: boolean;
  /** The words for choosing nothing, if that's allowed */
  none?: string;
  /** Something to know about the name being typed, before adding it */
  noteFor?: (name: string) => string[];
  disabled?: boolean;
};

// More than anyone reads through. Typing finds the rest.
const MOST_SHOWN = 60;

export function RecordPicker({
  value,
  onChange,
  options,
  placeholder,
  canAdd,
  none,
  noteFor,
  disabled,
  ...control
}: Props) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const name = typed.trim();

  const choose = (choice: Choice | null) => {
    onChange(choice);
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setTyped("");
      }}
    >
      <PopoverTrigger
        type="button"
        role="combobox"
        aria-expanded={open}
        disabled={disabled}
        className={cn(
          field,
          "flex h-10 items-center justify-between gap-2 text-left disabled:opacity-70",
          !value && "text-quiet",
        )}
        {...control}
      >
        <span className="truncate">{value ? value.name : placeholder}</span>
        {value && value.id === null && (
          <span className="ml-auto shrink-0 rounded-full bg-new-soft px-2 text-[12px] font-semibold">
            New
          </span>
        )}
        <ChevronsUpDown size={15} className="shrink-0 text-quiet" aria-hidden />
      </PopoverTrigger>
      <PopoverContent>
        <Command label={placeholder}>
          <CommandInput
            placeholder={canAdd ? "Search, or type a new name" : "Search"}
            value={typed}
            onValueChange={setTyped}
          />
          <Choices
            {...{ name, value, options, canAdd, none, noteFor, choose }}
          />
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** What matches the name typed so far, with the ways to choose nothing or to add it. */
function Choices({
  name,
  value,
  options,
  canAdd,
  none,
  noteFor,
  choose,
}: Pick<Props, "value" | "options" | "canAdd" | "none" | "noteFor"> & {
  name: string;
  choose: (choice: Choice | null) => void;
}) {
  const matches = useMemo(
    () =>
      options.filter((option) =>
        option.name.toLowerCase().includes(name.toLowerCase()),
      ),
    [options, name],
  );
  const notes = name && noteFor ? noteFor(name) : [];

  return (
    <CommandList>
      {none && !name && (
        <CommandItem
          value="none"
          onSelect={() => choose(null)}
          className="text-quiet"
        >
          {none}
        </CommandItem>
      )}
      {matches.slice(0, MOST_SHOWN).map((option) => (
        <CommandItem
          key={option.id}
          value={`id ${option.id}`}
          onSelect={() => choose(option)}
        >
          <span className="truncate">{option.name}</span>
          {option.id === value?.id && (
            <Check size={15} className="ml-auto shrink-0" aria-hidden />
          )}
        </CommandItem>
      ))}
      {matches.length > MOST_SHOWN && (
        <p className="px-2.5 py-2 text-[13px] text-quiet">
          Type to find the other {matches.length - MOST_SHOWN}.
        </p>
      )}
      {!matches.length && !(canAdd && name) && (
        <p className="px-2.5 py-2 text-quiet">
          {options.length ? "Nothing matches." : "None yet."}
        </p>
      )}
      {notes.map((note) => (
        <p
          key={note}
          role="status"
          className="my-1 rounded-lg bg-qualified-soft px-2.5 py-2 text-[13px]"
        >
          {note}
        </p>
      ))}
      {canAdd &&
        (name ? (
          <CommandItem
            value="add"
            onSelect={() => choose({ id: null, name })}
            className="font-semibold"
          >
            <Plus size={15} className="shrink-0" aria-hidden />
            <span className="truncate">Add “{name}”</span>
          </CommandItem>
        ) : (
          <p className="px-2.5 py-2 text-[13px] text-quiet">
            Not listed? Type a name to add it.
          </p>
        ))}
    </CommandList>
  );
}
