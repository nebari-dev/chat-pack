/*-----------------------------------------------------------------------------
| Copyright (c) 2025-present, OpenTeams Inc.
|----------------------------------------------------------------------------*/
import { describe, expect, it } from 'vitest';

import {
  getToolAbility,
  getToolStepLabel,
  humanizeToolName,
} from './toollabels';

describe('tool labels', () => {
  it('uses the plain-language labels of known tools', () => {
    expect(getToolAbility('get_database_schema')).toBe('Read table structure');
    expect(getToolStepLabel('get_database_schema')).toBe(
      'Read the database schema',
    );
  });

  it('builds the label of other tools from the name', () => {
    expect(getToolAbility('list_tables')).toBe('List tables');
    expect(getToolStepLabel('constructor')).toBe('Constructor');
  });
});

describe('humanizeToolName', () => {
  it('turns tool names into sentences', () => {
    expect(humanizeToolName('get_database_schema')).toBe('Get database schema');
    expect(humanizeToolName('runSQL')).toBe('Run SQL');
    expect(humanizeToolName('github.list-issues')).toBe('Github list issues');
    expect(humanizeToolName('___')).toBe('___');
  });
});
