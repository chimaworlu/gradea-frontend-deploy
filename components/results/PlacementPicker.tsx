"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { PlacementTarget } from "../../lib/api/shared";
import { listboxKey } from "../../lib/auth/listbox";
import { placementLabel } from "../../lib/scan/magic-write";
import formStyles from "../auth/form.module.css";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./magic-write.module.css";

/**
 * "Where does this go?" on the C8 draft: the same styled select-only combobox as the career level
 * picker (A3 / A1 "Career level menu"), with the list exactly as wide as the field. Arrow keys,
 * Enter, Space, Escape, Home, End and letters work, and screen readers hear the highlighted row.
 * A long name is cut with an ellipsis on the field (the full name is its title) and wraps to two
 * lines in the list. With nothing picked, the field shows the placeholder, which cannot be chosen.
 */
export function PlacementPicker({
  id,
  labelId,
  placements,
  value,
  placeholder,
  onValueChange,
  disabled,
  describedBy,
  autoFocusTarget,
}: {
  id: string;
  labelId: string;
  placements: readonly PlacementTarget[];
  /** The chosen entry_id, or "" for none. */
  value: string;
  placeholder: string;
  onValueChange: (entryId: string) => void;
  disabled?: boolean;
  describedBy?: string;
  /** Marks the field for the popup to focus first (when nothing is picked yet). */
  autoFocusTarget?: boolean;
}) {
  const labels = placements.map((target) => placementLabel(target));
  const selected = placements.findIndex((target) => target.entry_id === value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function choose(index: number) {
    const target = placements[index];
    if (target !== undefined) onValueChange(target.entry_id);
    close();
  }

  // A press anywhere else closes the list without changing the value.
  useEffect(() => {
    if (!open) return undefined;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false);
        setActive(-1);
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  // The whole list in view when it opens (the popup scrolls inside on a short screen), and the
  // highlighted row in view as it moves.
  useEffect(() => {
    if (!open) return;
    if (active >= 0) {
      document.getElementById(optionId(active))?.scrollIntoView({ block: "nearest" });
    } else {
      list.current?.scrollIntoView({ block: "nearest" });
    }
  });

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    // Escape in the open list closes only the list, never the popup around it.
    if (open && event.key === "Escape") event.stopPropagation();
    const step = listboxKey({ open, active }, event, selected, labels);
    if (step.handled) event.preventDefault();
    if (step.choose !== undefined) {
      choose(step.choose);
      return;
    }
    setOpen(step.open);
    setActive(step.active);
  }

  const shown = selected >= 0 ? labels[selected] : undefined;

  return (
    <div className={`${formStyles.control} ${styles.placementControl}`} ref={root}>
      <button
        type="button"
        id={id}
        role="combobox"
        className={`${formStyles.input} ${formStyles.picker} ${formStyles.withIcon} ${styles.placementField} ${selected < 0 ? formStyles.pickerEmpty : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={`${labelId} ${id}`}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-describedby={describedBy}
        title={shown}
        disabled={disabled}
        data-autofocus={autoFocusTarget ? true : undefined}
        // Mouse and touch: a press opens or closes. Keys are handled in onKeyDown instead.
        onClick={(event) => {
          if (event.detail === 0) return;
          if (open) close();
          else {
            setOpen(true);
            setActive(selected >= 0 ? selected : 0);
          }
        }}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!(event.relatedTarget instanceof Node && root.current?.contains(event.relatedTarget)))
            close();
        }}
      >
        <span className={styles.placementValue}>{shown ?? placeholder}</span>
      </button>
      <span className={formStyles.chevron}>
        <FieldIcon name={open ? "chevronUp" : "chevronDown"} />
      </span>
      <ul
        ref={list}
        id={listId}
        role="listbox"
        aria-labelledby={labelId}
        className={formStyles.listbox}
        hidden={!open}
        // Keep focus on the field while a row is pressed, so the list does not close first.
        onPointerDown={(event) => event.preventDefault()}
      >
        {placements.map((target, index) => (
          <li
            key={target.entry_id}
            id={optionId(index)}
            role="option"
            aria-selected={index === selected}
            title={labels[index]}
            className={`${formStyles.option} ${styles.placementOption} ${index === active ? formStyles.optionActive : ""} ${index === selected ? formStyles.optionSelected : ""}`}
            onPointerMove={() => setActive(index)}
            onClick={() => choose(index)}
          >
            <span className={styles.placementOptionText}>{labels[index]}</span>
            {index === selected ? (
              <span className={formStyles.optionCheck}>
                <FieldIcon name="check" />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
