"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { IconButton, Popover, Text } from "@radix-ui/themes";

const CLOSE_DELAY_MS = 150;

/**
 * A small ⓘ button with a note. With a mouse it opens on hover; on touch screens (no hover)
 * it opens on tap. Click/tap toggles it, and Escape or an outside click closes it.
 */
export function InfoPopover({ label = "More information", children }: { label?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const hovering = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  useEffect(() => cancelClose, []);

  const onEnter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    hovering.current = true;
    cancelClose();
    setOpen(true);
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    hovering.current = false;
    cancelClose();
    // A short delay lets the pointer cross the gap between the button and the note.
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        // A click while hovering would otherwise toggle the hover-opened note shut.
        if (!next && hovering.current) return;
        setOpen(next);
      }}
    >
      <Popover.Trigger>
        <IconButton
          size="1"
          variant="ghost"
          color="gray"
          radius="full"
          aria-label={label}
          onPointerEnter={onEnter}
          onPointerLeave={onLeave}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <circle cx="8" cy="8" r="6.75" stroke="currentColor" strokeWidth="1.5" />
            <path d="M8 7.25v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="8" cy="4.9" r="0.9" fill="currentColor" />
          </svg>
        </IconButton>
      </Popover.Trigger>
      <Popover.Content
        size="1"
        maxWidth="300px"
        side="top"
        onPointerEnter={onEnter}
        onPointerLeave={onLeave}
        // Keep focus on the page when the note opens on hover.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <Text as="p" size="2">
          {children}
        </Text>
      </Popover.Content>
    </Popover.Root>
  );
}
