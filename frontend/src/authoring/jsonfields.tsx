/*-----------------------------------------------------------------------------
| Copyright (c) 2026-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { Section } from './section';
import { TextField } from './textfield';

/**
 * The props for the `JsonFields` component.
 */
type JsonFieldsProps = {
  /**
   * The id of the agent. It cannot change once the agent exists.
   */
  readonly id: string;
  readonly idError: string | undefined;
  readonly isNew: boolean;
  readonly onIdChange: (id: string) => void;
  readonly text: string;
  readonly textError: string | undefined;
  readonly onTextChange: (text: string) => void;
};

/**
 * A React component that renders the agent as the JSON the backend takes.
 *
 * The form covers one kind of agent. This covers every kind the backend can
 * import, with every param, in the same shape as its config file.
 */
export function JsonFields(props: JsonFieldsProps): ReactNode {
  return (
    <Section
      title="Agent as JSON"
      description={
        <>
          The same shape as an agent in the backend’s <code>config.yml</code>: a{' '}
          <code>cls_or_fn</code> to import and the <code>params</code> to call
          it with. A param can be another <code>cls_or_fn</code>. Strings are
          rendered as templates, so <code>{'{{ NAME }}'}</code> reads an
          environment variable the deployment allows.
        </>
      }
    >
      <TextField
        label="Agent ID"
        required
        code
        value={props.id}
        error={props.idError}
        disabled={!props.isNew}
        placeholder="custom-sales-helper"
        description="Letters, numbers, dots, dashes, and underscores. It cannot be changed later."
        onChange={props.onIdChange}
        className="sm:w-96"
      />
      <TextField
        label="Definition"
        required
        code
        rows={22}
        value={props.text}
        error={props.textError}
        onChange={props.onTextChange}
      />
    </Section>
  );
}
