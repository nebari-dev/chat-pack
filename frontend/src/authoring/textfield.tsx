/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Field as FieldPrimitive } from '@base-ui/react/field';

import type { HTMLAttributes, ReactNode } from 'react';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';

import { Input } from '@/components/ui/input';

import { Textarea } from '@/components/ui/textarea';

import { cn } from '@/lib/utils';

/**
 * The props for the `TextField` component.
 */
type TextFieldProps = {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;

  /**
   * The problem with the value, shown below the input.
   */
  readonly error?: string;
  readonly description?: ReactNode;
  readonly placeholder?: string;
  readonly type?: 'text' | 'url';
  readonly inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];

  /**
   * The height of a multi-line input. A single-line input is used if not set.
   */
  readonly rows?: number;

  /**
   * The id of a `datalist` with suggestions.
   */
  readonly list?: string;
  readonly required?: boolean;
  readonly disabled?: boolean;

  /**
   * Whether the value is code, such as JSON or an id.
   */
  readonly code?: boolean;
  readonly className?: string;
};

/**
 * A React component that renders a labeled text input of the agent form.
 */
export function TextField(props: TextFieldProps): ReactNode {
  const { label, value, onChange, error, description, rows, code } = props;

  const shared = {
    value,
    placeholder: props.placeholder,
    required: props.required,
    disabled: props.disabled,
    // Names, model ids, and prompts are not prose to correct.
    spellCheck: false,
    autoComplete: 'off',
    className: cn(code && 'font-mono'),
  };

  const control =
    rows === undefined ? (
      <Input
        {...shared}
        type={props.type ?? 'text'}
        inputMode={props.inputMode}
        list={props.list}
        onChange={(event) => onChange(event.target.value)}
      />
    ) : (
      <FieldPrimitive.Control
        render={<Textarea rows={rows} />}
        {...shared}
        onChange={(event) => onChange(event.target.value)}
      />
    );

  const requiredMark = props.required ? (
    <span aria-hidden="true" className="text-destructive-foreground">
      {' '}
      *
    </span>
  ) : null;
  const descriptionLine = description ? (
    <FieldDescription className="text-[13px]">{description}</FieldDescription>
  ) : null;
  // `match` shows the message for our own checks, not only the browser's.
  const errorLine = error ? <FieldError match>{error}</FieldError> : null;

  return (
    <Field invalid={error !== undefined} className={props.className}>
      <FieldLabel>
        {label}
        {requiredMark}
      </FieldLabel>
      {control}
      {errorLine}
      {descriptionLine}
    </Field>
  );
}
