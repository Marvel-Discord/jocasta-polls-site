"use client";

import styled from "styled-components";

export interface SiteNavProps {
  marvelBaseUrl?: string;
}

const Nav = styled.nav`
  align-items: center;
  background: transparent;
  display: flex;
  font-size: 0.875rem;
  gap: 0.5rem;
  justify-content: center;
  line-height: 1.2;
`;

const NavLink = styled.a<{ $current?: boolean }>`
  color: inherit;
  opacity: ${({ $current }) => ($current ? 0.95 : 0.65)};
  text-decoration: none;
  transition: opacity 0.2s;

  &:hover {
    opacity: 1;
  }

  ${({ $current }) =>
    $current &&
    `
    font-weight: 600;
  `}
`;

const Separator = styled.span`
  opacity: 0.35;
  user-select: none;
`;

export default function SiteNav({ marvelBaseUrl }: SiteNavProps) {
  return (
    <Nav aria-label="Site links">
      {marvelBaseUrl && (
        <>
          <NavLink href={marvelBaseUrl}>Home</NavLink>
          <Separator aria-hidden="true">|</Separator>
          <NavLink href={`${marvelBaseUrl}/gallery`}>Gallery</NavLink>
          <Separator aria-hidden="true">|</Separator>
        </>
      )}
      <NavLink href="/" aria-current="page" $current>
        Polls
      </NavLink>
    </Nav>
  );
}
