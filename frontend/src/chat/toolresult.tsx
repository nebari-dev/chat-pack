/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import type { ReactNode } from 'react';

import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';

import { formatJson, parseResultTable } from './payload';
import { PayloadBlock } from './payloadblock';
import { ResultTable } from './resulttable';
import type { StepStatus, ToolStep } from './turns';

/**
 * The text shown in place of a result.
 */
const NO_RESULT: Record<StepStatus, string> = {
  running: 'Waiting for the result…',
  done: 'This call returned nothing.',
  failed: 'The run failed before this call returned a result.',
  stopped: 'The run ended before this call returned a result.',
};

/**
 * The props for the `ToolResult` component.
 */
type ToolResultProps = {
  readonly step: ToolStep;
  readonly status: StepStatus;
};

/**
 * A React component that renders the result of a tool call, as a table if the
 * user asks for one and the result has rows.
 */
export function ToolResult(props: ToolResultProps): ReactNode {
  const { step, status } = props;
  const [isTable, setIsTable] = useState(false);

  // A failed tool may report its error apart from the result.
  const text = step.error || step.result;
  const table = useMemo(() => parseResultTable(text ?? ''), [text]);

  if (!text) {
    return <p className="text-sm text-muted-foreground">{NO_RESULT[status]}</p>;
  }

  const toggle = table ? (
    <Button
      variant="link"
      size="sm"
      onClick={() => setIsTable(!isTable)}
      className="self-start px-0 text-[13px] text-muted-foreground-strong"
    >
      {isTable ? 'View result as JSON' : 'View result as a table'}
    </Button>
  ) : null;

  return (
    <>
      {isTable && table ? (
        <ResultTable table={table} />
      ) : (
        <PayloadBlock
          label={step.error ? 'Error' : 'Result'}
          code={formatJson(text)}
        />
      )}
      {toggle}
    </>
  );
}
