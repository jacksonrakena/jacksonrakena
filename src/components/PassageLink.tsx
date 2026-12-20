import type { ReactNode } from "react";
import { Flex, HoverCard, Link, Text } from "@radix-ui/themes";

interface PassageLinkProps {
  /** e.g. "Revelation 3:17" */
  reference: string;
  /** Bible Gateway version code, e.g. "MSG", "NIV", "ESV". */
  version: string;
  /** Full name of the translation, shown in the card, e.g. "The Message". */
  translation: string;
  /** The passage text, shown in the card. */
  passage: ReactNode;
  /** Copyright notice the translation asks for when quoted, if any. */
  copyright?: string;
  children: ReactNode;
}

/**
 * A link to a Bible passage on Bible Gateway that shows the passage in a small card on hover
 * (or keyboard focus). On touch screens it's a plain link.
 */
export function PassageLink({ reference, version, translation, passage, copyright, children }: PassageLinkProps) {
  const href = `https://www.biblegateway.com/passage/?search=${encodeURIComponent(reference)}&version=${encodeURIComponent(version)}`;
  return (
    <HoverCard.Root openDelay={200} closeDelay={100}>
      <HoverCard.Trigger>
        <Link href={href} target="_blank" rel="noreferrer">
          {children}
        </Link>
      </HoverCard.Trigger>
      <HoverCard.Content size="1" maxWidth="340px" side="top">
        <Flex direction="column" gap="2">
          <Text as="div" size="2" weight="bold">
            {reference}
          </Text>
          <Text as="p" size="2">
            {passage}
          </Text>
          <Text as="div" size="1" color="gray">
            {translation} ({version})
          </Text>
          {copyright && (
            <Text as="div" size="1" color="gray">
              {copyright}
            </Text>
          )}
        </Flex>
      </HoverCard.Content>
    </HoverCard.Root>
  );
}
