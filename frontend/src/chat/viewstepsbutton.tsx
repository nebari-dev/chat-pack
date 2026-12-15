/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { Link } from '@tanstack/react-router';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';

/**
 * A React component that renders a button that opens the steps panel.
 */
export function ViewStepsButton(props: {
  /**
   * The step to show in full.
   */
  readonly stepId: string;
}): ReactNode {
  const { stepId } = props;
  const link = (
    <Link
      to="."
      search={(prev) => ({ ...prev, detailId: stepId, showTools: undefined })}
    />
  );
  return (
    <Button variant="ghost" render={link}>
      View steps
    </Button>
  );
}
