"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  clampUtcParts,
  daysInUtcMonth,
  isoFromUtcParts,
  utcPartsFromIso,
  utcPartsNow,
  utcWeekday,
  type UtcDateTimeParts,
} from "@/lib/archive/utc-datetime";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const EMPTY_TIME = { hour: 0, minute: 0, second: 0 };

function CalendarIcon() {
  return (
    <svg
      className="h-3.5 w-3.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
    </svg>
  );
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function UtcDateTimeField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const fieldId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ year: 2026, month: 1 });
  const parsed = utcPartsFromIso(value);
  const time = parsed ?? EMPTY_TIME;

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    pickerRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const cells = useMemo(() => {
    const firstWeekday = utcWeekday(view.year, view.month, 1);
    const count = daysInUtcMonth(view.year, view.month);
    return [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: count }, (_, index) => index + 1),
    ];
  }, [view.month, view.year]);

  const writeParts = (next: UtcDateTimeParts) => {
    const clamped = clampUtcParts(next);
    setView({ year: clamped.year, month: clamped.month });
    onChange(isoFromUtcParts(clamped));
  };

  const togglePicker = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const next = parsed ?? utcPartsNow();
    setView({ year: next.year, month: next.month });
    setOpen(true);
  };

  return (
    <div ref={rootRef} className="flex flex-col gap-1 text-xs text-muted">
      <label htmlFor={fieldId}>{label}</label>
      <div className="round-control flex min-w-0 items-center bg-transparent pr-1">
        <input
          id={fieldId}
          className="min-w-0 flex-1 bg-transparent py-1.5 pl-3 pr-9 font-mono text-sm text-foreground outline-none"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
        />
        <button
          type="button"
          className="pressable inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-foreground"
          aria-label={`Open ${label} calendar`}
          aria-expanded={open}
          aria-controls={`${fieldId}-picker`}
          onClick={togglePicker}
        >
          <CalendarIcon />
        </button>
      </div>
      {open ? (
        <div
          ref={pickerRef}
          id={`${fieldId}-picker`}
          role="dialog"
          aria-label={`${label} calendar, UTC`}
          className="material-panel mt-1 w-full max-w-[18.5rem] p-3"
        >
          <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
            Pick a UTC date and time
          </p>
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              className="round-control pressable px-2 py-0.5 text-xs text-foreground"
              aria-label="Previous UTC month"
              onClick={() => setView((current) => ({ ...current, ...shiftMonth(current.year, current.month, -1) }))}
            >
              Prev
            </button>
            <p className="text-xs font-medium text-foreground">
              {MONTHS[view.month - 1]} {view.year} UTC
            </p>
            <button
              type="button"
              className="round-control pressable px-2 py-0.5 text-xs text-foreground"
              aria-label="Next UTC month"
              onClick={() => setView((current) => ({ ...current, ...shiftMonth(current.year, current.month, 1) }))}
            >
              Next
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-muted">
            {WEEKDAYS.map((day) => (
              <span key={day} className="py-1">
                {day}
              </span>
            ))}
            {cells.map((day, index) => {
              if (day === null) {
                return <span key={`empty-${index}`} />;
              }
              const isSelected =
                parsed?.year === view.year && parsed.month === view.month && parsed.day === day;
              return (
                <button
                  key={day}
                  type="button"
                  aria-label={`${day} ${MONTHS[view.month - 1]} ${view.year} UTC`}
                  aria-pressed={isSelected}
                  className={`rounded-xl py-1 text-xs tabular-nums transition-colors ${
                    isSelected
                      ? "bg-surface-active font-medium text-foreground"
                      : "text-foreground hover:bg-surface-hover"
                  }`}
                  onClick={() =>
                    writeParts({
                      year: view.year,
                      month: view.month,
                      day,
                      hour: time.hour,
                      minute: time.minute,
                      second: time.second,
                    })
                  }
                >
                  {day}
                </button>
              );
            })}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(
              [
                ["Hour", "hour", 23],
                ["Minute", "minute", 59],
                ["Second", "second", 59],
              ] as const
            ).map(([name, key, max]) => (
              <label key={key} className="flex flex-col gap-1 text-[10px] uppercase tracking-[0.12em] text-muted">
                {name} UTC
                <input
                  className="round-control bg-transparent px-2 py-1 font-mono text-sm tabular-nums text-foreground"
                  type="number"
                  min={0}
                  max={max}
                  value={time[key]}
                  onChange={(event) => {
                    const day =
                      parsed?.year === view.year && parsed.month === view.month
                        ? parsed.day
                        : Math.min(daysInUtcMonth(view.year, view.month), parsed?.day ?? 1);
                    writeParts({
                      year: view.year,
                      month: view.month,
                      day,
                      hour: time.hour,
                      minute: time.minute,
                      second: time.second,
                      [key]: Number(event.target.value),
                    });
                  }}
                />
              </label>
            ))}
          </div>
          <p className="mt-2 font-mono text-[10px] text-muted">
            {parsed ? isoFromUtcParts(parsed) : "Times are UTC"}
          </p>
        </div>
      ) : null}
    </div>
  );
}
