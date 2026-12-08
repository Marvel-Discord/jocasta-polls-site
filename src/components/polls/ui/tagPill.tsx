import styled from "styled-components";
import { Text } from "@radix-ui/themes";
import { getTagColors } from "@/utils";
import type { Tag } from "@/types/jocasta";

export const Pill = styled(Text).attrs({ size: "1", trim: "both" })`
  border-radius: 100rem;
  font-weight: 500;
  padding-block: 0.3rem;
  padding-inline: 0.5rem;
`;

export const TagPill = styled(Pill)<{ $tag?: Partial<Tag> }>`
  ${({ $tag }) => {
    const { backgroundColor, textColor } = getTagColors($tag);
    return `
      background-color: ${backgroundColor ?? "var(--red-9)"};
      color: ${textColor ?? "#fff"};
    `;
  }}
`;
