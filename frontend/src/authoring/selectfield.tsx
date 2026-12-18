/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/**
 * The value the select uses for the blank choice, which it cannot hold as an
 * empty string.
 */
const BLANK = '__blank__';

/**
 * A choice of a `SelectField`.
 */
export type SelectOption<T extends string> = {
  readonly value: T;
  readonly label: string;
};

/**
 * The props for the `SelectField` component.
 */
type SelectFieldProps<T extends string> = {
  readonly label: string;
  readonly value: T;
  readonly options: readonly SelectOption<T>[];
  readonly onChange: (value: T) => void;
  readonly description?: ReactNode;
  readonly className?: string;
};

/**
 * A React component that renders a labeled select of the agent form.
 */
export function SelectField<T extends string>(
  props: SelectFieldProps<T>,
): ReactNode {
  const { label, value, options, onChange, description } = props;

  const items = options.map((option) => ({
    value: option.value || BLANK,
    label: option.label,
  }));
  const itemNodes = items.map((item) => (
    <SelectItem key={item.value} value={item.value}>
      {item.label}
    </SelectItem>
  ));
  const descriptionLine = description ? (
    <FieldDescription className="text-[13px]">{description}</FieldDescription>
  ) : null;

  return (
    <Field className={props.className}>
      <FieldLabel>{label}</FieldLabel>
      <Select
        items={items}
        value={value || BLANK}
        onValueChange={(next) =>
          onChange((next === BLANK || next === null ? '' : next) as T)
        }
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{itemNodes}</SelectContent>
      </Select>
      {descriptionLine}
    </Field>
  );
}
