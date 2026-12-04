import { Checkbox, Text } from "@radix-ui/themes";
import styled from "styled-components";

const ShowVotingLabel = styled.label`
  align-items: center;
  cursor: pointer;
  display: flex;
  gap: 0.5rem;
`;

const StyledCheckbox = styled(Checkbox)``;

interface ShowVotingCheckboxProps {
  showVoting: boolean;
  onShowVotingChange: (checked: boolean) => void;
}

export function ShowVotingCheckbox({
  showVoting,
  onShowVotingChange,
}: ShowVotingCheckboxProps) {
  return (
    <ShowVotingLabel>
      <StyledCheckbox
        checked={showVoting}
        onCheckedChange={(checked) => onShowVotingChange(checked === true)}
      />
      <Text size="2">Show votes</Text>
    </ShowVotingLabel>
  );
}
