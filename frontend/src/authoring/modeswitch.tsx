/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Segmented } from '@/components/segmented';

/**
 * The two ways to write an agent.
 */
export type EditorMode = 'form' | 'json';

const MODES: readonly { readonly value: EditorMode; readonly label: string }[] =
  [
    { value: 'form', label: 'Form' },
    { value: 'json', label: 'JSON' },
  ];

/**
 * The props for the `ModeSwitch` component.
 */
type ModeSwitchProps = {
  readonly mode: EditorMode;
  readonly onChange: (mode: EditorMode) => void;
};

/**
 * A React component that renders the choice between the form and JSON.
 */
export function ModeSwitch(props: ModeSwitchProps): ReactNode {
  const { mode, onChange } = props;
  return (
    <Segmented
      label="Editor"
      options={MODES}
      value={mode}
      onChange={onChange}
    />
  );
}
