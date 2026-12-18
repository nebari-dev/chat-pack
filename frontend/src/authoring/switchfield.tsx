/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';

import { Switch } from '@/components/ui/switch';

/**
 * The props for the `SwitchField` component.
 */
type SwitchFieldProps = {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly description?: ReactNode;
  readonly disabled?: boolean;
};

/**
 * A React component that renders a labeled on/off setting of the agent form.
 */
export function SwitchField(props: SwitchFieldProps): ReactNode {
  const { label, checked, onChange, description, disabled } = props;
  const descriptionLine = description ? (
    <FieldDescription className="text-[13px]">{description}</FieldDescription>
  ) : null;
  return (
    <Field className="flex-row items-start gap-3">
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className="mt-0.5"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <FieldLabel>{label}</FieldLabel>
        {descriptionLine}
      </div>
    </Field>
  );
}
